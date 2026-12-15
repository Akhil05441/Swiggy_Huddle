import type {
  BootstrapPayload,
  DineoutVenue,
  Huddle,
  McpLogEntry,
  McpMode,
  McpStatusInfo,
  OpsAssumptions,
  PastHuddleSummary,
  Student,
} from '@shared/types';

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(options?.headers || {}) },
    ...options,
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(body?.error?.message || body?.error || `Request failed (${res.status})`);
  }
  return body as T;
}

export const api = {
  bootstrap: () => request<BootstrapPayload>('/api/bootstrap'),
  resetDemo: () =>
    request<{ ok: boolean; activeHuddles: Huddle[]; students: Student[]; pastHuddles: PastHuddleSummary[] }>(
      '/api/demo/reset',
      { method: 'POST' },
    ),
  setMcpMode: (mode: McpMode) =>
    request<{ mode: McpMode; status: McpStatusInfo }>('/api/mcp/mode', {
      method: 'POST',
      body: JSON.stringify({ mode }),
    }),
  setMcpToken: (token: string) =>
    request<{ status: McpStatusInfo }>('/api/mcp/token', {
      method: 'POST',
      body: JSON.stringify({ token }),
    }),
  startMcpOAuth: (server: 'food' | 'dineout' = 'food') =>
    request<{ ok: boolean; connected: boolean; authUrl: string | null; status: McpStatusInfo }>(
      '/api/mcp/oauth/start',
      { method: 'POST', body: JSON.stringify({ server }) },
    ),
  createHuddle: (payload: {
    title?: string;
    campusId: string;
    gateDropId: string;
    captainId: string;
    occasion: Huddle['occasion'];
    deliveryTime: string;
    budgetPerPerson: number;
    cuisines: string[];
    dietaryMode: Huddle['dietaryMode'];
  }) =>
    request<Huddle>('/api/huddles', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getHuddle: (idOrCode: string) => request<Huddle>(`/api/huddles/${encodeURIComponent(idOrCode)}`),
  joinHuddle: (huddleId: string, studentId: string) =>
    request<Huddle>(`/api/huddles/${huddleId}/join`, {
      method: 'POST',
      body: JSON.stringify({ studentId }),
    }),
  leaveHuddle: (huddleId: string, studentId: string) =>
    request<Huddle>(`/api/huddles/${huddleId}/leave`, {
      method: 'POST',
      body: JSON.stringify({ studentId }),
    }),
  addDemoFriends: (huddleId: string) =>
    request<Huddle>(`/api/huddles/${huddleId}/demo-friends`, { method: 'POST' }),
  parseOrder: (huddleId: string, studentId: string, text: string) =>
    request<{ huddle: Huddle }>(`/api/huddles/${huddleId}/parse`, {
      method: 'POST',
      body: JSON.stringify({ studentId, text }),
    }),
  editOrder: (
    huddleId: string,
    orderId: string,
    patch: { item?: string; quantity?: number; modifiers?: string[]; dietaryTags?: string[] },
  ) =>
    request<Huddle>(`/api/huddles/${huddleId}/orders/${orderId}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),
  deleteOrder: (huddleId: string, orderId: string) =>
    request<Huddle>(`/api/huddles/${huddleId}/orders/${orderId}`, { method: 'DELETE' }),
  matchRestaurants: (huddleId: string, budgetSaverOnly = false) =>
    request<Huddle>(`/api/huddles/${huddleId}/match-restaurants`, {
      method: 'POST',
      body: JSON.stringify({ budgetSaverOnly }),
    }),
  selectRestaurant: (
    huddleId: string,
    restaurantId: string,
    acceptedSwaps: Record<string, string> = {},
  ) =>
    request<Huddle>(`/api/huddles/${huddleId}/select-restaurant`, {
      method: 'POST',
      body: JSON.stringify({ restaurantId, acceptedSwaps }),
    }),
  payUpi: (huddleId: string, studentId?: string, payAll = false) =>
    request<Huddle>(`/api/huddles/${huddleId}/upi/pay`, {
      method: 'POST',
      body: JSON.stringify({ studentId, payAll }),
    }),
  remindUpi: (huddleId: string, studentId: string) =>
    request<Huddle>(`/api/huddles/${huddleId}/upi/remind`, {
      method: 'POST',
      body: JSON.stringify({ studentId }),
    }),
  checkoutOrder: (huddleId: string, allowLiveCheckout = false) =>
    request<Huddle>(`/api/huddles/${huddleId}/checkout`, {
      method: 'POST',
      body: JSON.stringify({ allowLiveCheckout }),
    }),
  advanceTracking: (huddleId: string) =>
    request<Huddle>(`/api/huddles/${huddleId}/track/advance`, { method: 'POST' }),
  reassignRunner: (huddleId: string, runnerId: string) =>
    request<Huddle>(`/api/huddles/${huddleId}/runner`, {
      method: 'POST',
      body: JSON.stringify({ runnerId }),
    }),
  submitReview: (huddleId: string, rating: number, tags: string[]) =>
    request<{ huddle: Huddle; students: Student[] }>(`/api/huddles/${huddleId}/review`, {
      method: 'POST',
      body: JSON.stringify({ rating, tags }),
    }),
  getDineoutUpsell: (campusId: string) =>
    request<{ venues: DineoutVenue[] }>(`/api/dineout/upsell?campusId=${encodeURIComponent(campusId)}`),
  getDineoutSlots: (restaurantId: string, date: string, campusId: string) =>
    request<{ slots: DineoutVenue['slots']; deals: DineoutVenue['availableDeals'] }>(
      '/api/dineout/slots',
      { method: 'POST', body: JSON.stringify({ restaurantId, date, campusId }) },
    ),
  bookDineoutTable: (
    huddleId: string,
    payload: {
      restaurantId: string;
      restaurantName: string;
      slotId: string;
      slotTime: string;
      dealId: string;
      offerTitle: string;
      guestCount: number;
    },
  ) =>
    request<Huddle>(`/api/huddles/${huddleId}/dineout/book`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getOpsState: () =>
    request<{
      huddles: Huddle[];
      pastHuddles: PastHuddleSummary[];
      students: Student[];
      campuses: BootstrapPayload['campuses'];
      assumptions: OpsAssumptions;
      mcpStatus: McpStatusInfo;
      mcpLogs: McpLogEntry[];
    }>('/api/ops/state'),
  updateOpsAssumptions: (patch: Partial<OpsAssumptions>) =>
    request<OpsAssumptions>('/api/ops/assumptions', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),
};
