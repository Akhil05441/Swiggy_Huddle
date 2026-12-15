import { ArrowLeft, History, ShieldAlert, Sparkles, TrendingDown } from 'lucide-react';
import { useHuddleStore } from '../store/useHuddleStore';
import { SectionPill, StaggerCard } from '../components/NeoPrimitives';

export function BudgetGuardrailsScreen() {
  const {
    students,
    selectedStudentId,
    pastHuddles,
    setScreen,
    launchBudgetSaverHuddle,
    busyAction,
  } = useHuddleStore();

  const student = students.find((s) => s.id === selectedStudentId) || students[0];
  const budget = student?.weeklyBudget || 850;
  const spent = student?.weeklySpent || 0;
  const delta = spent - budget;
  const ratioPct = Math.min(130, Math.round((spent / budget) * 100));

  return (
    <div className="space-y-4 p-4">
      <StaggerCard index={0}>
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => setScreen('home')}
            className="brutal-btn flex items-center gap-1.5 bg-white px-3 py-1.5 text-xs font-extrabold"
          >
            <ArrowLeft className="h-4 w-4" /> Home
          </button>
          <SectionPill color="bg-[#FFD447]">08 · BUDGET GUARDRAILS</SectionPill>
        </div>

        <h1 className="mt-2.5 font-display text-2xl leading-tight">
          Stay on hostel pace.
        </h1>
        <p className="text-xs font-bold text-[#121212]/75">
          {student?.name} · Weekly Cap ₹{budget} · Hosting Credits: {student?.hostingCredits || 0}
        </p>
      </StaggerCard>

      {/* Pace Bar + Smart Over-Pace Trigger */}
      <StaggerCard index={1}>
        <div className={`brutal-card space-y-3 p-4 ${delta > 0 ? 'bg-[#FF6FB5]' : 'bg-[#C8F560]'}`}>
          <div className="flex items-center justify-between">
            <span className="brutal-pill bg-white">WEEKLY PACE TRACKER</span>
            <span className="font-display text-base">
              ₹{spent} / ₹{budget}
            </span>
          </div>

          <div className="relative h-5 w-full overflow-hidden rounded-full border-2 border-[#121212] bg-white">
            <div
              className="h-full bg-[#121212] transition-all duration-300"
              style={{ width: `${Math.min(100, ratioPct)}%` }}
            />
            {/* Target pace tick at 75% */}
            <div
              className="absolute bottom-0 top-0 w-1 bg-[#FC8019]"
              style={{ left: '75%' }}
              title="Day-5 expected pace"
            />
          </div>

          {delta > 0 ? (
            <div className="rounded-xl border-2 border-[#121212] bg-[#FFD447] p-3">
              <div className="flex items-start gap-2">
                <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" />
                <div>
                  <p className="font-display text-sm">
                    You’re ₹{delta} over pace. Want a cheaper Huddle tonight?
                  </p>
                  <p className="mt-0.5 text-xs font-bold text-[#121212]/80">
                    Launch a ₹110-capped Huddle pre-matched with Pocket Rolls &amp; Mess Bowls +
                    BUDGET30 coupon.
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={busyAction === 'create'}
                onClick={launchBudgetSaverHuddle}
                className="brutal-btn mt-3 flex w-full items-center justify-center gap-1.5 bg-[#121212] py-2.5 text-xs font-extrabold text-[#C8F560]"
              >
                <Sparkles className="h-4 w-4" />
                Start ₹110 Budget-Friendly Huddle
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-between rounded-xl border-2 border-[#121212] bg-white p-3 text-xs font-extrabold">
              <span className="flex items-center gap-1.5">
                <TrendingDown className="h-4 w-4 text-[#FC8019]" />
                You’re ₹{Math.abs(delta)} under weekly cap!
              </span>
              <button
                type="button"
                onClick={launchBudgetSaverHuddle}
                className="underline"
              >
                Try ₹110 Saver
              </button>
            </div>
          )}
        </div>
      </StaggerCard>

      {/* Past Huddles History */}
      <StaggerCard index={2}>
        <div className="brutal-card bg-white p-3.5">
          <div className="flex items-center justify-between">
            <span className="brutal-pill bg-[#B9A6FF]">
              <History className="h-3 w-3" /> PAST HUDDLES ({pastHuddles.length})
            </span>
          </div>

          <div className="mt-3 space-y-2">
            {pastHuddles.map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between rounded-xl border-2 border-[#121212] bg-[#F3ECE0] p-2.5 text-xs"
              >
                <div>
                  <div className="flex items-center gap-1.5 font-extrabold">
                    <span className="rounded bg-[#121212] px-1.5 py-0.5 text-[10px] text-[#C8F560]">
                      {p.code}
                    </span>
                    <span>{p.restaurantName}</span>
                  </div>
                  <p className="mt-0.5 text-[11px] font-bold text-[#121212]/70">
                    {p.dateLabel} · {p.memberCount} friends · Runner: {p.runnerName}
                  </p>
                </div>

                <div className="text-right">
                  <div className="font-display text-sm">₹{p.totalAmount}</div>
                  <div className="text-[10px] font-extrabold text-[#FC8019]">
                    Saved ₹{p.savingsTotal}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </StaggerCard>
    </div>
  );
}
