# Swiggy Huddle — 2.5-Minute Competition Demo Script

**Total Runtime:** ~2 minutes 30 seconds  
**Setup before recording:** Run `npm run dev`, open `http://localhost:5173` on the left (100% zoom), keep **MCP Activity** panel visible on the right side strip, and ensure demo state is freshly reset (`Reset` button on the **90s Auto-Demo** card).

---

### 0:00 – 0:20 | The Hook & Onboarding (`01 / ONBOARDING`)
- **Click:** Ensure **IIT Bombay** and **Gate 2 — Y-Point / Market Gate** are selected. Point briefly to the top **Weekly Cap** ring (`₹1150 / ₹850 · ₹300 over pace`).
- **Say:**  
  > *"Right now on Indian campuses, 5 hostel friends order from the same place at 11 PM as 5 separate Swiggy orders — 5 riders idling at the main gate, ₹180+ wasted in duplicate delivery fees, and one guy fronting ₹800 on UPI. Swiggy Huddle turns the hostel floor into the unit of ordering, and the campus gate into the unit of delivery."*

### 0:20 – 0:40 | Start a Huddle (`02 / CREATE HUDDLE`)
- **Click:** Tap **Start a Huddle**. Pick **Exam Night**, slide budget cap to **₹155**, leave cuisines (`Rolls & Wraps`, `North Indian`, `Biryani`), and click **Generate Invite & Open Room**.
- **Click:** Show the generated code (`HUD-XXX`) and scannable QR code, then click **Enter Huddle Room**.
- **Say:**  
  > *"Aarav sets the floor rules in 10 seconds — Exam Night, ₹155 per person, dropping at Gate 2. It generates a shareable code and QR for the hostel WhatsApp group."*

### 0:40 – 1:10 | Natural-Language Hinglish Parsing & Multi-Tab Sync (`03 / HUDDLE ROOM`)
- **Click:** Type `butter chicken roll, less spicy` and send. Then click **Add Demo Friends** (or switch to a 2nd browser tab via **2nd Tab** to show real-time SSE sync!) — watch Meera (`ek paneer tikka roll, kam teekha, under 150`), Rohan (`chicken dum biryani bowl with extra raita`), and Zoya (`same as last time`) appear and parse live. Tap the **Edit** icon on any chip briefly to show inline editability.
- **Say:**  
  > *"Friends don’t browse 10 menus — they drop messy Hinglish in a live SSE-synced room. Our agent parses 'kam teekha', 'under 150', and 'same as last time' into strict JSON with confidence badges and budget warnings."*

### 1:10 – 1:35 | Swiggy MCP Matching, Unavailable Swap & Cart (`04 / MCP CART`)
- **Click:** Tap **Find Top 3 Restaurants**. Expand **MCP Activity** on the right to highlight `get_addresses`, `search_restaurants`, and cached `get_restaurant_menu`. Point out Rank #2 (*Wok & Wrap*) showing an **Out of Stock** swap chip, then click **Build MCP Cart** on Rank #1 (*Roll Mafia & Bowl Co.*).
- **Say:**  
  > *"The agent queries Swiggy Food MCP — checking live serviceability at Gate 2 and menu availability — ranks the top 3 restaurants with human explanations, handles unavailable item swaps, calls `update_food_cart`, and auto-applies `HUDDLE50`."*

### 1:35 – 1:55 | Zero-Fronting Split & Gate Drop Tracker (`05 / BILL SPLIT` → `06 / GATE DROP LIVE`)
- **Click:** Point to **Saved ₹49 each** and **CAPTAIN FRONTS ₹0**. Click **Remind** on one pending friend, then **Mark All Paid**, then **Place Order** (highlighting the Dry-Run MCP guardrail).
- **Observe:** Confetti bursts on the dark Gate Drop screen! Show the 4-digit **Pickup Code**, **Batching Banner** (`HUD-914` sharing Rider Vikram's EV), and **Rotating Runner** (`Meera` — lowest run count). Click **Advance MCP Stage** once to move the rider pin on the campus map.
- **Say:**  
  > *"Everyone pays their exact UPI share upfront — the captain fronts zero rupees. At checkout, the dark Gate Drop screen reveals a 4-digit pickup code, assigns the floor’s rotating Runner, and batches multiple Huddles onto one EV rider run."*

### 1:55 – 2:15 | Post-Order Dineout Upsell & Budget Guardrails (`07` & `08`)
- **Click:** Tap **Post-Order & Dineout**, click **Submit Rating, Save Group Prefs & Claim ₹35 Credit**, then click **Book Table for 4** under the **Swiggy Dineout MCP** card. Briefly tap **Home → Weekly Cap** to show the ₹110 Budget Saver Huddle trigger.
- **Say:**  
  > *"Post-delivery, every friend's order auto-saves for 'same as last time', the captain earns a free drop credit, and Swiggy Dineout MCP pitches a Saturday group dinner table with 25% off."*

### 2:15 – 2:30 | Ops Command Center (`/ops`)
- **Click:** Click **Open `/ops`** in the side panel. Point to the **5 Solo Orders vs 1 Huddle** Recharts comparison, tweak **Solo Del Cost** or **Campuses** slider in the Pilot Planner, and wrap.
- **Say:**  
  > *"For Swiggy Ops, 5 solo orders cost ~₹220 in delivery burn and 95 rider minutes; 1 batched Gate Drop takes 26 minutes, lifts contribution margin, and cuts failed campus deliveries from 8.4% to 1.1%. Thank you!"*
