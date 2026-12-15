export type McpMode = 'live' | 'demo';

export type McpServerKind = 'food' | 'dineout' | 'llm';

export type McpLogStatus = 'OK' | 'FALLBACK' | 'DRY_RUN' | 'ERROR';

export interface McpLogEntry {
  id: string;
  timestamp: string;
  server: McpServerKind;
  toolName: string;
  mode: 'LIVE' | 'DEMO' | 'FALLBACK' | 'DRY_RUN';
  inputSummary: string;
  latencyMs: number;
  status: McpLogStatus;
  note?: string;
  requestPreview?: unknown;
  responsePreview?: unknown;
}

export interface GateDropPoint {
  id: string;
  label: string;
  shortLabel: string;
  landmark: string;
  addressId: string;
  fullAddress: string;
  latitude: number;
  longitude: number;
  activeBatchRider?: string;
}

export interface Campus {
  id: string;
  name: string;
  shortName: string;
  city: string;
  hostels: string[];
  gateDrops: GateDropPoint[];
}

export interface SavedOrderPreference {
  item: string;
  quantity: number;
  modifiers: string[];
  dietaryTags: string[];
  restaurantName?: string;
  approxPrice: number;
}

export interface Student {
  id: string;
  name: string;
  handle: string;
  avatarColor: string;
  initials: string;
  campusId: string;
  hostel: string;
  room: string;
  upiId: string;
  dietary: 'Veg' | 'Non-Veg' | 'Egg' | 'Jain';
  runnerCount: number;
  weeklyBudget: number;
  weeklySpent: number;
  hostingCredits: number;
  lastOrder: SavedOrderPreference;
}

export type HuddleOccasion = 'Dinner' | 'Exam Night' | 'Match Day' | 'Late-night';
export type DietaryMode = 'Mixed' | 'Veg Only' | 'Jain Friendly';
export type HuddleStatus =
  | 'COLLECTING'
  | 'RESTAURANT_PICK'
  | 'BILL_SPLIT'
  | 'ORDERED'
  | 'DELIVERING'
  | 'DELIVERED';

export interface ParsedOrderItem {
  id: string;
  studentId: string;
  person: string;
  rawText: string;
  item: string;
  quantity: number;
  modifiers: string[];
  dietaryTags: string[];
  maxPrice: number | null;
  confidence: number;
  confidenceLabel: 'HIGH' | 'MEDIUM' | 'SAVED_PREF' | 'EDITED';
  parserSource: 'claude-sonnet-4-6' | 'hinglish-fallback' | 'saved-pref';
  matchedMenuItemId?: string;
  matchedMenuItemName?: string;
  unitPrice?: number;
  overBudget?: boolean;
  isAvailable?: boolean;
  swapSuggestion?: {
    menuItemId: string;
    name: string;
    price: number;
    reason: string;
  };
}

export interface HuddleMessage {
  id: string;
  studentId: string;
  senderName: string;
  senderInitials: string;
  senderColor: string;
  text: string;
  createdAt: string;
  kind: 'order' | 'chat' | 'system' | 'nudge';
  parsedOrderId?: string;
}

export interface MenuVariantOption {
  group_id: string;
  variation_id: string;
  name: string;
  priceDelta: number;
}

export interface MenuItem {
  menu_item_id: string;
  name: string;
  category: string;
  price: number;
  isVeg: boolean;
  isJainFriendly?: boolean;
  inStock: boolean;
  rating?: number;
  tags: string[];
  description: string;
  variations?: MenuVariantOption[];
  valid_addons?: Array<{ id: string; name: string; price: number }>;
}

export interface RestaurantCandidate {
  restaurantId: string;
  name: string;
  cuisines: string[];
  availabilityStatus: 'OPEN' | 'CLOSED';
  etaMins: number;
  rating: number;
  distanceKm: number;
  deliveryFee: number;
  packingFee: number;
  minFreeDelivery?: number;
  matchScore: number;
  totalEstimatedItemsCost: number;
  perPersonEstimatedAvg: number;
  availableCount: number;
  requestedCount: number;
  reasons: string[];
  aiSummary: string;
  matchedItems: Array<{
    orderId: string;
    studentId: string;
    person: string;
    requestedItem: string;
    quantity: number;
    menuItem: MenuItem | null;
    inStock: boolean;
    swapOption: MenuItem | null;
    lineTotal: number;
  }>;
  menuItems: MenuItem[];
}

export interface CouponOption {
  couponCode: string;
  title: string;
  description: string;
  discountAmount: number;
  minOrderValue: number;
}

export interface CartItem {
  orderId: string;
  studentId: string;
  person: string;
  menu_item_id: string;
  name: string;
  quantity: number;
  unitPrice: number;
  modifiers: string[];
  lineTotal: number;
  isVeg: boolean;
}

export interface FoodCart {
  restaurantId: string;
  restaurantName: string;
  addressId: string;
  items: CartItem[];
  itemTotal: number;
  deliveryFee: number;
  platformFee: number;
  packagingFee: number;
  taxes: number;
  discount: number;
  couponCode: string | null;
  availableCoupons: CouponOption[];
  grandTotal: number;
  etaMins: number;
}

export interface SplitRow {
  studentId: string;
  name: string;
  initials: string;
  avatarColor: string;
  upiId: string;
  items: Array<{ name: string; quantity: number; amount: number }>;
  itemsSubtotal: number;
  sharedFeesShare: number;
  taxesShare: number;
  discountShare: number;
  finalAmount: number;
  soloEquivalent: number;
  savings: number;
  upiStatus: 'PAID' | 'PENDING';
  remindedAt?: string;
}

export interface BillSplit {
  rows: SplitRow[];
  totalCart: number;
  totalSoloEquivalent: number;
  totalGroupSavings: number;
  avgSavingsPerPerson: number;
  captainFrontedAmount: number;
  allPaid: boolean;
}

export type TrackingStage =
  | 'PLACED'
  | 'PREPARING'
  | 'RIDER_ASSIGNED'
  | 'OUT_FOR_DELIVERY'
  | 'AT_GATE_DROP'
  | 'PICKED_UP';

export interface TrackingState {
  orderId: string;
  pickupCode: string;
  qrPayload: string;
  stage: TrackingStage;
  etaMins: number;
  riderName: string;
  riderPhone: string;
  riderVehicle: string;
  runnerId: string;
  runnerName: string;
  batchedHuddleCodes: string[];
  batchMinutesSaved: number;
  isDryRun: boolean;
  trackUrl: string;
  updatedAt: string;
}

export interface PostOrderReview {
  rating: number;
  tags: string[];
  creditAwarded: number;
  savedPrefsCount: number;
  submittedAt: string;
}

export interface DineoutVenue {
  restaurantId: string;
  name: string;
  locality: string;
  cuisines: string[];
  rating: number;
  costForTwo: number;
  offerBadge: string;
  availableDeals: Array<{
    dealId: string;
    title: string;
    discountPct: number;
    isFree: boolean;
  }>;
  slots: Array<{
    slotId: string;
    slotTime: string;
    label: string;
    dealId: string;
  }>;
}

export interface DineoutBooking {
  orderId: string;
  restaurantId: string;
  restaurantName: string;
  slotId: string;
  slotTime: string;
  dealId: string;
  offerTitle: string;
  guestCount: number;
  status: string;
  isDryRun: boolean;
}

export interface Huddle {
  id: string;
  code: string;
  title: string;
  campusId: string;
  gateDropId: string;
  captainId: string;
  occasion: HuddleOccasion;
  deliveryTime: string;
  budgetPerPerson: number;
  cuisines: string[];
  dietaryMode: DietaryMode;
  status: HuddleStatus;
  createdAt: string;
  memberIds: string[];
  messages: HuddleMessage[];
  orders: ParsedOrderItem[];
  candidateRestaurants: RestaurantCandidate[];
  selectedRestaurantId: string | null;
  cart: FoodCart | null;
  split: BillSplit | null;
  tracking: TrackingState | null;
  review: PostOrderReview | null;
  dineoutBooking: DineoutBooking | null;
}

export interface PastHuddleSummary {
  id: string;
  code: string;
  dateLabel: string;
  occasion: HuddleOccasion;
  restaurantName: string;
  campusId: string;
  gateDropLabel: string;
  memberCount: number;
  totalAmount: number;
  savingsTotal: number;
  runnerName: string;
}

export interface OpsAssumptions {
  soloDeliveryCostToSwiggy: number;
  huddleDeliveryCostToSwiggy: number;
  soloDeliveryFeeUser: number;
  huddleDeliveryFeeUser: number;
  platformFeePerOrder: number;
  commissionRatePct: number;
  avgSoloOrderValue: number;
  avgHuddleOrderValue: number;
  avgHuddleSize: number;
  soloRiderMins: number;
  huddleRiderMins: number;
  soloFailedDeliveryPct: number;
  huddleFailedDeliveryPct: number;
  baselineCampusOrdersPerWeek: number;
}

export interface McpStatusInfo {
  mode: McpMode;
  dryRunDefault: boolean;
  hasAnthropicKey: boolean;
  foodConnected: boolean;
  dineoutConnected: boolean;
  foodTools: string[];
  dineoutTools: string[];
  oauthPending: boolean;
  lastError?: string;
}

export interface BootstrapPayload {
  campuses: Campus[];
  students: Student[];
  activeHuddles: Huddle[];
  pastHuddles: PastHuddleSummary[];
  mcpStatus: McpStatusInfo;
  mcpLogs: McpLogEntry[];
  opsAssumptions: OpsAssumptions;
}
