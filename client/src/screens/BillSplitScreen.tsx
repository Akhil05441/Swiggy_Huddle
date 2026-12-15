import { useState } from 'react';
import {
  ArrowLeft,
  Bell,
  Check,
  Lock,
  ShieldCheck,
  Sparkles,
  Tag,
  TrendingDown,
} from 'lucide-react';
import { useHuddleStore } from '../store/useHuddleStore';
import { SectionPill, StaggerCard } from '../components/NeoPrimitives';

export function BillSplitScreen() {
  const {
    activeHuddle,
    mcpStatus,
    setScreen,
    payUpi,
    remindUpi,
    placeOrder,
    busyAction,
  } = useHuddleStore();

  const [allowLiveCheckout, setAllowLiveCheckout] = useState(false);

  if (!activeHuddle || !activeHuddle.cart || !activeHuddle.split) {
    return (
      <div className="p-4">
        <div className="brutal-card bg-white p-5 text-center">
          <p className="font-display text-base">Build a cart first to split the bill.</p>
          <button
            type="button"
            onClick={() => setScreen('cart')}
            className="brutal-btn mt-3 bg-[#C8F560] px-4 py-2 text-xs font-extrabold"
          >
            Back to Restaurants
          </button>
        </div>
      </div>
    );
  }

  const { cart, split } = activeHuddle;
  const paidCount = split.rows.filter((r) => r.upiStatus === 'PAID').length;

  return (
    <div className="space-y-4 p-4">
      <StaggerCard index={0}>
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => setScreen('cart')}
            className="brutal-btn flex items-center gap-1.5 bg-white px-3 py-1.5 text-xs font-extrabold"
          >
            <ArrowLeft className="h-4 w-4" /> Picks
          </button>
          <SectionPill color="bg-[#FFD447]">05 · SPLIT &amp; UPI</SectionPill>
        </div>

        <h1 className="mt-2.5 font-display text-2xl leading-tight">
          Split before checkout.
        </h1>
        <p className="text-xs font-bold text-[#121212]/75">
          {cart.restaurantName} · {cart.items.length} items verified via{' '}
          <code>get_food_cart</code>
        </p>
      </StaggerCard>

      {/* Solo vs Huddle Comparison Card (Lime) */}
      <StaggerCard index={1}>
        <div className="brutal-card bg-[#C8F560] p-3.5">
          <div className="flex items-center justify-between">
            <span className="brutal-pill bg-white">
              <TrendingDown className="h-3 w-3" /> SOLO VS HUDDLE
            </span>
            <span className="rounded-lg border-2 border-[#121212] bg-[#121212] px-2 py-0.5 text-[10px] font-extrabold text-[#C8F560]">
              CAPTAIN FRONTS ₹0
            </span>
          </div>

          <div className="mt-2.5 flex items-baseline justify-between">
            <div>
              <p className="font-display text-2xl">
                Saved ₹{split.avgSavingsPerPerson} each
              </p>
              <p className="text-xs font-bold">
                Group total ₹{split.totalCart} vs ₹{split.totalSoloEquivalent} solo (₹
                {split.totalGroupSavings} saved!)
              </p>
            </div>
          </div>

          <div className="mt-2.5 flex flex-wrap gap-1.5 text-[11px] font-extrabold">
            <span className="rounded-lg border border-[#121212] bg-white px-2 py-0.5">
              Items ₹{cart.itemTotal}
            </span>
            <span className="rounded-lg border border-[#121212] bg-white px-2 py-0.5">
              Del+Plat+Pack ₹{cart.deliveryFee + cart.platformFee + cart.packagingFee}
            </span>
            <span className="rounded-lg border border-[#121212] bg-white px-2 py-0.5">
              GST ₹{cart.taxes}
            </span>
            {cart.couponCode && (
              <span className="inline-flex items-center gap-1 rounded-lg border border-[#121212] bg-[#FFD447] px-2 py-0.5">
                <Tag className="h-3 w-3" /> {cart.couponCode}: -₹{cart.discount}
              </span>
            )}
          </div>
        </div>
      </StaggerCard>

      {/* Per-Friend UPI Collect Cards */}
      <StaggerCard index={2}>
        <div className="brutal-card space-y-2.5 bg-[#FFD447] p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-extrabold uppercase tracking-[0.14em]">
              UPI Escrow Collect ({paidCount}/{split.rows.length} Paid)
            </span>
            {!split.allPaid && (
              <button
                type="button"
                onClick={() => payUpi(undefined, true)}
                className="rounded-xl border-2 border-[#121212] bg-white px-2.5 py-1 text-[10px] font-extrabold uppercase shadow-[2px_2px_0_#121212]"
              >
                Mark All Paid
              </button>
            )}
          </div>

          {split.rows.map((row) => {
            const isPaid = row.upiStatus === 'PAID';
            return (
              <div
                key={row.studentId}
                className="rounded-2xl border-2 border-[#121212] bg-white p-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className="inline-flex h-8 w-8 items-center justify-center rounded-full border-2 border-[#121212] text-xs font-extrabold"
                      style={{ backgroundColor: row.avatarColor }}
                    >
                      {row.initials}
                    </span>
                    <div>
                      <div className="text-xs font-extrabold">{row.name}</div>
                      <div className="text-[10px] font-bold text-[#121212]/70">{row.upiId}</div>
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="font-display text-base">₹{row.finalAmount}</div>
                    <div className="text-[10px] font-extrabold text-[#121212]/70">
                      Saved ₹{row.savings}
                    </div>
                  </div>
                </div>

                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-[#121212]/20 pt-2 text-[11px]">
                  <div className="font-bold text-[#121212]/80">
                    {row.items.map((i) => `${i.quantity}x ${i.name}`).join(', ')} · Fees ₹
                    {row.sharedFeesShare + row.taxesShare}
                    {row.discountShare > 0 ? ` − ₹${row.discountShare}` : ''}
                  </div>

                  <div className="flex items-center gap-1.5">
                    {isPaid ? (
                      <span className="inline-flex items-center gap-1 rounded-full border-2 border-[#121212] bg-[#C8F560] px-2.5 py-1 text-[10px] font-extrabold">
                        <Check className="h-3 w-3" /> PAID
                      </span>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => remindUpi(row.studentId)}
                          className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border-2 border-[#121212] bg-[#FF6FB5] px-2.5 py-1 text-[10px] font-extrabold"
                        >
                          <Bell className="h-3 w-3" /> Remind
                        </button>
                        <button
                          type="button"
                          onClick={() => payUpi(row.studentId, false)}
                          className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border-2 border-[#121212] bg-[#C8F560] px-2.5 py-1 text-[10px] font-extrabold"
                        >
                          Pay UPI
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </StaggerCard>

      {/* Dry-run / Sandbox Guardrail Notice */}
      <StaggerCard index={3}>
        <div className="brutal-card bg-white p-3 text-xs">
          <div className="flex items-start gap-2">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#FC8019]" />
            <div>
              <div className="font-extrabold">
                MCP Checkout Mode:{' '}
                {mcpStatus.mode === 'live' && allowLiveCheckout
                  ? 'LIVE REAL ORDER ARMED'
                  : 'DRY-RUN SANDBOX GUARD'}
              </div>
              <p className="mt-0.5 font-bold text-[#121212]/75">
                Swiggy MCP has no server-side sandbox flag on <code>place_food_order</code>, so
                Dry-Run protects real Swiggy accounts unless explicitly armed below.
              </p>
              {mcpStatus.mode === 'live' && (
                <label className="mt-2 inline-flex cursor-pointer items-center gap-2 font-extrabold">
                  <input
                    type="checkbox"
                    checked={allowLiveCheckout}
                    onChange={(e) => setAllowLiveCheckout(e.target.checked)}
                    className="h-4 w-4 accent-[#FC8019]"
                  />
                  Arm Live Checkout (executes real Swiggy order)
                </label>
              )}
            </div>
          </div>
        </div>
      </StaggerCard>

      {/* Place Order Button */}
      <button
        type="button"
        disabled={busyAction === 'checkout'}
        onClick={() => placeOrder(allowLiveCheckout)}
        className="brutal-btn flex w-full items-center justify-center gap-2 bg-[#121212] px-4 py-3.5 font-display text-base text-[#C8F560]"
      >
        {split.allPaid ? <Sparkles className="h-5 w-5" /> : <Lock className="h-5 w-5" />}
        {busyAction === 'checkout'
          ? 'Placing Huddle Order via MCP...'
          : `Place Order · ₹${split.totalCart} (${split.allPaid ? 'Escrow Ready' : 'Demo Override'})`}
      </button>
    </div>
  );
}
