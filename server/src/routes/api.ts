import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import type { Huddle, McpMode, OpsAssumptions } from '../../../shared/types.js';
import {
  buildCartForRestaurant,
  computeBillSplit,
  createInitialTracking,
  generateDemoFriendLine,
  matchRestaurantsForHuddle,
  nextTrackingStage,
} from '../services/huddleEngine.js';
import { mcpGateway } from '../services/mcpClient.js';
import { parseOrderWithAgent } from '../services/orderParser.js';
import { store } from '../store/state.js';

export const apiRouter = Router();

// ---- Bootstrap & Global State ----

apiRouter.get('/bootstrap', (_req, res) => {
  res.json({
    campuses: store.getCampuses(),
    students: store.getStudents(),
    activeHuddles: store.getHuddles(),
    pastHuddles: store.getPastHuddles(),
    mcpStatus: mcpGateway.getStatus(),
    mcpLogs: store.getMcpLogs(),
    opsAssumptions: store.getOpsAssumptions(),
  });
});

apiRouter.post('/demo/reset', (_req, res) => {
  store.resetDemoState();
  res.json({
    ok: true,
    activeHuddles: store.getHuddles(),
    students: store.getStudents(),
    pastHuddles: store.getPastHuddles(),
  });
});

// ---- MCP Mode, OAuth PKCE & Activity Logs ----

apiRouter.get('/mcp/status', (_req, res) => {
  res.json({
    status: mcpGateway.getStatus(),
    logs: store.getMcpLogs(),
  });
});

apiRouter.post('/mcp/mode', (req, res) => {
  const mode = (req.body?.mode === 'live' ? 'live' : 'demo') as McpMode;
  store.setMcpMode(mode);
  res.json({ mode, status: mcpGateway.getStatus() });
});

apiRouter.post('/mcp/token', (req, res) => {
  const token = String(req.body?.token || '');
  mcpGateway.setStaticToken(token);
  if (token.trim()) {
    store.setMcpMode('live');
  }
  res.json({ status: mcpGateway.getStatus() });
});

apiRouter.post('/mcp/oauth/start', async (req, res) => {
  const server = req.body?.server === 'dineout' ? 'dineout' : 'food';
  try {
    const out = await mcpGateway.startOAuth(server);
    res.json({ ok: true, ...out, status: mcpGateway.getStatus() });
  } catch (err) {
    res.status(400).json({
      ok: false,
      error: err instanceof Error ? err.message : String(err),
      status: mcpGateway.getStatus(),
    });
  }
});

apiRouter.get('/mcp/oauth/callback', async (req, res) => {
  const code = String(req.query.code || '');
  const server = req.query.server === 'dineout' ? 'dineout' : 'food';
  if (!code) {
    res.status(400).send('<h2>Missing OAuth authorization code</h2>');
    return;
  }
  try {
    await mcpGateway.finishOAuth(server, code);
    res.send(
      '<html><body style="font-family:Arial;padding:24px;background:#C8F560;color:#121212"><h2>Swiggy MCP Connected!</h2><p>You can close this window and return to Swiggy Huddle.</p><script>window.opener?.postMessage({type:"SWIGGY_MCP_CONNECTED"},"*");setTimeout(()=>window.close(),800);</script></body></html>',
    );
  } catch (err) {
    res
      .status(500)
      .send(`<h2>OAuth connection failed</h2><pre>${String(err)}</pre>`);
  }
});

// ---- Global SSE Stream (Ops Dashboard + MCP Activity Log) ----

apiRouter.get('/stream/global', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  res.write(
    `event: init\ndata: ${JSON.stringify({
      mcpStatus: mcpGateway.getStatus(),
      mcpLogs: store.getMcpLogs(),
      huddles: store.getHuddles(),
      opsAssumptions: store.getOpsAssumptions(),
    })}\n\n`,
  );

  const unsubscribe = store.subscribeGlobal(res);
  const keepAlive = setInterval(() => res.write(': ping\n\n'), 20_000);
  req.on('close', () => {
    clearInterval(keepAlive);
    unsubscribe();
  });
});

// ---- Huddles CRUD & Real-time SSE Room ----

const CreateHuddleSchema = z.object({
  title: z.string().min(2).max(60).optional(),
  campusId: z.string(),
  gateDropId: z.string(),
  captainId: z.string(),
  occasion: z.enum(['Dinner', 'Exam Night', 'Match Day', 'Late-night']),
  deliveryTime: z.string().default('ASAP · 30m'),
  budgetPerPerson: z.number().min(60).max(500),
  cuisines: z.array(z.string()).min(1),
  dietaryMode: z.enum(['Mixed', 'Veg Only', 'Jain Friendly']).default('Mixed'),
});

apiRouter.post('/huddles', (req, res) => {
  const parsed = CreateHuddleSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }
  const input = parsed.data;
  const captain = store.getStudent(input.captainId) || store.getStudents()[0];
  const campus = store.getCampuses().find((c) => c.id === input.campusId) || store.getCampuses()[0];
  const gateDrop =
    campus.gateDrops.find((g) => g.id === input.gateDropId) || campus.gateDrops[0];
  const code = `HUD-${Math.floor(100 + Math.random() * 899)}`;
  const id = `hud_${crypto.randomUUID().slice(0, 8)}`;

  const huddle: Huddle = {
    id,
    code,
    title: input.title || `${captain.hostel.split(' ')[0]} ${input.occasion} Huddle`,
    campusId: campus.id,
    gateDropId: gateDrop.id,
    captainId: captain.id,
    occasion: input.occasion,
    deliveryTime: input.deliveryTime,
    budgetPerPerson: input.budgetPerPerson,
    cuisines: input.cuisines,
    dietaryMode: input.dietaryMode,
    status: 'COLLECTING',
    createdAt: new Date().toISOString(),
    memberIds: [captain.id],
    messages: [
      {
        id: `msg_${crypto.randomUUID().slice(0, 8)}`,
        studentId: 'system',
        senderName: 'Huddle Agent',
        senderInitials: 'AI',
        senderColor: '#C8F560',
        text: `${captain.name.split(' ')[0]} opened ${code} at ${gateDrop.shortLabel}! Budget ₹${input.budgetPerPerson}/person · ${input.dietaryMode}. Drop your order in English or Hinglish.`,
        createdAt: new Date().toISOString(),
        kind: 'system',
      },
    ],
    orders: [],
    candidateRestaurants: [],
    selectedRestaurantId: null,
    cart: null,
    split: null,
    tracking: null,
    review: null,
    dineoutBooking: null,
  };

  store.upsertHuddle(huddle);
  res.status(201).json(huddle);
});

apiRouter.get('/huddles/:idOrCode', (req, res) => {
  const huddle = store.getHuddle(req.params.idOrCode);
  if (!huddle) {
    res.status(404).json({ error: 'Huddle not found' });
    return;
  }
  res.json(huddle);
});

apiRouter.get('/huddles/:id/stream', (req, res) => {
  const huddle = store.getHuddle(req.params.id);
  if (!huddle) {
    res.status(404).json({ error: 'Huddle not found' });
    return;
  }
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  res.write(`event: huddle_update\ndata: ${JSON.stringify(huddle)}\n\n`);
  const unsubscribe = store.subscribeHuddle(huddle.id, res);
  const keepAlive = setInterval(() => res.write(': ping\n\n'), 20_000);
  req.on('close', () => {
    clearInterval(keepAlive);
    unsubscribe();
  });
});

apiRouter.post('/huddles/:id/join', (req, res) => {
  const huddle = store.getHuddle(req.params.id);
  if (!huddle) {
    res.status(404).json({ error: 'Huddle not found' });
    return;
  }
  const studentId = String(req.body?.studentId || '');
  const student = store.getStudent(studentId);
  if (!student) {
    res.status(404).json({ error: 'Student not found' });
    return;
  }
  if (!huddle.memberIds.includes(student.id)) {
    huddle.memberIds.push(student.id);
    huddle.messages.push({
      id: `msg_${crypto.randomUUID().slice(0, 8)}`,
      studentId: 'system',
      senderName: 'Huddle Agent',
      senderInitials: 'AI',
      senderColor: '#C8F560',
      text: `${student.name} (${student.hostel.split(' ')[0]}) joined the Huddle!`,
      createdAt: new Date().toISOString(),
      kind: 'system',
    });
    store.upsertHuddle(huddle);
  }
  res.json(huddle);
});

apiRouter.post('/huddles/:id/leave', (req, res) => {
  const huddle = store.getHuddle(req.params.id);
  if (!huddle) {
    res.status(404).json({ error: 'Huddle not found' });
    return;
  }
  const studentId = String(req.body?.studentId || '');
  if (studentId === huddle.captainId) {
    res.status(400).json({ error: 'Captain cannot leave an active Huddle' });
    return;
  }
  const student = store.getStudent(studentId);
  huddle.memberIds = huddle.memberIds.filter((id) => id !== studentId);
  huddle.orders = huddle.orders.filter((o) => o.studentId !== studentId);
  huddle.messages.push({
    id: `msg_${crypto.randomUUID().slice(0, 8)}`,
    studentId: 'system',
    senderName: 'Huddle Agent',
    senderInitials: 'AI',
    senderColor: '#FFD447',
    text: `${student?.name || 'A friend'} stepped out — their items were cleanly removed.`,
    createdAt: new Date().toISOString(),
    kind: 'system',
  });
  store.upsertHuddle(huddle);
  res.json(huddle);
});

apiRouter.post('/huddles/:id/demo-friends', async (req, res) => {
  const huddle = store.getHuddle(req.params.id);
  if (!huddle) {
    res.status(404).json({ error: 'Huddle not found' });
    return;
  }
  const pool = store
    .getStudents()
    .filter((s) => !huddle.memberIds.includes(s.id))
    .slice(0, 3);

  for (const friend of pool) {
    huddle.memberIds.push(friend.id);
    const rawText = generateDemoFriendLine(friend.id);
    const parsedOrder = await parseOrderWithAgent({
      huddleId: huddle.id,
      student: friend,
      rawText,
      budgetPerPerson: huddle.budgetPerPerson,
    });
    huddle.orders.push(parsedOrder);
    huddle.messages.push({
      id: `msg_${crypto.randomUUID().slice(0, 8)}`,
      studentId: friend.id,
      senderName: friend.name,
      senderInitials: friend.initials,
      senderColor: friend.avatarColor,
      text: rawText,
      createdAt: new Date().toISOString(),
      kind: 'order',
      parsedOrderId: parsedOrder.id,
    });
  }

  store.upsertHuddle(huddle);
  res.json(huddle);
});

// ---- Natural Language Order Parsing & Editable Chips ----

apiRouter.post('/huddles/:id/parse', async (req, res) => {
  const huddle = store.getHuddle(req.params.id);
  if (!huddle) {
    res.status(404).json({ error: 'Huddle not found' });
    return;
  }
  const studentId = String(req.body?.studentId || huddle.captainId);
  const rawText = String(req.body?.text || '').trim();
  if (!rawText) {
    res.status(400).json({ error: 'Order text is required' });
    return;
  }
  const student = store.getStudent(studentId) || store.getStudents()[0];
  if (!huddle.memberIds.includes(student.id)) {
    huddle.memberIds.push(student.id);
  }

  store.broadcastHuddle(huddle.id, 'parse_start', {
    studentId: student.id,
    senderName: student.name,
  });

  const parsedOrder = await parseOrderWithAgent({
    huddleId: huddle.id,
    student,
    rawText,
    budgetPerPerson: huddle.budgetPerPerson,
    onTokenChunk: (partial) => {
      store.broadcastHuddle(huddle.id, 'parse_chunk', {
        studentId: student.id,
        partial,
      });
    },
  });

  huddle.orders.push(parsedOrder);
  huddle.messages.push({
    id: `msg_${crypto.randomUUID().slice(0, 8)}`,
    studentId: student.id,
    senderName: student.name,
    senderInitials: student.initials,
    senderColor: student.avatarColor,
    text: rawText,
    createdAt: new Date().toISOString(),
    kind: 'order',
    parsedOrderId: parsedOrder.id,
  });

  store.upsertHuddle(huddle);
  res.json({ huddle, parsedOrder });
});

apiRouter.patch('/huddles/:id/orders/:orderId', (req, res) => {
  const huddle = store.getHuddle(req.params.id);
  if (!huddle) {
    res.status(404).json({ error: 'Huddle not found' });
    return;
  }
  const ord = huddle.orders.find((o) => o.id === req.params.orderId);
  if (!ord) {
    res.status(404).json({ error: 'Order item not found' });
    return;
  }
  if (typeof req.body?.item === 'string') ord.item = req.body.item.trim();
  if (typeof req.body?.quantity === 'number') {
    ord.quantity = Math.max(1, Math.min(10, req.body.quantity));
  }
  if (Array.isArray(req.body?.modifiers)) ord.modifiers = req.body.modifiers;
  if (Array.isArray(req.body?.dietaryTags)) ord.dietaryTags = req.body.dietaryTags;
  ord.confidenceLabel = 'EDITED';
  ord.overBudget = (ord.unitPrice || 125) * ord.quantity > huddle.budgetPerPerson;

  store.upsertHuddle(huddle);
  res.json(huddle);
});

apiRouter.delete('/huddles/:id/orders/:orderId', (req, res) => {
  const huddle = store.getHuddle(req.params.id);
  if (!huddle) {
    res.status(404).json({ error: 'Huddle not found' });
    return;
  }
  huddle.orders = huddle.orders.filter((o) => o.id !== req.params.orderId);
  store.upsertHuddle(huddle);
  res.json(huddle);
});

// ---- Agent Restaurant Matching & Cart Building ----

apiRouter.post('/huddles/:id/match-restaurants', async (req, res) => {
  const huddle = store.getHuddle(req.params.id);
  if (!huddle) {
    res.status(404).json({ error: 'Huddle not found' });
    return;
  }
  if (huddle.orders.length === 0) {
    res.status(400).json({ error: 'Add at least one friend order before matching restaurants.' });
    return;
  }
  const budgetSaverOnly = Boolean(req.body?.budgetSaverOnly);
  const candidates = await matchRestaurantsForHuddle(huddle, { budgetSaverOnly });
  huddle.candidateRestaurants = candidates;
  huddle.status = 'RESTAURANT_PICK';
  store.upsertHuddle(huddle);
  res.json(huddle);
});

apiRouter.post('/huddles/:id/select-restaurant', async (req, res) => {
  const huddle = store.getHuddle(req.params.id);
  if (!huddle) {
    res.status(404).json({ error: 'Huddle not found' });
    return;
  }
  const restaurantId = String(req.body?.restaurantId || '');
  const acceptedSwaps = (req.body?.acceptedSwaps || {}) as Record<string, string>;
  const candidate =
    huddle.candidateRestaurants.find((c) => c.restaurantId === restaurantId) ||
    huddle.candidateRestaurants[0];
  if (!candidate) {
    res.status(400).json({ error: 'Run restaurant match first' });
    return;
  }

  huddle.selectedRestaurantId = candidate.restaurantId;
  const cart = await buildCartForRestaurant(huddle, candidate, acceptedSwaps);
  huddle.cart = cart;
  huddle.split = computeBillSplit(huddle, cart);
  huddle.status = 'BILL_SPLIT';
  store.upsertHuddle(huddle);
  res.json(huddle);
});

// ---- Bill Split & Simulated UPI Collect ----

apiRouter.post('/huddles/:id/upi/pay', (req, res) => {
  const huddle = store.getHuddle(req.params.id);
  if (!huddle || !huddle.split) {
    res.status(404).json({ error: 'Bill split not found' });
    return;
  }
  const studentId = String(req.body?.studentId || '');
  const payAll = Boolean(req.body?.payAll);
  for (const row of huddle.split.rows) {
    if (payAll || row.studentId === studentId) {
      row.upiStatus = 'PAID';
    }
  }
  huddle.split.allPaid = huddle.split.rows.every((r) => r.upiStatus === 'PAID');
  store.upsertHuddle(huddle);
  res.json(huddle);
});

apiRouter.post('/huddles/:id/upi/remind', (req, res) => {
  const huddle = store.getHuddle(req.params.id);
  if (!huddle || !huddle.split) {
    res.status(404).json({ error: 'Bill split not found' });
    return;
  }
  const studentId = String(req.body?.studentId || '');
  const row = huddle.split.rows.find((r) => r.studentId === studentId);
  if (!row) {
    res.status(404).json({ error: 'Member split row not found' });
    return;
  }
  row.remindedAt = new Date().toISOString();
  huddle.messages.push({
    id: `msg_${crypto.randomUUID().slice(0, 8)}`,
    studentId: 'system',
    senderName: 'UPI Split Bot',
    senderInitials: '₹',
    senderColor: '#FFD447',
    text: `Pinged ${row.name} (${row.upiId}) for ₹${row.finalAmount} UPI share.`,
    createdAt: new Date().toISOString(),
    kind: 'nudge',
  });
  store.upsertHuddle(huddle);
  res.json(huddle);
});

// ---- Checkout & Gate Drop Tracking ----

apiRouter.post('/huddles/:id/checkout', async (req, res) => {
  const huddle = store.getHuddle(req.params.id);
  if (!huddle || !huddle.cart) {
    res.status(404).json({ error: 'Active cart not found' });
    return;
  }
  const allowLiveCheckout = Boolean(req.body?.allowLiveCheckout);
  const dryRun =
    store.getMcpMode() === 'demo' ? true : !allowLiveCheckout;

  await mcpGateway.getPaymentOptions();
  const placed = await mcpGateway.placeFoodOrder(
    huddle.cart.addressId,
    'HUDDLE_UPI_COLLECT',
    dryRun,
  );
  const placedData = placed.data as { orderId: string; trackUrl: string; isDryRun: boolean };

  huddle.tracking = createInitialTracking(
    huddle,
    placedData.orderId,
    placedData.trackUrl,
    dryRun,
  );
  huddle.status = 'ORDERED';

  // Update weekly spent & runner count in demo state
  if (huddle.split) {
    for (const row of huddle.split.rows) {
      const stu = store.getStudent(row.studentId);
      if (stu) stu.weeklySpent += row.finalAmount;
    }
  }
  const runner = store.getStudent(huddle.tracking.runnerId);
  if (runner) runner.runnerCount += 1;

  store.upsertHuddle(huddle);
  res.json(huddle);
});

apiRouter.post('/huddles/:id/track/advance', async (req, res) => {
  const huddle = store.getHuddle(req.params.id);
  if (!huddle || !huddle.tracking) {
    res.status(404).json({ error: 'Tracking state not found' });
    return;
  }
  const next = nextTrackingStage(huddle.tracking.stage);
  await mcpGateway.trackFoodOrder(huddle.tracking.orderId, next.stage, next.etaMins);

  huddle.tracking.stage = next.stage;
  huddle.tracking.etaMins = next.etaMins;
  huddle.tracking.updatedAt = new Date().toISOString();
  huddle.status = next.stage === 'PICKED_UP' ? 'DELIVERED' : 'DELIVERING';

  if (next.stage === 'PICKED_UP' && huddle.cart) {
    const campus = store.getCampuses().find((c) => c.id === huddle.campusId);
    const gate = campus?.gateDrops.find((g) => g.id === huddle.gateDropId);
    store.addPastHuddle({
      id: huddle.id,
      code: huddle.code,
      dateLabel: 'Just now',
      occasion: huddle.occasion,
      restaurantName: huddle.cart.restaurantName,
      campusId: huddle.campusId,
      gateDropLabel: gate?.shortLabel || 'Gate Drop',
      memberCount: huddle.memberIds.length,
      totalAmount: huddle.cart.grandTotal,
      savingsTotal: huddle.split?.totalGroupSavings || 140,
      runnerName: huddle.tracking.runnerName,
    });
  }

  store.upsertHuddle(huddle);
  res.json(huddle);
});

apiRouter.post('/huddles/:id/runner', (req, res) => {
  const huddle = store.getHuddle(req.params.id);
  if (!huddle || !huddle.tracking) {
    res.status(404).json({ error: 'Tracking state not found' });
    return;
  }
  const runnerId = String(req.body?.runnerId || '');
  const stu = store.getStudent(runnerId);
  if (!stu) {
    res.status(404).json({ error: 'Student not found' });
    return;
  }
  huddle.tracking.runnerId = stu.id;
  huddle.tracking.runnerName = stu.name;
  store.upsertHuddle(huddle);
  res.json(huddle);
});

// ---- Post-Order Review & Dineout Weekend Upsell ----

apiRouter.post('/huddles/:id/review', (req, res) => {
  const huddle = store.getHuddle(req.params.id);
  if (!huddle) {
    res.status(404).json({ error: 'Huddle not found' });
    return;
  }
  const rating = Number(req.body?.rating || 5);
  const tags = Array.isArray(req.body?.tags) ? req.body.tags : ['Easy Gate Drop'];

  // Auto-save each member's ordered item as "Same as last time"
  let savedPrefsCount = 0;
  for (const item of huddle.cart?.items || []) {
    const stu = store.getStudent(item.studentId);
    if (stu) {
      stu.lastOrder = {
        item: item.name,
        quantity: item.quantity,
        modifiers: item.modifiers,
        dietaryTags: [item.isVeg ? 'Veg' : 'Non-Veg'],
        restaurantName: huddle.cart?.restaurantName,
        approxPrice: item.unitPrice,
      };
      savedPrefsCount += 1;
    }
  }
  const captain = store.getStudent(huddle.captainId);
  if (captain) captain.hostingCredits += 1;

  huddle.review = {
    rating,
    tags,
    creditAwarded: 35,
    savedPrefsCount,
    submittedAt: new Date().toISOString(),
  };
  huddle.status = 'DELIVERED';
  store.upsertHuddle(huddle);
  res.json({ huddle, students: store.getStudents() });
});

apiRouter.get('/dineout/upsell', async (req, res) => {
  const campusId = String(req.query.campusId || 'iitb');
  const campus = store.getCampuses().find((c) => c.id === campusId) || store.getCampuses()[0];
  const gate = campus.gateDrops[0];
  const result = await mcpGateway.searchDineoutVenues(
    gate.latitude,
    gate.longitude,
    'weekend group dinner',
  );
  res.json(result.data);
});

apiRouter.post('/dineout/slots', async (req, res) => {
  const restaurantId = String(req.body?.restaurantId || 'do_powai_social');
  const date = String(req.body?.date || '2026-12-19');
  const campusId = String(req.body?.campusId || 'iitb');
  const campus = store.getCampuses().find((c) => c.id === campusId) || store.getCampuses()[0];
  const gate = campus.gateDrops[0];
  const result = await mcpGateway.getDineoutSlots(
    restaurantId,
    date,
    gate.latitude,
    gate.longitude,
  );
  res.json(result.data);
});

apiRouter.post('/huddles/:id/dineout/book', async (req, res) => {
  const huddle = store.getHuddle(req.params.id);
  if (!huddle) {
    res.status(404).json({ error: 'Huddle not found' });
    return;
  }
  const campus = store.getCampuses().find((c) => c.id === huddle.campusId) || store.getCampuses()[0];
  const gate = campus.gateDrops[0];
  const dryRun = store.getMcpMode() === 'demo' ? true : !req.body?.allowLiveBooking;

  const bookingRes = await mcpGateway.bookDineoutTable({
    restaurantId: String(req.body?.restaurantId || 'do_powai_social'),
    restaurantName: String(req.body?.restaurantName || 'Powai Social & Terrace'),
    slotId: String(req.body?.slotId || 'slot_sat_1930'),
    slotTime: String(req.body?.slotTime || '2026-12-19 19:30'),
    dealId: String(req.body?.dealId || 'deal_group_25'),
    offerTitle: String(req.body?.offerTitle || '25% Off Total Bill (4+ Guests)'),
    guestCount: Number(req.body?.guestCount || Math.max(4, huddle.memberIds.length)),
    latitude: gate.latitude,
    longitude: gate.longitude,
    dryRun,
  });

  huddle.dineoutBooking = bookingRes.data;
  store.upsertHuddle(huddle);
  res.json(huddle);
});

// ---- Ops Dashboard & Assumptions ----

apiRouter.get('/ops/state', (_req, res) => {
  res.json({
    huddles: store.getHuddles(),
    pastHuddles: store.getPastHuddles(),
    students: store.getStudents(),
    campuses: store.getCampuses(),
    assumptions: store.getOpsAssumptions(),
    mcpStatus: mcpGateway.getStatus(),
    mcpLogs: store.getMcpLogs(),
  });
});

apiRouter.patch('/ops/assumptions', (req, res) => {
  const patch = (req.body || {}) as Partial<OpsAssumptions>;
  const updated = store.updateOpsAssumptions(patch);
  res.json(updated);
});
