import { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  RefreshCw,
  Star,
  Store,
} from 'lucide-react';
import { useHuddleStore } from '../store/useHuddleStore';
import { NumberBadge, SectionPill, StaggerCard } from '../components/NeoPrimitives';

export function AgentCartScreen() {
  const { activeHuddle, setScreen, selectRestaurant, matchRestaurants, busyAction } =
    useHuddleStore();
  const [acceptedSwaps, setAcceptedSwaps] = useState<Record<string, string>>({});

  if (!activeHuddle) {
    return (
      <div className="p-4">
        <button
          type="button"
          onClick={() => setScreen('home')}
          className="brutal-btn bg-[#C8F560] px-4 py-2 text-xs font-extrabold"
        >
          Back Home
        </button>
      </div>
    );
  }

  const candidates = activeHuddle.candidateRestaurants;

  const acceptSwap = (orderId: string, swapMenuItemId: string) => {
    setAcceptedSwaps((prev) => ({ ...prev, [orderId]: swapMenuItemId }));
  };

  return (
    <div className="space-y-4 p-4">
      <StaggerCard index={0}>
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => setScreen('room')}
            className="brutal-btn flex items-center gap-1.5 bg-white px-3 py-1.5 text-xs font-extrabold"
          >
            <ArrowLeft className="h-4 w-4" /> Room
          </button>
          <SectionPill color="bg-[#4D6BFF] text-white">04 · MCP MATCHER</SectionPill>
        </div>

        <h1 className="mt-2.5 font-display text-2xl leading-tight">
          Top 3 Swiggy Picks
        </h1>
        <p className="text-xs font-bold text-[#121212]/75">
          Matched via <code>search_restaurants</code> &amp; cached{' '}
          <code>get_restaurant_menu</code> for {activeHuddle.orders.length} group items.
        </p>
      </StaggerCard>

      {candidates.length === 0 ? (
        <div className="brutal-card bg-white p-5 text-center">
          <p className="text-sm font-extrabold">No restaurant matches loaded yet.</p>
          <button
            type="button"
            onClick={() => matchRestaurants(false)}
            className="brutal-btn mt-3 bg-[#C8F560] px-4 py-2 text-xs font-extrabold"
          >
            Run Swiggy MCP Search
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {candidates.map((cand, idx) => {
            const cardBg =
              idx === 0 ? 'bg-[#C8F560]' : idx === 1 ? 'bg-[#FFD447]' : 'bg-white';
            const missingItems = cand.matchedItems.filter((m) => !m.inStock);

            return (
              <StaggerCard key={cand.restaurantId} index={idx + 1}>
                <div className={`brutal-card p-3.5 ${cardBg}`}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5">
                      <NumberBadge num={idx + 1} bg="bg-white" />
                      <div>
                        <div className="flex items-center gap-1.5">
                          <Store className="h-4 w-4 shrink-0" />
                          <h2 className="font-display text-base leading-tight">{cand.name}</h2>
                        </div>
                        <p className="mt-0.5 text-[11px] font-bold text-[#121212]/75">
                          {cand.cuisines.slice(0, 3).join(' · ')}
                        </p>
                      </div>
                    </div>

                    <div className="shrink-0 rounded-xl border-2 border-[#121212] bg-white px-2 py-1 text-right">
                      <div className="flex items-center gap-1 text-xs font-extrabold">
                        <Star className="h-3.5 w-3.5 fill-[#FC8019] text-[#121212]" />
                        {cand.rating}
                      </div>
                      <div className="flex items-center gap-1 text-[10px] font-bold">
                        <Clock className="h-3 w-3" /> {cand.etaMins}m
                      </div>
                    </div>
                  </div>

                  {/* Reason Pills */}
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {cand.reasons.map((r) => (
                      <span
                        key={r}
                        className="rounded-full border-2 border-[#121212] bg-white px-2 py-0.5 text-[10px] font-extrabold"
                      >
                        {r}
                      </span>
                    ))}
                  </div>

                  <p className="mt-2 rounded-xl border-2 border-[#121212] bg-white/90 px-2.5 py-2 text-xs font-bold">
                    {cand.aiSummary}
                  </p>

                  {/* Unavailable item swap UX */}
                  {missingItems.length > 0 && (
                    <div className="mt-2 space-y-1.5">
                      {missingItems.map((m) => {
                        const swapped = acceptedSwaps[m.orderId];
                        return (
                          <div
                            key={m.orderId}
                            className="rounded-xl border-2 border-[#121212] bg-[#FF6FB5] p-2.5 text-xs"
                          >
                            <div className="flex items-center gap-1.5 font-extrabold">
                              <AlertCircle className="h-4 w-4 shrink-0" />
                              <span>
                                {m.person}: “{m.menuItem?.name || m.requestedItem}” is Out of Stock
                              </span>
                            </div>
                            {m.swapOption && (
                              <div className="mt-1.5 flex items-center justify-between gap-2 rounded-lg border border-[#121212] bg-white px-2 py-1.5">
                                <span className="font-bold">
                                  Swap &rarr; <strong>{m.swapOption.name}</strong> (₹
                                  {m.swapOption.price})
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    acceptSwap(m.orderId, m.swapOption!.menu_item_id)
                                  }
                                  className={`rounded-lg border-2 border-[#121212] px-2 py-0.5 text-[10px] font-extrabold ${
                                    swapped ? 'bg-[#C8F560]' : 'bg-[#FFD447]'
                                  }`}
                                >
                                  {swapped ? 'Swapped ✓' : 'Use Swap'}
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <div className="mt-3 flex items-center justify-between gap-2">
                    <div className="text-xs font-extrabold">
                      Est. ₹{cand.perPersonEstimatedAvg}/friend
                      <span className="ml-1 text-[10px] font-bold text-[#121212]/70">
                        (₹{cand.deliveryFee} delivery split)
                      </span>
                    </div>

                    <button
                      type="button"
                      disabled={busyAction === 'cart'}
                      onClick={() => selectRestaurant(cand.restaurantId, acceptedSwaps)}
                      className="brutal-btn flex items-center gap-1.5 bg-[#121212] px-3.5 py-2 text-xs font-extrabold text-[#C8F560]"
                    >
                      {busyAction === 'cart' ? (
                        <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      )}
                      Build MCP Cart
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </StaggerCard>
            );
          })}
        </div>
      )}
    </div>
  );
}
