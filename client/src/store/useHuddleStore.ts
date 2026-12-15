import { create } from 'zustand';
import type {
  Campus,
  DineoutVenue,
  Huddle,
  McpLogEntry,
  McpMode,
  McpStatusInfo,
  OpsAssumptions,
  PastHuddleSummary,
  Student,
} from '@shared/types';
import { api } from '../lib/api';

export type ScreenId =
  | 'home'
  | 'create'
  | 'room'
  | 'cart'
  | 'split'
  | 'tracking'
  | 'post'
  | 'budget';

interface HuddleStore {
  initialized: boolean;
  loading: boolean;
  busyAction: string | null;
  error: string | null;
  toast: { id: string; text: string; tone: 'lime' | 'pink' | 'yellow' } | null;

  campuses: Campus[];
  students: Student[];
  activeHuddles: Huddle[];
  pastHuddles: PastHuddleSummary[];

  selectedCampusId: string;
  selectedGateDropId: string;
  selectedStudentId: string;

  activeScreen: ScreenId;
  activeHuddle: Huddle | null;

  mcpStatus: McpStatusInfo;
  mcpLogs: McpLogEntry[];
  mcpDrawerOpen: boolean;
  oauthModalOpen: boolean;

  sseConnected: boolean;
  streamingParse: { senderName: string; partial: string } | null;
  dineoutVenues: DineoutVenue[];

  opsAssumptions: OpsAssumptions | null;

  demoPlayback: {
    running: boolean;
    paused: boolean;
    stepIndex: number;
    caption: string;
    progressPct: number;
  };

  init: (initialHuddleCode?: string) => Promise<void>;
  setScreen: (screen: ScreenId) => void;
  setCampus: (campusId: string) => void;
  setGateDrop: (gateDropId: string) => void;
  setSelectedStudent: (studentId: string) => void;
  setMcpDrawerOpen: (open: boolean) => void;
  setOauthModalOpen: (open: boolean) => void;
  showToast: (text: string, tone?: 'lime' | 'pink' | 'yellow') => void;
  clearError: () => void;

  toggleMcpMode: (mode: McpMode) => Promise<void>;
  connectMcpToken: (token: string) => Promise<void>;
  startMcpOAuth: () => Promise<string | null>;

  createHuddle: (input: {
    title?: string;
    occasion: Huddle['occasion'];
    deliveryTime: string;
    budgetPerPerson: number;
    cuisines: string[];
    dietaryMode: Huddle['dietaryMode'];
  }) => Promise<Huddle | null>;
  openHuddle: (idOrCode: string, targetScreen?: ScreenId) => Promise<Huddle | null>;
  joinHuddleByCode: (code: string) => Promise<boolean>;
  leaveActiveHuddle: () => Promise<void>;
  addDemoFriends: () => Promise<void>;
  submitOrderText: (text: string, asStudentId?: string) => Promise<void>;
  editOrderItem: (
    orderId: string,
    patch: { item?: string; quantity?: number; modifiers?: string[] },
  ) => Promise<void>;
  deleteOrderItem: (orderId: string) => Promise<void>;

  matchRestaurants: (budgetSaverOnly?: boolean) => Promise<void>;
  selectRestaurant: (restaurantId: string, acceptedSwaps?: Record<string, string>) => Promise<void>;
  payUpi: (studentId?: string, payAll?: boolean) => Promise<void>;
  remindUpi: (studentId: string) => Promise<void>;
  placeOrder: (allowLiveCheckout?: boolean) => Promise<void>;
  advanceTracking: () => Promise<void>;
  reassignRunner: (runnerId: string) => Promise<void>;
  submitReview: (rating: number, tags: string[]) => Promise<void>;
  loadDineoutVenues: () => Promise<void>;
  bookDineout: (payload: {
    restaurantId: string;
    restaurantName: string;
    slotId: string;
    slotTime: string;
    dealId: string;
    offerTitle: string;
    guestCount: number;
  }) => Promise<void>;

  launchBudgetSaverHuddle: () => Promise<void>;
  updateOpsAssumptions: (patch: Partial<OpsAssumptions>) => Promise<void>;
  resetDemo: () => Promise<void>;

  setDemoPlayback: (patch: Partial<HuddleStore['demoPlayback']>) => void;
  applyHuddleSync: (huddle: Huddle) => void;
  setStreamingParse: (v: { senderName: string; partial: string } | null) => void;
  setSseConnected: (connected: boolean) => void;
  appendLogFromSse: (entry: McpLogEntry) => void;
  setOpsSync: (payload: { huddles: Huddle[]; pastHuddles: PastHuddleSummary[]; students: Student[] }) => void;
}

function getTabStudentId(students: Student[]): string {
  const saved = sessionStorage.getItem('huddle_student_id');
  if (saved && students.some((s) => s.id === saved)) return saved;
  return students[0]?.id || 'stu_aarav';
}

export const useHuddleStore = create<HuddleStore>((set, get) => ({
  initialized: false,
  loading: false,
  busyAction: null,
  error: null,
  toast: null,

  campuses: [],
  students: [],
  activeHuddles: [],
  pastHuddles: [],

  selectedCampusId: 'iitb',
  selectedGateDropId: 'iitb-gate2',
  selectedStudentId: 'stu_aarav',

  activeScreen: 'home',
  activeHuddle: null,

  mcpStatus: {
    mode: 'demo',
    dryRunDefault: true,
    hasAnthropicKey: false,
    foodConnected: false,
    dineoutConnected: false,
    foodTools: [],
    dineoutTools: [],
    oauthPending: false,
  },
  mcpLogs: [],
  mcpDrawerOpen: false,
  oauthModalOpen: false,

  sseConnected: false,
  streamingParse: null,
  dineoutVenues: [],

  opsAssumptions: null,

  demoPlayback: {
    running: false,
    paused: false,
    stepIndex: 0,
    caption: '',
    progressPct: 0,
  },

  init: async (initialHuddleCode?: string) => {
    if (get().initialized && !initialHuddleCode) return;
    set({ loading: true, error: null });
    try {
      const data = await api.bootstrap();
      const studentId = getTabStudentId(data.students);
      const student = data.students.find((s) => s.id === studentId) || data.students[0];
      const campus =
        data.campuses.find((c) => c.id === student?.campusId) || data.campuses[0];
      set({
        initialized: true,
        loading: false,
        campuses: data.campuses,
        students: data.students,
        activeHuddles: data.activeHuddles,
        pastHuddles: data.pastHuddles,
        selectedStudentId: studentId,
        selectedCampusId: campus.id,
        selectedGateDropId: campus.gateDrops[1]?.id || campus.gateDrops[0].id,
        mcpStatus: data.mcpStatus,
        mcpLogs: data.mcpLogs,
        opsAssumptions: data.opsAssumptions,
      });

      if (initialHuddleCode) {
        await get().openHuddle(initialHuddleCode, 'room');
      }
    } catch (err) {
      set({
        loading: false,
        error: err instanceof Error ? err.message : 'Failed to connect to Huddle backend',
      });
    }
  },

  setScreen: (screen) => set({ activeScreen: screen, error: null }),

  setCampus: (campusId) => {
    const campus = get().campuses.find((c) => c.id === campusId);
    set({
      selectedCampusId: campusId,
      selectedGateDropId: campus?.gateDrops[0]?.id || '',
    });
  },

  setGateDrop: (gateDropId) => set({ selectedGateDropId: gateDropId }),

  setSelectedStudent: (studentId) => {
    sessionStorage.setItem('huddle_student_id', studentId);
    const stu = get().students.find((s) => s.id === studentId);
    const campus = get().campuses.find((c) => c.id === stu?.campusId);
    const active = get().activeHuddle;
    set({
      selectedStudentId: studentId,
      ...(campus && !active
        ? {
            selectedCampusId: campus.id,
            selectedGateDropId: campus.gateDrops[0].id,
          }
        : {}),
    });
    if (active && !active.memberIds.includes(studentId)) {
      void api.joinHuddle(active.id, studentId).then((updated) => {
        set({ activeHuddle: updated });
      }).catch(() => {});
    }
  },

  setMcpDrawerOpen: (open) => set({ mcpDrawerOpen: open }),
  setOauthModalOpen: (open) => set({ oauthModalOpen: open }),
  clearError: () => set({ error: null }),

  showToast: (text, tone = 'lime') => {
    const id = String(Date.now());
    set({ toast: { id, text, tone } });
    setTimeout(() => {
      if (get().toast?.id === id) set({ toast: null });
    }, 3400);
  },

  toggleMcpMode: async (mode) => {
    try {
      const res = await api.setMcpMode(mode);
      set({ mcpStatus: res.status });
      get().showToast(
        mode === 'live'
          ? res.status.foodConnected
            ? 'Switched to Live Swiggy MCP'
            : 'Live MCP enabled (auto-fallback active until OAuth token connected)'
          : 'Switched to Demo Seeded Data mode',
        mode === 'live' ? 'yellow' : 'lime',
      );
    } catch (err) {
      set({ error: err instanceof Error ? err.message : 'Failed to switch mode' });
    }
  },

  connectMcpToken: async (token) => {
    const res = await api.setMcpToken(token);
    set({ mcpStatus: res.status, oauthModalOpen: false });
    get().showToast('Bearer token saved — Live MCP armed!', 'lime');
  },

  startMcpOAuth: async () => {
    const res = await api.startMcpOAuth('food');
    set({ mcpStatus: res.status });
    return res.authUrl;
  },

  createHuddle: async (input) => {
    set({ busyAction: 'create', error: null });
    try {
      const huddle = await api.createHuddle({
        ...input,
        campusId: get().selectedCampusId,
        gateDropId: get().selectedGateDropId,
        captainId: get().selectedStudentId,
      });
      set((s) => ({
        busyAction: null,
        activeHuddle: huddle,
        activeHuddles: [huddle, ...s.activeHuddles],
      }));
      return huddle;
    } catch (err) {
      set({
        busyAction: null,
        error: err instanceof Error ? err.message : 'Could not create Huddle',
      });
      return null;
    }
  },

  openHuddle: async (idOrCode, targetScreen) => {
    set({ busyAction: 'open', error: null });
    try {
      const stuId = get().selectedStudentId;
      let huddle = await api.getHuddle(idOrCode);
      if (!huddle.memberIds.includes(stuId)) {
        huddle = await api.joinHuddle(huddle.id, stuId);
      }
      const inferred: ScreenId =
        targetScreen ||
        (huddle.status === 'BILL_SPLIT'
          ? 'split'
          : huddle.status === 'RESTAURANT_PICK'
            ? 'cart'
            : huddle.status === 'ORDERED' || huddle.status === 'DELIVERING'
              ? 'tracking'
              : huddle.status === 'DELIVERED'
                ? 'post'
                : 'room');
      set({ busyAction: null, activeHuddle: huddle, activeScreen: inferred });
      return huddle;
    } catch (err) {
      set({
        busyAction: null,
        error: err instanceof Error ? err.message : 'Huddle not found',
      });
      return null;
    }
  },

  joinHuddleByCode: async (code) => {
    const huddle = await get().openHuddle(code.trim(), 'room');
    if (huddle) {
      get().showToast(`Joined ${huddle.code}!`, 'lime');
      return true;
    }
    return false;
  },

  leaveActiveHuddle: async () => {
    const huddle = get().activeHuddle;
    if (!huddle) return;
    try {
      await api.leaveHuddle(huddle.id, get().selectedStudentId);
      set({ activeHuddle: null, activeScreen: 'home' });
      get().showToast('Left Huddle cleanly', 'yellow');
    } catch (err) {
      set({ error: err instanceof Error ? err.message : 'Cannot leave Huddle' });
    }
  },

  addDemoFriends: async () => {
    const huddle = get().activeHuddle;
    if (!huddle) return;
    set({ busyAction: 'friends', error: null });
    try {
      const updated = await api.addDemoFriends(huddle.id);
      set({ busyAction: null, activeHuddle: updated });
      get().showToast('3 hostel friends joined & posted orders!', 'lime');
    } catch (err) {
      set({ busyAction: null, error: err instanceof Error ? err.message : 'Failed adding friends' });
    }
  },

  submitOrderText: async (text, asStudentId) => {
    const huddle = get().activeHuddle;
    if (!huddle || !text.trim()) return;
    const stuId = asStudentId || get().selectedStudentId;
    const stu = get().students.find((s) => s.id === stuId);
    set({
      busyAction: 'parse',
      error: null,
      streamingParse: { senderName: stu?.name || 'Friend', partial: 'Parsing order...' },
    });
    try {
      const res = await api.parseOrder(huddle.id, stuId, text);
      set({ busyAction: null, activeHuddle: res.huddle, streamingParse: null });
    } catch (err) {
      set({
        busyAction: null,
        streamingParse: null,
        error: err instanceof Error ? err.message : 'Order parse failed',
      });
    }
  },

  editOrderItem: async (orderId, patch) => {
    const huddle = get().activeHuddle;
    if (!huddle) return;
    try {
      const updated = await api.editOrder(huddle.id, orderId, patch);
      set({ activeHuddle: updated });
    } catch (err) {
      set({ error: err instanceof Error ? err.message : 'Failed updating item' });
    }
  },

  deleteOrderItem: async (orderId) => {
    const huddle = get().activeHuddle;
    if (!huddle) return;
    try {
      const updated = await api.deleteOrder(huddle.id, orderId);
      set({ activeHuddle: updated });
    } catch (err) {
      set({ error: err instanceof Error ? err.message : 'Failed removing item' });
    }
  },

  matchRestaurants: async (budgetSaverOnly = false) => {
    const huddle = get().activeHuddle;
    if (!huddle) return;
    set({ busyAction: 'match', error: null });
    try {
      const updated = await api.matchRestaurants(huddle.id, budgetSaverOnly);
      set({ busyAction: null, activeHuddle: updated, activeScreen: 'cart' });
    } catch (err) {
      set({
        busyAction: null,
        error: err instanceof Error ? err.message : 'Restaurant search failed',
      });
    }
  },

  selectRestaurant: async (restaurantId, acceptedSwaps = {}) => {
    const huddle = get().activeHuddle;
    if (!huddle) return;
    set({ busyAction: 'cart', error: null });
    try {
      const updated = await api.selectRestaurant(huddle.id, restaurantId, acceptedSwaps);
      set({ busyAction: null, activeHuddle: updated, activeScreen: 'split' });
    } catch (err) {
      set({ busyAction: null, error: err instanceof Error ? err.message : 'Cart build failed' });
    }
  },

  payUpi: async (studentId, payAll = false) => {
    const huddle = get().activeHuddle;
    if (!huddle) return;
    try {
      const updated = await api.payUpi(huddle.id, studentId, payAll);
      set({ activeHuddle: updated });
      get().showToast(payAll ? 'All UPI shares collected!' : 'UPI share marked PAID!', 'lime');
    } catch (err) {
      set({ error: err instanceof Error ? err.message : 'UPI update failed' });
    }
  },

  remindUpi: async (studentId) => {
    const huddle = get().activeHuddle;
    if (!huddle) return;
    try {
      const updated = await api.remindUpi(huddle.id, studentId);
      set({ activeHuddle: updated });
      get().showToast('UPI ping sent to friend tab!', 'yellow');
    } catch (err) {
      set({ error: err instanceof Error ? err.message : 'Failed to send reminder' });
    }
  },

  placeOrder: async (allowLiveCheckout = false) => {
    const huddle = get().activeHuddle;
    if (!huddle) return;
    set({ busyAction: 'checkout', error: null });
    try {
      const updated = await api.checkoutOrder(huddle.id, allowLiveCheckout);
      set({ busyAction: null, activeHuddle: updated, activeScreen: 'tracking' });
    } catch (err) {
      set({ busyAction: null, error: err instanceof Error ? err.message : 'Checkout failed' });
    }
  },

  advanceTracking: async () => {
    const huddle = get().activeHuddle;
    if (!huddle) return;
    set({ busyAction: 'track' });
    try {
      const updated = await api.advanceTracking(huddle.id);
      set({ busyAction: null, activeHuddle: updated });
    } catch (err) {
      set({ busyAction: null, error: err instanceof Error ? err.message : 'Tracking update failed' });
    }
  },

  reassignRunner: async (runnerId) => {
    const huddle = get().activeHuddle;
    if (!huddle) return;
    try {
      const updated = await api.reassignRunner(huddle.id, runnerId);
      set({ activeHuddle: updated });
      get().showToast(`Runner assigned: ${updated.tracking?.runnerName}`, 'lime');
    } catch (err) {
      set({ error: err instanceof Error ? err.message : 'Runner switch failed' });
    }
  },

  submitReview: async (rating, tags) => {
    const huddle = get().activeHuddle;
    if (!huddle) return;
    set({ busyAction: 'review' });
    try {
      const res = await api.submitReview(huddle.id, rating, tags);
      set({ busyAction: null, activeHuddle: res.huddle, students: res.students });
      get().showToast('+1 Free Delivery Credit unlocked & preferences saved!', 'lime');
    } catch (err) {
      set({ busyAction: null, error: err instanceof Error ? err.message : 'Review failed' });
    }
  },

  loadDineoutVenues: async () => {
    try {
      const res = await api.getDineoutUpsell(get().selectedCampusId);
      set({ dineoutVenues: res.venues });
    } catch {
      // ignore non-fatal upsell error
    }
  },

  bookDineout: async (payload) => {
    const huddle = get().activeHuddle;
    if (!huddle) return;
    set({ busyAction: 'dineout' });
    try {
      const updated = await api.bookDineoutTable(huddle.id, payload);
      set({ busyAction: null, activeHuddle: updated });
      get().showToast(`Dineout table booked: ${updated.dineoutBooking?.orderId}`, 'lime');
    } catch (err) {
      set({ busyAction: null, error: err instanceof Error ? err.message : 'Dineout booking failed' });
    }
  },

  launchBudgetSaverHuddle: async () => {
    const huddle = await get().createHuddle({
      title: 'Budget Saver Huddle (Under ₹110)',
      occasion: 'Dinner',
      deliveryTime: 'ASAP · 25m',
      budgetPerPerson: 110,
      cuisines: ['Budget Combos', 'Rolls & Wraps'],
      dietaryMode: 'Mixed',
    });
    if (huddle) {
      set({ activeScreen: 'room' });
      get().showToast('Budget Saver Huddle started at ₹110/person cap!', 'lime');
    }
  },

  updateOpsAssumptions: async (patch) => {
    const updated = await api.updateOpsAssumptions(patch);
    set({ opsAssumptions: updated });
  },

  resetDemo: async () => {
    const res = await api.resetDemo();
    set({
      activeHuddles: res.activeHuddles,
      students: res.students,
      pastHuddles: res.pastHuddles,
      activeHuddle: null,
      activeScreen: 'home',
      demoPlayback: {
        running: false,
        paused: false,
        stepIndex: 0,
        caption: '',
        progressPct: 0,
      },
    });
    get().showToast('Demo state reset to clean competition defaults', 'yellow');
  },

  setDemoPlayback: (patch) =>
    set((s) => ({ demoPlayback: { ...s.demoPlayback, ...patch } })),

  applyHuddleSync: (huddle) =>
    set((s) => {
      const nextList = s.activeHuddles.some((h) => h.id === huddle.id)
        ? s.activeHuddles.map((h) => (h.id === huddle.id ? huddle : h))
        : [huddle, ...s.activeHuddles];
      return {
        activeHuddles: nextList,
        activeHuddle: s.activeHuddle?.id === huddle.id ? huddle : s.activeHuddle,
      };
    }),

  setStreamingParse: (v) => set({ streamingParse: v }),
  setSseConnected: (connected) => set({ sseConnected: connected }),

  appendLogFromSse: (entry) =>
    set((s) => ({
      mcpLogs: [entry, ...s.mcpLogs.filter((l) => l.id !== entry.id)].slice(0, 120),
    })),

  setOpsSync: (payload) =>
    set({
      activeHuddles: payload.huddles,
      pastHuddles: payload.pastHuddles,
      students: payload.students,
    }),
}));
