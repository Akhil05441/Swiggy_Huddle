import { useEffect, useState } from 'react';
import {
  Award,
  BookmarkCheck,
  CalendarCheck,
  Home,
  Star,
  UtensilsCrossed,
} from 'lucide-react';
import { api } from '../lib/api';
import { useHuddleStore } from '../store/useHuddleStore';
import { SectionPill, StaggerCard } from '../components/NeoPrimitives';

const TAGS = ['Hot & Fresh', 'Easy Gate Drop', 'Fair Split', 'Fast Runner'];

export function PostOrderScreen() {
  const {
    activeHuddle,
    dineoutVenues,
    loadDineoutVenues,
    submitReview,
    bookDineout,
    setScreen,
    busyAction,
  } = useHuddleStore();

  const [rating, setRating] = useState(5);
  const [selectedTags, setSelectedTags] = useState<string[]>(['Hot & Fresh', 'Easy Gate Drop']);
  const [selectedVenueId, setSelectedVenueId] = useState<string>('do_powai_social');
  const [selectedSlotId, setSelectedSlotId] = useState<string>('slot_sat_1930');

  useEffect(() => {
    if (dineoutVenues.length === 0) {
      void loadDineoutVenues();
    }
  }, [dineoutVenues.length, loadDineoutVenues]);

  const activeVenue =
    dineoutVenues.find((v) => v.restaurantId === selectedVenueId) || dineoutVenues[0];
  const activeSlot =
    activeVenue?.slots.find((s) => s.slotId === selectedSlotId) || activeVenue?.slots[0];
  const activeDeal =
    activeVenue?.availableDeals.find((d) => d.dealId === activeSlot?.dealId) ||
    activeVenue?.availableDeals[0];

  const toggleTag = (t: string) => {
    setSelectedTags((prev) =>
      prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t],
    );
  };

  if (!activeHuddle) {
    return (
      <div className="p-4">
        <button
          type="button"
          onClick={() => setScreen('home')}
          className="brutal-btn bg-[#C8F560] px-4 py-2 text-xs font-extrabold"
        >
          Go Home
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4 p-4">
      <StaggerCard index={0}>
        <div className="flex items-center justify-between">
          <SectionPill color="bg-[#FF6FB5]">07 · POST-ORDER &amp; DINEOUT</SectionPill>
          <button
            type="button"
            onClick={() => setScreen('home')}
            className="brutal-btn flex items-center gap-1 bg-white px-3 py-1.5 text-xs font-extrabold"
          >
            <Home className="h-3.5 w-3.5" /> Home
          </button>
        </div>
        <h1 className="mt-2.5 font-display text-2xl leading-tight">
          Huddle wrapped. Prefs saved!
        </h1>
      </StaggerCard>

      {/* Rating & Auto-Save Preferences + Hosting Credit (Pink Dominant) */}
      <StaggerCard index={1}>
        <div className="brutal-card space-y-3 bg-[#FF6FB5] p-4">
          <div className="flex items-center justify-between">
            <span className="brutal-pill bg-white">RATE GATE DROP</span>
            <div className="flex gap-1">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setRating(n)}
                  aria-label={`Rate ${n} stars`}
                  className="rounded-lg border-2 border-[#121212] bg-white p-1.5"
                >
                  <Star
                    className={`h-4 w-4 ${
                      n <= rating ? 'fill-[#FFD447] text-[#121212]' : 'text-[#121212]/30'
                    }`}
                  />
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {TAGS.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => toggleTag(t)}
                className={`rounded-full border-2 border-[#121212] px-2.5 py-1 text-[11px] font-extrabold ${
                  selectedTags.includes(t) ? 'bg-[#C8F560]' : 'bg-white'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          {activeHuddle.review ? (
            <div className="space-y-2 rounded-xl border-2 border-[#121212] bg-[#C8F560] p-3 text-xs font-extrabold">
              <div className="flex items-center gap-1.5">
                <Award className="h-4 w-4" />
                Unlocked +₹{activeHuddle.review.creditAwarded} Free Delivery Captain Credit!
              </div>
              <div className="flex items-center gap-1.5">
                <BookmarkCheck className="h-4 w-4" />
                Saved “Same as last time” order for {activeHuddle.review.savedPrefsCount} friends.
              </div>
            </div>
          ) : (
            <button
              type="button"
              disabled={busyAction === 'review'}
              onClick={() => submitReview(rating, selectedTags)}
              className="brutal-btn w-full bg-[#121212] py-2.5 text-xs font-extrabold text-[#C8F560]"
            >
              {busyAction === 'review'
                ? 'Saving...'
                : 'Submit Rating, Save Group Prefs & Claim ₹35 Credit'}
            </button>
          )}
        </div>
      </StaggerCard>

      {/* Swiggy Dineout MCP Weekend Group Dinner Upsell (Purple Card) */}
      <StaggerCard index={2}>
        <div className="brutal-card space-y-3 bg-[#B9A6FF] p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="brutal-pill bg-[#FFD447]">
              <UtensilsCrossed className="h-3 w-3" /> SWIGGY DINEOUT MCP
            </span>
            <span className="text-[10px] font-extrabold uppercase">WEEKEND GROUP DINNER</span>
          </div>

          <div>
            <h2 className="font-display text-lg leading-tight">
              Take the same squad out Saturday?
            </h2>
            <p className="text-xs font-bold text-[#121212]/80">
              Live deals via <code>search_restaurants_dineout</code> &amp;{' '}
              <code>get_available_slots</code>
            </p>
          </div>

          {activeHuddle.dineoutBooking ? (
            <div className="rounded-xl border-2 border-[#121212] bg-[#C8F560] p-3 text-xs">
              <div className="flex items-center gap-1.5 font-display text-sm">
                <CalendarCheck className="h-4 w-4" /> Table Booked! ({activeHuddle.dineoutBooking.orderId})
              </div>
              <p className="mt-1 font-bold">
                {activeHuddle.dineoutBooking.restaurantName} ·{' '}
                {activeHuddle.dineoutBooking.guestCount} guests ·{' '}
                {activeHuddle.dineoutBooking.slotTime}
              </p>
              <p className="mt-0.5 text-[11px] font-extrabold text-[#121212]/80">
                Offer: {activeHuddle.dineoutBooking.offerTitle}
              </p>
            </div>
          ) : (
            <>
              <div className="space-y-2">
                {dineoutVenues.map((v) => {
                  const selected = v.restaurantId === activeVenue?.restaurantId;
                  return (
                    <button
                      key={v.restaurantId}
                      type="button"
                      onClick={() => {
                        setSelectedVenueId(v.restaurantId);
                        if (v.slots[0]) setSelectedSlotId(v.slots[0].slotId);
                        void api.getDineoutSlots(v.restaurantId, '2026-12-19', activeHuddle.campusId);
                      }}
                      className={`w-full rounded-xl border-2 border-[#121212] p-2.5 text-left ${
                        selected ? 'bg-white shadow-[3px_3px_0_#121212]' : 'bg-[#F3ECE0]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-xs">{v.name}</span>
                        <span className="rounded bg-[#FFD447] px-1.5 py-0.5 text-[9px] font-extrabold border border-[#121212]">
                          {v.offerBadge}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] font-bold text-[#121212]/70">
                        {v.locality} · ₹{v.costForTwo} for two · ★ {v.rating}
                      </p>
                    </button>
                  );
                })}
              </div>

              {activeVenue && (
                <div className="flex flex-wrap gap-1.5">
                  {activeVenue.slots.map((s) => (
                    <button
                      key={s.slotId}
                      type="button"
                      onClick={() => setSelectedSlotId(s.slotId)}
                      className={`rounded-full border-2 border-[#121212] px-2.5 py-1 text-[11px] font-extrabold ${
                        s.slotId === activeSlot?.slotId ? 'bg-[#C8F560]' : 'bg-white'
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              )}

              {activeVenue && activeSlot && activeDeal && (
                <button
                  type="button"
                  disabled={busyAction === 'dineout'}
                  onClick={() =>
                    bookDineout({
                      restaurantId: activeVenue.restaurantId,
                      restaurantName: activeVenue.name,
                      slotId: activeSlot.slotId,
                      slotTime: activeSlot.slotTime,
                      dealId: activeDeal.dealId,
                      offerTitle: activeDeal.title,
                      guestCount: Math.max(4, activeHuddle.memberIds.length),
                    })
                  }
                  className="brutal-btn w-full bg-[#121212] py-3 text-xs font-extrabold text-[#C8F560]"
                >
                  {busyAction === 'dineout'
                    ? 'Booking via Dineout MCP...'
                    : `Book Table for ${Math.max(4, activeHuddle.memberIds.length)} (${activeSlot.label})`}
                </button>
              )}
            </>
          )}
        </div>
      </StaggerCard>
    </div>
  );
}
