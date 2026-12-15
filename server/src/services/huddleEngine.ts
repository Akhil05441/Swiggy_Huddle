import crypto from 'node:crypto';
import type {
  BillSplit,
  CartItem,
  FoodCart,
  Huddle,
  MenuItem,
  ParsedOrderItem,
  RestaurantCandidate,
  SplitRow,
  TrackingStage,
} from '../../../shared/types.js';
import { SEED_RESTAURANTS } from '../data/seed.js';
import { store } from '../store/state.js';
import { mcpGateway } from './mcpClient.js';

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length > 1);
}

function findBestMenuMatch(
  order: ParsedOrderItem,
  menu: MenuItem[],
  dietaryMode: Huddle['dietaryMode'],
): { primary: MenuItem | null; swap: MenuItem | null } {
  const orderTokens = tokenize(order.item);
  const wantsVeg =
    dietaryMode === 'Veg Only' ||
    order.dietaryTags.some((t) => t.toLowerCase() === 'veg' || t.toLowerCase() === 'jain');
  const wantsJain =
    dietaryMode === 'Jain Friendly' ||
    order.dietaryTags.some((t) => t.toLowerCase() === 'jain') ||
    order.modifiers.some((m) => m.toLowerCase().includes('no onion'));

  const scoreItem = (m: MenuItem) => {
    if (dietaryMode === 'Veg Only' && !m.isVeg) return -100;
    let score = 0;
    const hay = `${m.name} ${m.tags.join(' ')} ${m.category}`.toLowerCase();
    for (const tok of orderTokens) {
      if (hay.includes(tok)) score += 3;
    }
    if (m.name.toLowerCase() === order.item.toLowerCase()) score += 10;
    if (wantsVeg && m.isVeg) score += 4;
    if (wantsVeg && !m.isVeg) score -= 8;
    if (wantsJain && m.isJainFriendly) score += 5;
    if (order.maxPrice && m.price <= order.maxPrice) score += 2;
    return score;
  };

  const ranked = [...menu]
    .map((m) => ({ item: m, score: scoreItem(m) }))
    .sort((a, b) => b.score - a.score || a.item.price - b.item.price);

  const primary = ranked[0]?.score > 0 ? ranked[0].item : ranked.find((r) => r.item.inStock)?.item || null;
  if (primary && !primary.inStock) {
    const swap =
      ranked.find(
        (r) =>
          r.item.menu_item_id !== primary.menu_item_id &&
          r.item.inStock &&
          (!wantsVeg || r.item.isVeg),
      )?.item || null;
    return { primary, swap };
  }
  return { primary, swap: null };
}

export async function matchRestaurantsForHuddle(
  huddle: Huddle,
  options?: { budgetSaverOnly?: boolean },
): Promise<RestaurantCandidate[]> {
  const campus = store.getCampuses().find((c) => c.id === huddle.campusId) || store.getCampuses()[0];
  const gateDrop =
    campus.gateDrops.find((g) => g.id === huddle.gateDropId) || campus.gateDrops[0];

  // 1. Resolve address via Swiggy Food MCP
  await mcpGateway.getAddresses(campus.id);

  // 2. Search restaurants matching group cuisines & budget
  const query = options?.budgetSaverOnly
    ? 'budget pocket combo'
    : huddle.cuisines.slice(0, 3).join(' ') || 'rolls biryani noodles';

  const searchRes = await mcpGateway.searchRestaurants(gateDrop.addressId, query, campus.id);
  const rawRestaurants = (searchRes.data as { restaurants?: Array<Record<string, unknown>> })
    .restaurants || [];

  const openList = rawRestaurants.filter(
    (r) => String(r.availabilityStatus || 'OPEN').toUpperCase() === 'OPEN',
  );

  // 3. Pull menus (session-cached) & match every Huddle order
  const candidates: RestaurantCandidate[] = [];
  for (const r of openList.slice(0, 4)) {
    const restaurantId = String(r.id || r.restaurantId);
    const seedMeta = SEED_RESTAURANTS.find((sr) => sr.restaurantId === restaurantId);
    const menuRes = await mcpGateway.getRestaurantMenu(restaurantId, gateDrop.addressId);
    const menuItems = menuRes.data.items;

    const matchedItems = huddle.orders.map((ord) => {
      const { primary, swap } = findBestMenuMatch(ord, menuItems, huddle.dietaryMode);
      const effectiveItem = primary && primary.inStock ? primary : swap;
      const lineTotal = effectiveItem ? effectiveItem.price * ord.quantity : 0;
      return {
        orderId: ord.id,
        studentId: ord.studentId,
        person: ord.person,
        requestedItem: ord.item,
        quantity: ord.quantity,
        menuItem: primary,
        inStock: Boolean(primary?.inStock),
        swapOption: swap,
        lineTotal,
      };
    });

    const availableCount = matchedItems.filter((m) => m.inStock).length;
    const requestedCount = Math.max(1, huddle.orders.length);
    const totalEstimatedItemsCost = matchedItems.reduce((s, m) => s + m.lineTotal, 0);
    const participantsCount = Math.max(1, new Set(huddle.orders.map((o) => o.studentId)).size);
    const deliveryFee = Number(r.deliveryFee ?? seedMeta?.deliveryFee ?? 35);
    const packingFee = Number(r.packingFee ?? seedMeta?.packingFee ?? 15);
    const etaMins = Number(r.deliveryTime ?? seedMeta?.etaMins ?? 28);
    const rating = Number(r.rating ?? seedMeta?.rating ?? 4.4);
    const distanceKm = Number(r.distance ?? seedMeta?.distanceKm ?? 1.5);
    const cuisines = Array.isArray(r.cuisines)
      ? (r.cuisines as string[])
      : seedMeta?.cuisines || ['North Indian'];

    const bestCouponDiscount =
      seedMeta?.coupons.find((c) => totalEstimatedItemsCost >= c.minOrderValue)
        ?.discountAmount || 0;
    const estimatedAllIn =
      totalEstimatedItemsCost +
      deliveryFee +
      packingFee +
      10 +
      Math.round(totalEstimatedItemsCost * 0.05) -
      bestCouponDiscount;
    const perPersonEstimatedAvg = Math.round(estimatedAllIn / participantsCount);

    const fitsBudget = perPersonEstimatedAvg <= huddle.budgetPerPerson;
    const cuisineHits = cuisines.filter((c) => huddle.cuisines.includes(c)).length;
    const isBudgetRestaurant = cuisines.includes('Budget Combos');

    const matchScore =
      (availableCount / requestedCount) * 45 +
      (fitsBudget ? 22 : Math.max(0, 14 - (perPersonEstimatedAvg - huddle.budgetPerPerson) / 5)) +
      cuisineHits * 10 +
      (options?.budgetSaverOnly && isBudgetRestaurant ? 25 : 0) +
      Math.max(0, 38 - etaMins) * 0.5 +
      rating * 2;

    const reasons: string[] = [];
    reasons.push(
      fitsBudget
        ? `Fits ₹${perPersonEstimatedAvg} each (under ₹${huddle.budgetPerPerson})`
        : `₹${perPersonEstimatedAvg} avg/person`,
    );
    reasons.push(`ETA ${etaMins} min`);
    if (availableCount === huddle.orders.length && huddle.orders.length > 0) {
      reasons.push(`All ${huddle.orders.length} items available`);
    } else if (huddle.orders.length > 0) {
      reasons.push(`${availableCount}/${huddle.orders.length} exact · swap ready`);
    }
    if (bestCouponDiscount > 0) {
      reasons.push(`₹${bestCouponDiscount} Huddle coupon`);
    }

    const aiSummary =
      availableCount === huddle.orders.length
        ? `Matches ${huddle.dietaryMode} constraints, hits ${cuisineHits || 1} group cuisine${cuisineHits > 1 ? 's' : ''}, and lands at ₹${perPersonEstimatedAvg}/person after group fee sharing.`
        : `${huddle.orders.length - availableCount} item is out of stock right now — instant swap pre-matched to keep ETA at ${etaMins} min.`;

    candidates.push({
      restaurantId,
      name: String(r.name || seedMeta?.name || 'Swiggy Partner'),
      cuisines,
      availabilityStatus: 'OPEN',
      etaMins,
      rating,
      distanceKm,
      deliveryFee,
      packingFee,
      matchScore: Math.round(matchScore),
      totalEstimatedItemsCost,
      perPersonEstimatedAvg,
      availableCount,
      requestedCount: huddle.orders.length,
      reasons,
      aiSummary,
      matchedItems,
      menuItems,
    });
  }

  candidates.sort((a, b) => b.matchScore - a.matchScore);
  return candidates.slice(0, 3);
}

export async function buildCartForRestaurant(
  huddle: Huddle,
  candidate: RestaurantCandidate,
  acceptedSwaps: Record<string, string> = {},
): Promise<FoodCart> {
  const campus = store.getCampuses().find((c) => c.id === huddle.campusId) || store.getCampuses()[0];
  const gateDrop =
    campus.gateDrops.find((g) => g.id === huddle.gateDropId) || campus.gateDrops[0];
  const seedMeta = SEED_RESTAURANTS.find((r) => r.restaurantId === candidate.restaurantId);
  const coupons = seedMeta?.coupons || [];

  const cartItems: CartItem[] = [];
  for (const matched of candidate.matchedItems) {
    const ord = huddle.orders.find((o) => o.id === matched.orderId);
    if (!ord) continue;

    let chosenMenuItem: MenuItem | null = matched.inStock ? matched.menuItem : null;
    if (!chosenMenuItem) {
      const swapId = acceptedSwaps[matched.orderId];
      if (swapId) {
        chosenMenuItem =
          candidate.menuItems.find((m) => m.menu_item_id === swapId) || matched.swapOption;
      } else {
        chosenMenuItem = matched.swapOption;
      }
    }
    if (!chosenMenuItem) continue;

    cartItems.push({
      orderId: ord.id,
      studentId: ord.studentId,
      person: ord.person,
      menu_item_id: chosenMenuItem.menu_item_id,
      name: chosenMenuItem.name,
      quantity: ord.quantity,
      unitPrice: chosenMenuItem.price,
      modifiers: ord.modifiers,
      lineTotal: chosenMenuItem.price * ord.quantity,
      isVeg: chosenMenuItem.isVeg,
    });
  }

  // Call update_food_cart via MCP
  const cartRes = await mcpGateway.updateFoodCart(
    candidate.restaurantId,
    candidate.name,
    gateDrop.addressId,
    cartItems,
    candidate.deliveryFee,
    candidate.packingFee,
    candidate.etaMins,
    coupons,
  );
  let cart = cartRes.data;

  // Fetch & auto-apply best coupon via MCP
  const couponRes = await mcpGateway.fetchFoodCoupons(cart);
  const applicable = couponRes.data.coupons || [];
  if (applicable.length > 0) {
    const best = [...applicable].sort((a, b) => b.discountAmount - a.discountAmount)[0];
    const applied = await mcpGateway.applyFoodCoupon(cart, best.couponCode);
    cart = applied.data;
  }

  // Verify cart via get_food_cart
  const verified = await mcpGateway.getFoodCart(cart);
  return verified.data;
}

export function computeBillSplit(huddle: Huddle, cart: FoodCart): BillSplit {
  const byStudent = new Map<string, CartItem[]>();
  for (const item of cart.items) {
    if (!byStudent.has(item.studentId)) byStudent.set(item.studentId, []);
    byStudent.get(item.studentId)!.push(item);
  }

  const studentIds = Array.from(byStudent.keys());
  const n = Math.max(1, studentIds.length);
  const sharedFeesTotal = cart.deliveryFee + cart.platformFee + cart.packagingFee;
  const baseFeeShare = Math.floor(sharedFeesTotal / n);
  let feeRemainder = sharedFeesTotal - baseFeeShare * n;

  const existingStatuses = new Map(
    (huddle.split?.rows || []).map((r) => [r.studentId, r.upiStatus]),
  );

  const rawRows: SplitRow[] = studentIds.map((studentId) => {
    const student = store.getStudent(studentId);
    const items = byStudent.get(studentId) || [];
    const itemsSubtotal = items.reduce((s, i) => s + i.lineTotal, 0);
    const feeShare = baseFeeShare + (feeRemainder > 0 ? 1 : 0);
    if (feeRemainder > 0) feeRemainder -= 1;

    const ratio = cart.itemTotal > 0 ? itemsSubtotal / cart.itemTotal : 1 / n;
    const taxesShare = Math.round(cart.taxes * ratio);
    const discountShare = Math.round(cart.discount * ratio);
    const finalAmount = Math.max(1, itemsSubtotal + feeShare + taxesShare - discountShare);

    // Solo equivalent = item subtotal + solo delivery ₹35 + solo platform ₹10 + solo packing ₹12 + 5% tax
    const soloEquivalent =
      itemsSubtotal + 35 + 10 + 12 + Math.round(itemsSubtotal * 0.05);
    const savings = Math.max(0, soloEquivalent - finalAmount);

    const existing = existingStatuses.get(studentId);
    const defaultStatus: 'PAID' | 'PENDING' =
      existing || (studentId === huddle.captainId ? 'PAID' : 'PENDING');

    return {
      studentId,
      name: student?.name || items[0]?.person || 'Friend',
      initials: student?.initials || 'FR',
      avatarColor: student?.avatarColor || '#C8F560',
      upiId: student?.upiId || 'friend@okicici',
      items: items.map((i) => ({ name: i.name, quantity: i.quantity, amount: i.lineTotal })),
      itemsSubtotal,
      sharedFeesShare: feeShare,
      taxesShare,
      discountShare,
      finalAmount,
      soloEquivalent,
      savings,
      upiStatus: defaultStatus,
    };
  });

  // Exact rupee reconciliation so sum(row.finalAmount) === cart.grandTotal
  const computedSum = rawRows.reduce((s, r) => s + r.finalAmount, 0);
  const diff = cart.grandTotal - computedSum;
  if (rawRows.length > 0 && diff !== 0) {
    rawRows[0].finalAmount += diff;
    rawRows[0].savings = Math.max(0, rawRows[0].soloEquivalent - rawRows[0].finalAmount);
  }

  const totalSoloEquivalent = rawRows.reduce((s, r) => s + r.soloEquivalent, 0);
  const totalGroupSavings = Math.max(0, totalSoloEquivalent - cart.grandTotal);

  return {
    rows: rawRows,
    totalCart: cart.grandTotal,
    totalSoloEquivalent,
    totalGroupSavings,
    avgSavingsPerPerson: Math.round(totalGroupSavings / n),
    captainFrontedAmount: 0,
    allPaid: rawRows.every((r) => r.upiStatus === 'PAID'),
  };
}

export function selectRotatingRunner(huddle: Huddle) {
  const candidates = huddle.memberIds
    .map((id) => store.getStudent(id))
    .filter((s): s is NonNullable<typeof s> => Boolean(s));

  if (candidates.length === 0) {
    return { runnerId: huddle.captainId, runnerName: 'Captain' };
  }
  candidates.sort((a, b) => a.runnerCount - b.runnerCount);
  const picked = candidates[0];
  return { runnerId: picked.id, runnerName: picked.name };
}

export function createInitialTracking(
  huddle: Huddle,
  orderId: string,
  trackUrl: string,
  isDryRun: boolean,
) {
  const pickupCode = String(Math.floor(1000 + Math.random() * 9000));
  const { runnerId, runnerName } = selectRotatingRunner(huddle);

  // Check if another active huddle shares this campus Gate Drop for batching!
  const peerBatched = store
    .getHuddles()
    .filter(
      (h) =>
        h.id !== huddle.id &&
        h.campusId === huddle.campusId &&
        (h.gateDropId === huddle.gateDropId || h.status === 'DELIVERING') &&
        ['ORDERED', 'DELIVERING'].includes(h.status),
    )
    .map((h) => h.code);

  const batchedHuddleCodes = [huddle.code, ...peerBatched];
  const etaMins = huddle.cart?.etaMins || 26;

  return {
    orderId,
    pickupCode,
    qrPayload: `SWIGGY-GATE-DROP:${orderId}:${pickupCode}:${huddle.gateDropId}`,
    stage: 'PLACED' as TrackingStage,
    etaMins,
    riderName: 'Vikram S.',
    riderPhone: '+91 98204-55110',
    riderVehicle: 'Ather 450X · MH-02-EV-4120',
    runnerId,
    runnerName,
    batchedHuddleCodes,
    batchMinutesSaved: batchedHuddleCodes.length > 1 ? 14 : 6,
    isDryRun,
    trackUrl,
    updatedAt: new Date().toISOString(),
  };
}

export function generateDemoFriendLine(studentId: string): string {
  switch (studentId) {
    case 'stu_meera':
      return 'ek paneer tikka roll, kam teekha, under 150';
    case 'stu_rohan':
      return 'chicken dum biryani bowl with extra raita';
    case 'stu_zoya':
      return 'same as last time';
    case 'stu_kabir':
      return 'paneer tikka roll bina pyaz jain please';
    case 'stu_arjun':
      return 'butter chicken roll, less spicy';
    default:
      return 'veg hakka noodles bowl';
  }
}

export function nextTrackingStage(current: TrackingStage): {
  stage: TrackingStage;
  etaMins: number;
} {
  const order: TrackingStage[] = [
    'PLACED',
    'PREPARING',
    'RIDER_ASSIGNED',
    'OUT_FOR_DELIVERY',
    'AT_GATE_DROP',
    'PICKED_UP',
  ];
  const idx = order.indexOf(current);
  const next = order[Math.min(order.length - 1, idx + 1)];
  const etaMap: Record<TrackingStage, number> = {
    PLACED: 26,
    PREPARING: 21,
    RIDER_ASSIGNED: 15,
    OUT_FOR_DELIVERY: 8,
    AT_GATE_DROP: 0,
    PICKED_UP: 0,
  };
  return { stage: next, etaMins: etaMap[next] };
}
