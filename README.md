# Swiggy Huddle — Campus Group Ordering via Swiggy MCP

> **Food for Thought 2.0** · Team Swiggers  
> Make the hostel floor or friend group the unit of ordering, and the campus gate the unit of delivery.

## 1. Architecture Overview

```mermaid
flowchart LR
  subgraph Client["React + Vite + Tailwind (390px Phone + /ops)"]
    UI["8 Neo-Brutalist Phone Screens"]
    Store["Zustand Store + sessionStorage Persona"]
    Ops["/ops Dark Command Center (Recharts)"]
    McpPanel["Collapsible MCP Activity Panel"]
  end

  subgraph Server["Express Backend (:4000)"]
    Routes["REST + SSE Streams (/api/huddles/:id/stream, /api/stream/global)"]
    Parser["Order Parser (Anthropic claude-sonnet-4-6 + Hinglish Fallback)"]
    Engine["Huddle Engine (Match, Swap, Split, Runner, Batching)"]
    McpClient["SwiggyMcpGateway (Streamable HTTP + OAuth 2.1 PKCE + Menu Cache)"]
  end

  subgraph External["External APIs & MCP"]
    Claude["Anthropic Messages API (claude-sonnet-4-6)"]
    FoodMCP["Swiggy Food MCP (mcp.swiggy.com/food)"]
    DineoutMCP["Swiggy Dineout MCP (mcp.swiggy.com/dineout)"]
  end

  UI -->|REST + SSE| Routes
  Ops -->|SSE /ops| Routes
  Store <-->|Logs & Mode| McpPanel
  Routes --> Parser
  Routes --> Engine
  Engine --> McpClient
  Parser -->|Streaming JSON| Claude
  McpClient -->|JSON-RPC 2.0| FoodMCP
  McpClient -->|JSON-RPC 2.0| DineoutMCP
```

## 2. Project Structure

```text
├── shared/types.ts                  # Shared contracts between server and client
├── server/
│   └── src/
│       ├── index.ts                 # Express server entrypoint (:4000)
│       ├── data/seed.ts             # 3 campuses, 12 students, menus, Dineout venues, past Huddles
│       ├── store/state.ts           # In-memory store, menu cache, SSE broadcasters, JSON snapshot
│       ├── services/mcpClient.ts    # Swiggy Food & Dineout MCP Streamable HTTP + OAuth 2.1 PKCE + fallback
│       ├── services/orderParser.ts  # claude-sonnet-4-6 streaming JSON parser + Hinglish fallback
│       ├── services/huddleEngine.ts # Top-3 ranking, item swaps, bill split, rotating runner, batching
│       └── routes/api.ts            # REST + SSE API routes
├── client/
│   └── src/
│       ├── App.tsx                  # Phone frame + Desktop companion controls + Router (/ and /ops)
│       ├── store/useHuddleStore.ts  # Zustand state + per-tab persona persistence
│       ├── components/              # NeoPrimitives, McpActivityPanel, DemoRunner (90s auto-play)
│       ├── screens/                 # 8 mobile-first screens (Home -> Post-Order & Budget)
│       └── pages/OpsDashboardPage.tsx # Full-width dark /ops Unit Economics & Pilot Planner
├── DEMO_SCRIPT.md                   # 2.5-minute competition walkthrough script
└── .env.example                     # Backend-only environment variables
```

## 3. Swiggy MCP Usage Map

Swiggy exposes Streamable HTTP MCP servers (`https://mcp.swiggy.com/food` — 20 tools; `https://mcp.swiggy.com/dineout` — 11 tools) using OAuth 2.1 PKCE.  
In this app, `SwiggyMcpGateway` (`server/src/services/mcpClient.ts`) uses the official `@modelcontextprotocol/sdk` (`Client` + `StreamableHTTPClientTransport`) and logs every call to the collapsible **MCP Activity** panel.

| Screen / Flow | Backend Trigger | Swiggy MCP Tool(s) | Purpose & Fallback Behavior |
| --- | --- | --- | --- |
| `01 Onboarding` & `04 MCP Matcher` | `matchRestaurantsForHuddle` | `get_addresses` | Resolves campus Gate Drop point to a serviceable `addressId` (falls back to seeded `addr_iitb_*` / `addr_bits_*` / `addr_vit_*`). |
| `04 MCP Matcher` | `matchRestaurantsForHuddle` | `search_restaurants` | Searches open, serviceable partner restaurants matching group cuisines & budget cap. |
| `04 MCP Matcher` | `getRestaurantMenu` | `get_restaurant_menu` | Fetches restaurant categories/items (`menu_item_id`, `inStock`, `price`) with 10-minute session menu caching. |
| `04 Cart Sync` | `buildCartForRestaurant` | `update_food_cart`, `fetch_food_coupons`, `apply_food_coupon`, `get_food_cart` | Builds single group cart, discovers & auto-applies best Huddle coupon (`HUDDLE50`), verifies final cart totals. |
| `05 Bill Split & Checkout` | `POST /api/huddles/:id/checkout` | `get_payment_options`, `place_food_order` | Fetches payment rails and places order. **Dry-run guarded by default** because Swiggy MCP lacks a server-side sandbox flag. |
| `06 Gate Drop Tracker` | `POST /api/huddles/:id/track/advance` | `track_food_order` | Polls live order stage, ETA, and `trackUrl` while displaying Gate Drop pickup code, rotating Runner, and batching. |
| `07 Post-Order & Dineout` | `GET /api/dineout/upsell`, `POST /api/dineout/slots`, `POST /api/huddles/:id/dineout/book` | `search_restaurants_dineout`, `get_available_slots`, `book_table` | Surfaces weekend group dinner offers near campus and books a group table (dry-run guarded by default). |
| `03 Huddle Room` | `parseOrderWithAgent` | Anthropic `claude-sonnet-4-6` | Streams JSON `{item, quantity, modifiers, dietaryTags, maxPrice, confidence}` with Zod validation + Hinglish fallback. |

## 4. Setup & Running Locally

### Prerequisites
- Node.js 20+ (tested on Node v24.20.0) and npm

### Environment Variables (`.env`)
Copy `.env.example` to `.env` (kept on backend only; never exposed to client):
- `PORT=4000`
- `CLIENT_ORIGIN=http://localhost:5173`
- `ANTHROPIC_API_KEY=` *(optional — enables live `claude-sonnet-4-6` streaming order parsing; local Hinglish parser runs automatically if omitted)*
- `SWIGGY_FOOD_MCP_URL=https://mcp.swiggy.com/food`
- `SWIGGY_DINEOUT_MCP_URL=https://mcp.swiggy.com/dineout`
- `SWIGGY_MCP_TOKEN=` *(optional static OAuth bearer token; or connect live via the plug icon in the MCP Activity panel)*
- `SWIGGY_MCP_DRY_RUN_DEFAULT=true`

### Run Commands
```bash
npm install
npm --prefix server install
npm --prefix client install
npm run dev
```
- Phone App: `http://localhost:5173`
- Ops Dashboard: `http://localhost:5173/ops`
- Express API: `http://localhost:4000/api/health`

### Multi-Tab Real-Time Demo
1. Start or open any Huddle on `http://localhost:5173`.
2. Click **Open 2nd Tab** in the Huddle Room or side panel.
3. Switch the **Active Tab Persona** dropdown in Tab 2 (e.g., Meera Krishnan or Rohan Kulkarni).
4. Post an order or click **Remind / Pay UPI** — both tabs sync instantaneously via Server-Sent Events (`/api/huddles/:id/stream`).

## 5. Known Limitations & Simulated vs. Real

| Capability | Status in App | Notes |
| --- | --- | --- |
| **Swiggy Food & Dineout MCP** | Real Streamable HTTP client + Auto-fallback | Connects to `mcp.swiggy.com/food` and `/dineout` when toggled to **Live MCP** with a valid OAuth 2.1 PKCE token. Falls back gracefully to Swiggy-schema seeded data if unauthenticated, offline, or rate-limited. |
| **Checkout (`place_food_order`, `book_table`)** | Dry-Run Guarded by default | Swiggy MCP does not provide a separate server-side sandbox flag; Dry-Run mode prevents accidental real orders/charges unless explicitly armed in the UI. |
| **Anthropic Order Parsing (`claude-sonnet-4-6`)** | Real API when key present + Hinglish fallback | Streams tokens from `claude-sonnet-4-6` with 2-attempt Zod JSON validation when `ANTHROPIC_API_KEY` is set; uses deterministic Hinglish parser if unset. |
| **UPI Collect Escrow** | Simulated | Displays itemized `PAID`/`PENDING` shares, `Remind` SSE nudges, and zero captain fronting without connecting to live NPCI/PSP rails. |
| **Ops Metrics & Pilot Planner** | Hybrid (Live App State + Illustrative Model) | Huddle counts, member counts, and carts reflect live app state; baseline delivery costs, rider minutes, and failed-delivery percentages are clearly labeled `ILLUSTRATIVE ASSUMPTION` and editable in `/ops`. |
| **Persistence** | Local runtime JSON snapshot | Persists Huddles, students, and assumptions to `server/data/state.runtime.json` locally with a one-click **Reset State** button. |
