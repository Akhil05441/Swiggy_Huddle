import crypto from 'node:crypto';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import type { OAuthClientProvider } from '@modelcontextprotocol/sdk/client/auth.js';
import type {
  OAuthClientInformationMixed,
  OAuthClientMetadata,
  OAuthTokens,
} from '@modelcontextprotocol/sdk/shared/auth.js';
import type {
  CouponOption,
  DineoutBooking,
  DineoutVenue,
  FoodCart,
  McpLogEntry,
  McpServerKind,
  McpStatusInfo,
  MenuItem,
} from '../../../shared/types.js';
import { DINEOUT_VENUES, SEED_RESTAURANTS } from '../data/seed.js';
import { store } from '../store/state.js';

const FOOD_TOOLS_FALLBACK = [
  'get_addresses',
  'create_address',
  'delete_address',
  'search_restaurants',
  'get_restaurant_menu',
  'search_menu',
  'get_food_cart',
  'update_food_cart',
  'flush_food_cart',
  'fetch_food_coupons',
  'apply_food_coupon',
  'get_payment_options',
  'check_payment_status',
  'confirm_order',
  'place_food_order',
  'get_food_orders',
  'get_food_order_details',
  'track_food_order',
  'get_food_delivery_status',
  'report_error',
];

const DINEOUT_TOOLS_FALLBACK = [
  'search_restaurants_dineout',
  'get_restaurant_details',
  'render_restaurants_dineout',
  'get_available_slots',
  'create_cart',
  'book_table',
  'get_payment_options',
  'check_payment_status',
  'confirm_order',
  'get_booking_status',
  'report_error',
];

class MemoryOAuthProvider implements OAuthClientProvider {
  private serverKind: 'food' | 'dineout';
  private clientInfo?: OAuthClientInformationMixed;
  private savedTokens?: OAuthTokens;
  private verifier = '';
  public pendingAuthUrl?: string;

  constructor(serverKind: 'food' | 'dineout', initialBearerToken?: string) {
    this.serverKind = serverKind;
    if (initialBearerToken) {
      this.savedTokens = {
        access_token: initialBearerToken,
        token_type: 'Bearer',
      };
    }
  }

  get redirectUrl(): string {
    const port = process.env.PORT || '4000';
    const baseUrl =
      process.env.PUBLIC_URL?.replace(/\/$/, '') ||
      process.env.RENDER_EXTERNAL_URL?.replace(/\/$/, '') ||
      `http://localhost:${port}`;
    return `${baseUrl}/api/mcp/oauth/callback?server=${this.serverKind}`;
  }

  get clientMetadata(): OAuthClientMetadata {
    return {
      client_name: `Swiggy Huddle (${this.serverKind})`,
      redirect_uris: [this.redirectUrl],
      grant_types: ['authorization_code', 'refresh_token'],
      response_types: ['code'],
      token_endpoint_auth_method: 'none',
    };
  }

  clientInformation() {
    return this.clientInfo;
  }

  saveClientInformation(info: OAuthClientInformationMixed) {
    this.clientInfo = info;
  }

  tokens() {
    return this.savedTokens;
  }

  saveTokens(tokens: OAuthTokens) {
    this.savedTokens = tokens;
  }

  setStaticToken(token: string) {
    this.savedTokens = {
      access_token: token,
      token_type: 'Bearer',
    };
  }

  clearTokens() {
    this.savedTokens = undefined;
    this.pendingAuthUrl = undefined;
  }

  redirectToAuthorization(authorizationUrl: URL) {
    this.pendingAuthUrl = authorizationUrl.toString();
  }

  saveCodeVerifier(codeVerifier: string) {
    this.verifier = codeVerifier;
  }

  codeVerifier() {
    return this.verifier;
  }
}

interface McpEndpointSlot {
  kind: 'food' | 'dineout';
  url: string;
  oauth: MemoryOAuthProvider;
  client: Client | null;
  transport: StreamableHTTPClientTransport | null;
  tools: string[];
  connected: boolean;
  lastError?: string;
}

class SwiggyMcpGateway {
  private foodSlot: McpEndpointSlot;
  private dineoutSlot: McpEndpointSlot;
  private demoCart: FoodCart | null = null;

  constructor() {
    const token = process.env.SWIGGY_MCP_TOKEN?.trim() || undefined;
    this.foodSlot = {
      kind: 'food',
      url: process.env.SWIGGY_FOOD_MCP_URL || 'https://mcp.swiggy.com/food',
      oauth: new MemoryOAuthProvider('food', token),
      client: null,
      transport: null,
      tools: [...FOOD_TOOLS_FALLBACK],
      connected: false,
    };
    this.dineoutSlot = {
      kind: 'dineout',
      url: process.env.SWIGGY_DINEOUT_MCP_URL || 'https://mcp.swiggy.com/dineout',
      oauth: new MemoryOAuthProvider('dineout', token),
      client: null,
      transport: null,
      tools: [...DINEOUT_TOOLS_FALLBACK],
      connected: false,
    };
  }

  getStatus(): McpStatusInfo {
    return {
      mode: store.getMcpMode(),
      dryRunDefault: (process.env.SWIGGY_MCP_DRY_RUN_DEFAULT ?? 'true') !== 'false',
      hasAnthropicKey: Boolean(process.env.ANTHROPIC_API_KEY?.trim()),
      foodConnected: this.foodSlot.connected,
      dineoutConnected: this.dineoutSlot.connected,
      foodTools: this.foodSlot.tools,
      dineoutTools: this.dineoutSlot.tools,
      oauthPending: Boolean(
        this.foodSlot.oauth.pendingAuthUrl || this.dineoutSlot.oauth.pendingAuthUrl,
      ),
      lastError: this.foodSlot.lastError || this.dineoutSlot.lastError,
    };
  }

  setStaticToken(token: string) {
    if (!token.trim()) {
      this.foodSlot.oauth.clearTokens();
      this.dineoutSlot.oauth.clearTokens();
      this.foodSlot.connected = false;
      this.dineoutSlot.connected = false;
      return;
    }
    this.foodSlot.oauth.setStaticToken(token.trim());
    this.dineoutSlot.oauth.setStaticToken(token.trim());
  }

  async startOAuth(kind: 'food' | 'dineout' = 'food') {
    const slot = kind === 'food' ? this.foodSlot : this.dineoutSlot;
    slot.oauth.pendingAuthUrl = undefined;
    try {
      const transport = new StreamableHTTPClientTransport(new URL(slot.url), {
        authProvider: slot.oauth,
      });
      const client = new Client({ name: 'swiggy-huddle', version: '1.0.0' });
      slot.transport = transport;
      slot.client = client;
      await client.connect(transport);
      const listed = await client.listTools();
      slot.tools = listed.tools.map((t) => t.name);
      slot.connected = true;
      slot.lastError = undefined;
      return { connected: true, authUrl: null, tools: slot.tools };
    } catch (err) {
      if (slot.oauth.pendingAuthUrl) {
        return {
          connected: false,
          authUrl: slot.oauth.pendingAuthUrl,
          tools: slot.tools,
        };
      }
      const message = err instanceof Error ? err.message : String(err);
      slot.lastError = message;
      throw err;
    }
  }

  async finishOAuth(kind: 'food' | 'dineout', code: string) {
    const slot = kind === 'food' ? this.foodSlot : this.dineoutSlot;
    if (!slot.transport) {
      slot.transport = new StreamableHTTPClientTransport(new URL(slot.url), {
        authProvider: slot.oauth,
      });
    }
    await slot.transport.finishAuth(code);
    const client = new Client({ name: 'swiggy-huddle', version: '1.0.0' });
    await client.connect(slot.transport);
    const listed = await client.listTools();
    slot.client = client;
    slot.tools = listed.tools.map((t) => t.name);
    slot.connected = true;
    slot.lastError = undefined;
    store.setMcpMode('live');
    return { connected: true, tools: slot.tools };
  }

  private async ensureLiveClient(slot: McpEndpointSlot): Promise<Client> {
    if (slot.client && slot.connected) {
      return slot.client;
    }
    const tokens = slot.oauth.tokens();
    if (!tokens?.access_token) {
      throw new Error('Swiggy MCP OAuth token not connected (using fallback data)');
    }
    const transport = new StreamableHTTPClientTransport(new URL(slot.url), {
      authProvider: slot.oauth,
      requestInit: {
        headers: {
          Authorization: `Bearer ${tokens.access_token}`,
        },
      },
    });
    const client = new Client({ name: 'swiggy-huddle', version: '1.0.0' });
    await client.connect(transport);
    const listed = await client.listTools();
    slot.transport = transport;
    slot.client = client;
    slot.tools = listed.tools.map((t) => t.name);
    slot.connected = true;
    slot.lastError = undefined;
    return client;
  }

  private extractStructured(rawResult: unknown): Record<string, unknown> {
    if (!rawResult || typeof rawResult !== 'object') return {};
    const res = rawResult as {
      structuredContent?: Record<string, unknown>;
      content?: Array<{ type?: string; text?: string }>;
    };
    if (res.structuredContent && typeof res.structuredContent === 'object') {
      const data = res.structuredContent.data;
      if (data && typeof data === 'object') {
        return data as Record<string, unknown>;
      }
      return res.structuredContent;
    }
    const firstText = res.content?.find((c) => c.type === 'text' && c.text)?.text;
    if (firstText) {
      try {
        return JSON.parse(firstText) as Record<string, unknown>;
      } catch {
        return { text: firstText };
      }
    }
    return {};
  }

  private logCall(
    server: McpServerKind,
    toolName: string,
    mode: McpLogEntry['mode'],
    inputSummary: string,
    startedAt: number,
    status: McpLogEntry['status'],
    requestPreview: unknown,
    responsePreview: unknown,
    note?: string,
  ) {
    store.appendMcpLog({
      id: `mcp_${crypto.randomUUID().slice(0, 8)}`,
      timestamp: new Date().toISOString(),
      server,
      toolName,
      mode,
      inputSummary,
      latencyMs: Math.max(12, Date.now() - startedAt),
      status,
      note,
      requestPreview,
      responsePreview,
    });
  }

  /**
   * Executes a Swiggy MCP tool in 'live' or 'demo' mode.
   * When live mode fails (no OAuth token, network error, rate limit), automatically falls back
   * to the realistic seeded handler and logs a FALLBACK entry so demos never fail.
   */
  async invokeTool<T>(
    server: 'food' | 'dineout',
    toolName: string,
    args: Record<string, unknown>,
    inputSummary: string,
    demoHandler: () => Promise<T> | T,
    options?: { dryRun?: boolean },
  ): Promise<{ data: T; mode: McpLogEntry['mode']; note?: string }> {
    const startedAt = Date.now();
    const isMutatingCheckout = toolName === 'place_food_order' || toolName === 'book_table';
    const dryRun = options?.dryRun ?? false;

    if (isMutatingCheckout && dryRun) {
      const data = await demoHandler();
      this.logCall(
        server,
        toolName,
        'DRY_RUN',
        inputSummary,
        startedAt,
        'DRY_RUN',
        args,
        data,
        'Dry-run guardrail active: Swiggy MCP has no server-side sandbox flag; simulated checkout locally.',
      );
      return {
        data,
        mode: 'DRY_RUN',
        note: 'Dry-run checkout simulated locally (no real charge placed).',
      };
    }

    if (store.getMcpMode() === 'live') {
      const slot = server === 'food' ? this.foodSlot : this.dineoutSlot;
      try {
        const client = await this.ensureLiveClient(slot);
        const raw = await client.callTool({
          name: toolName,
          arguments: args,
        });
        const parsed = this.extractStructured(raw) as T;
        this.logCall(server, toolName, 'LIVE', inputSummary, startedAt, 'OK', args, parsed);
        return { data: parsed, mode: 'LIVE' };
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        slot.lastError = message;
        const fallbackData = await demoHandler();
        this.logCall(
          server,
          toolName,
          'FALLBACK',
          inputSummary,
          startedAt,
          'FALLBACK',
          args,
          fallbackData,
          `Live MCP unavailable (${message}) — served seeded Swiggy-schema fallback.`,
        );
        return { data: fallbackData, mode: 'FALLBACK', note: message };
      }
    }

    // Simulated realistic MCP latency (45-120ms) in Demo mode
    await new Promise((r) => setTimeout(r, 45 + Math.floor(Math.random() * 65)));
    const demoData = await demoHandler();
    this.logCall(server, toolName, 'DEMO', inputSummary, startedAt, 'OK', args, demoData);
    return { data: demoData, mode: 'DEMO' };
  }

  // ---- Typed Food MCP Wrappers matching official Swiggy Food MCP tool names & schemas ----

  async getAddresses(campusId: string) {
    const campus = store.getCampuses().find((c) => c.id === campusId) || store.getCampuses()[0];
    return this.invokeTool(
      'food',
      'get_addresses',
      { page: 1 },
      `campus=${campus.shortName}`,
      () => ({
        addresses: campus.gateDrops.map((g) => ({
          id: g.addressId,
          addressLine: g.fullAddress,
          addressCategory: 'OTHER',
          tag: g.shortLabel,
          latitude: g.latitude,
          longitude: g.longitude,
        })),
        resolution: {
          defaultAddressId: campus.gateDrops[0].addressId,
          resolutionSource: 'campus_gate_drop',
        },
      }),
    );
  }

  async searchRestaurants(addressId: string, query: string, campusId: string) {
    return this.invokeTool(
      'food',
      'search_restaurants',
      { addressId, query },
      `addr=${addressId}, q="${query}"`,
      () => {
        const qTokens = query.toLowerCase().split(/[\s,]+/).filter(Boolean);
        const list = SEED_RESTAURANTS.filter((r) => r.campusIds.includes(campusId)).map((r) => {
          const hay = `${r.name} ${r.cuisines.join(' ')}`.toLowerCase();
          const relevance = qTokens.filter((t) => hay.includes(t)).length;
          return {
            id: r.restaurantId,
            name: r.name,
            cuisines: r.cuisines,
            availabilityStatus: r.availabilityStatus,
            rating: r.rating,
            deliveryTime: r.etaMins,
            distance: r.distanceKm,
            deliveryFee: r.deliveryFee,
            packingFee: r.packingFee,
            relevance,
          };
        });
        list.sort((a, b) => b.relevance - a.relevance || a.deliveryTime - b.deliveryTime);
        return { restaurants: list };
      },
    );
  }

  async getRestaurantMenu(restaurantId: string, addressId: string): Promise<{
    data: { restaurantId: string; items: MenuItem[]; coupons: CouponOption[] };
    fromCache: boolean;
  }> {
    const cacheKey = `${restaurantId}:${addressId}`;
    const cached = store.getCachedMenu(cacheKey) as
      | { restaurantId: string; items: MenuItem[]; coupons: CouponOption[] }
      | null;
    if (cached) {
      return { data: cached, fromCache: true };
    }

    const res = await this.invokeTool(
      'food',
      'get_restaurant_menu',
      { restaurantId, addressId },
      `rest=${restaurantId}, addr=${addressId}`,
      () => {
        const found =
          SEED_RESTAURANTS.find((r) => r.restaurantId === restaurantId) || SEED_RESTAURANTS[0];
        return {
          restaurantId: found.restaurantId,
          items: found.menu,
          coupons: found.coupons,
        };
      },
    );

    const normalized = this.normalizeMenuPayload(restaurantId, res.data);
    store.setCachedMenu(cacheKey, normalized);
    return { data: normalized, fromCache: false };
  }

  private normalizeMenuPayload(
    restaurantId: string,
    raw: unknown,
  ): { restaurantId: string; items: MenuItem[]; coupons: CouponOption[] } {
    const obj = (raw || {}) as Record<string, unknown>;
    if (Array.isArray(obj.items)) {
      return {
        restaurantId,
        items: obj.items as MenuItem[],
        coupons: (obj.coupons as CouponOption[]) || [],
      };
    }
    // Support real Swiggy MCP categories/subcategories nested format
    const collected: MenuItem[] = [];
    const categories = Array.isArray(obj.categories) ? obj.categories : [];
    for (const cat of categories as Array<Record<string, unknown>>) {
      const catName = String(cat.name || 'Menu');
      const items = Array.isArray(cat.items) ? cat.items : [];
      for (const it of items as Array<Record<string, unknown>>) {
        collected.push({
          menu_item_id: String(it.menu_item_id || it.id || crypto.randomUUID()),
          name: String(it.name || 'Dish'),
          category: catName,
          price: Number(it.price || 120),
          isVeg: Boolean(it.isVeg ?? true),
          inStock: it.inStock !== false,
          tags: [String(it.name || '').toLowerCase(), catName.toLowerCase()],
          description: String(it.description || ''),
        });
      }
    }
    const seed = SEED_RESTAURANTS.find((r) => r.restaurantId === restaurantId);
    return {
      restaurantId,
      items: collected.length ? collected : seed?.menu || [],
      coupons: seed?.coupons || [],
    };
  }

  async updateFoodCart(
    restaurantId: string,
    restaurantName: string,
    addressId: string,
    items: FoodCart['items'],
    deliveryFee: number,
    packagingFee: number,
    etaMins: number,
    coupons: CouponOption[],
  ) {
    const mcpItemsPayload = items.map((it) => ({
      menu_item_id: it.menu_item_id,
      quantity: it.quantity,
    }));

    return this.invokeTool(
      'food',
      'update_food_cart',
      { restaurantId, addressId, items: mcpItemsPayload },
      `rest=${restaurantId}, ${items.length} line items`,
      () => {
        const itemTotal = items.reduce((s, i) => s + i.lineTotal, 0);
        const platformFee = 10;
        const taxes = Math.round(itemTotal * 0.05);
        const cart: FoodCart = {
          restaurantId,
          restaurantName,
          addressId,
          items,
          itemTotal,
          deliveryFee,
          platformFee,
          packagingFee,
          taxes,
          discount: 0,
          couponCode: null,
          availableCoupons: coupons,
          grandTotal: itemTotal + deliveryFee + platformFee + packagingFee + taxes,
          etaMins,
        };
        this.demoCart = cart;
        return cart;
      },
    );
  }

  async fetchFoodCoupons(cart: FoodCart) {
    return this.invokeTool(
      'food',
      'fetch_food_coupons',
      {},
      `cartTotal=₹${cart.itemTotal}`,
      () => ({
        coupons: cart.availableCoupons.filter((c) => cart.itemTotal >= c.minOrderValue),
      }),
    );
  }

  async applyFoodCoupon(cart: FoodCart, couponCode: string) {
    return this.invokeTool(
      'food',
      'apply_food_coupon',
      { couponCode },
      `coupon=${couponCode}`,
      () => {
        const match = cart.availableCoupons.find(
          (c) => c.couponCode.toUpperCase() === couponCode.toUpperCase(),
        );
        const discount = match && cart.itemTotal >= match.minOrderValue ? match.discountAmount : 0;
        const updated: FoodCart = {
          ...cart,
          discount,
          couponCode: discount > 0 ? match!.couponCode : null,
          grandTotal: Math.max(
            0,
            cart.itemTotal +
              cart.deliveryFee +
              cart.platformFee +
              cart.packagingFee +
              cart.taxes -
              discount,
          ),
        };
        this.demoCart = updated;
        return updated;
      },
    );
  }

  async getFoodCart(fallbackCart: FoodCart) {
    return this.invokeTool(
      'food',
      'get_food_cart',
      {},
      `verify cart (${fallbackCart.items.length} items)`,
      () => this.demoCart || fallbackCart,
    );
  }

  async getPaymentOptions() {
    return this.invokeTool(
      'food',
      'get_payment_options',
      {},
      'fetch live payment rails',
      () => ({
        options: [
          { id: 'HUDDLE_UPI_COLLECT', label: 'Huddle Split UPI Collect (Escrow)', badge: 'ZERO CAPTAIN FRONTING' },
          { id: 'UPI_QR', label: 'Swiggy UPI Scan QR', badge: 'INSTANT' },
          { id: 'COD', label: 'Cash at Gate Drop', badge: 'BACKUP' },
        ],
      }),
    );
  }

  async placeFoodOrder(addressId: string, paymentMethod: string, dryRun: boolean) {
    return this.invokeTool(
      'food',
      'place_food_order',
      { addressId, paymentMethod },
      `addr=${addressId}, method=${paymentMethod}`,
      () => {
        const orderId = `SWG-${Math.floor(100000 + Math.random() * 899999)}`;
        return {
          orderId,
          status: 'PLACED',
          isDryRun: dryRun,
          trackUrl: `https://www.swiggy.com/track-order/${orderId}`,
        };
      },
      { dryRun },
    );
  }

  async trackFoodOrder(orderId: string, currentStage: string, etaMins: number) {
    return this.invokeTool(
      'food',
      'track_food_order',
      { orderId },
      `orderId=${orderId}`,
      () => ({
        orderId,
        status: currentStage,
        etaMins,
        trackUrl: `https://www.swiggy.com/track-order/${orderId}`,
      }),
    );
  }

  // ---- Typed Dineout MCP Wrappers ----

  async searchDineoutVenues(latitude: number, longitude: number, query: string) {
    return this.invokeTool(
      'dineout',
      'search_restaurants_dineout',
      { latitude, longitude, query },
      `lat=${latitude.toFixed(3)}, q="${query}"`,
      (): { venues: DineoutVenue[] } => ({ venues: DINEOUT_VENUES }),
    );
  }

  async getDineoutSlots(restaurantId: string, date: string, latitude: number, longitude: number) {
    return this.invokeTool(
      'dineout',
      'get_available_slots',
      { restaurantId, date, latitude, longitude },
      `rest=${restaurantId}, date=${date}`,
      () => {
        const venue = DINEOUT_VENUES.find((v) => v.restaurantId === restaurantId) || DINEOUT_VENUES[0];
        return { slots: venue.slots, deals: venue.availableDeals };
      },
    );
  }

  async bookDineoutTable(params: {
    restaurantId: string;
    restaurantName: string;
    slotId: string;
    slotTime: string;
    dealId: string;
    offerTitle: string;
    guestCount: number;
    latitude: number;
    longitude: number;
    dryRun: boolean;
  }): Promise<{ data: DineoutBooking; mode: McpLogEntry['mode'] }> {
    const res = await this.invokeTool(
      'dineout',
      'book_table',
      {
        restaurantId: params.restaurantId,
        slotId: params.slotId,
        dealId: params.dealId,
        guestCount: params.guestCount,
        slotTime: params.slotTime,
        latitude: params.latitude,
        longitude: params.longitude,
      },
      `rest=${params.restaurantId}, guests=${params.guestCount}, slot=${params.slotTime}`,
      (): DineoutBooking => ({
        orderId: `DIN-${Math.floor(10000 + Math.random() * 89999)}`,
        restaurantId: params.restaurantId,
        restaurantName: params.restaurantName,
        slotId: params.slotId,
        slotTime: params.slotTime,
        dealId: params.dealId,
        offerTitle: params.offerTitle,
        guestCount: params.guestCount,
        status: 'CONFIRMED',
        isDryRun: params.dryRun,
      }),
      { dryRun: params.dryRun },
    );
    return { data: res.data, mode: res.mode };
  }
}

export const mcpGateway = new SwiggyMcpGateway();
