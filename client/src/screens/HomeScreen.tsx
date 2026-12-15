import { useState } from 'react';
import { ArrowRight, MapPin, Plus, ShieldAlert, Users, Wallet } from 'lucide-react';
import { useHuddleStore } from '../store/useHuddleStore';
import { NumberBadge, SectionPill, StaggerCard } from '../components/NeoPrimitives';

export function HomeScreen() {
  const {
    campuses,
    students,
    activeHuddles,
    selectedCampusId,
    selectedGateDropId,
    selectedStudentId,
    setCampus,
    setGateDrop,
    setScreen,
    openHuddle,
    joinHuddleByCode,
  } = useHuddleStore();

  const [codeInput, setCodeInput] = useState('');
  const [joinErr, setJoinErr] = useState('');

  const campus = campuses.find((c) => c.id === selectedCampusId) || campuses[0];
  const student = students.find((s) => s.id === selectedStudentId) || students[0];

  const campusHuddles = activeHuddles.filter(
    (h) => h.campusId === campus?.id && h.status !== 'DELIVERED',
  );

  // Weekly budget ring calculations
  const budget = student?.weeklyBudget || 850;
  const spent = student?.weeklySpent || 0;
  const overAmount = Math.max(0, spent - budget);
  const pct = Math.min(100, Math.round((spent / budget) * 100));
  const radius = 26;
  const circ = 2 * Math.PI * radius;
  const dashOffset = circ - (pct / 100) * circ;

  const handleJoinCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setJoinErr('');
    if (!codeInput.trim()) return;
    const ok = await joinHuddleByCode(codeInput);
    if (!ok) setJoinErr('Code not found. Try HUD-307 or start a new one!');
  };

  return (
    <div className="space-y-4 p-4">
      {/* Big Hero Headline + Lime Dominant Card */}
      <StaggerCard index={0}>
        <div className="space-y-2">
          <SectionPill color="bg-[#C8F560]">01 · CAMPUS LAUNCHPAD</SectionPill>
          <h1 className="font-display text-[26px] leading-[1.05]">
            Order as a floor.
            <br />
            Drop at the gate.
          </h1>
        </div>
      </StaggerCard>

      {/* Budget Ring Card (Yellow / Pink alert if over pace) */}
      <StaggerCard index={1}>
        <button
          type="button"
          onClick={() => setScreen('budget')}
          className={`brutal-card flex w-full items-center justify-between gap-3 p-3.5 text-left transition-transform active:translate-y-0.5 ${
            overAmount > 0 ? 'bg-[#FF6FB5]' : 'bg-[#FFD447]'
          }`}
        >
          <div className="flex items-center gap-3">
            <div className="relative flex h-16 w-16 shrink-0 items-center justify-center rounded-full border-2 border-[#121212] bg-white">
              <svg className="h-16 w-16 -rotate-90" viewBox="0 0 64 64" aria-hidden="true">
                <circle
                  cx="32"
                  cy="32"
                  r={radius}
                  fill="none"
                  stroke="#F3ECE0"
                  strokeWidth="6"
                />
                <circle
                  cx="32"
                  cy="32"
                  r={radius}
                  fill="none"
                  stroke={overAmount > 0 ? '#121212' : '#FC8019'}
                  strokeWidth="6"
                  strokeDasharray={circ}
                  strokeDashoffset={dashOffset}
                  strokeLinecap="round"
                />
              </svg>
              <span className="absolute font-display text-xs">{pct}%</span>
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <Wallet className="h-3.5 w-3.5" />
                <span className="text-[11px] font-extrabold uppercase tracking-[0.12em]">
                  {student?.name.split(' ')[0]}’s Weekly Cap
                </span>
              </div>
              <p className="mt-0.5 font-display text-lg leading-tight">
                ₹{spent} / ₹{budget}
              </p>
              <p className="text-xs font-bold text-[#121212]/90">
                {overAmount > 0 ? (
                  <span className="inline-flex items-center gap-1">
                    <ShieldAlert className="h-3.5 w-3.5" /> ₹{overAmount} over pace · Tap for saver
                  </span>
                ) : (
                  `₹${budget - spent} left · ${student?.hostingCredits || 0} free drop credits`
                )}
              </p>
            </div>
          </div>
          <ArrowRight className="h-5 w-5 shrink-0" />
        </button>
      </StaggerCard>

      {/* Campus & Gate Drop Selector (Dominant Lime Card) */}
      <StaggerCard index={2}>
        <div className="brutal-card bg-[#C8F560] p-3.5">
          <div className="flex items-center justify-between">
            <span className="brutal-pill bg-white">CAMPUS &amp; GATE DROP</span>
            <NumberBadge num="1" bg="bg-white" />
          </div>

          <div className="mt-3 grid grid-cols-3 gap-1.5">
            {campuses.map((c) => {
              const active = c.id === campus?.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCampus(c.id)}
                  className={`min-h-[44px] rounded-xl border-2 border-[#121212] px-2 py-1.5 text-center text-xs font-extrabold transition-all ${
                    active
                      ? 'bg-[#121212] text-[#C8F560] shadow-none translate-x-[1px] translate-y-[1px]'
                      : 'bg-white text-[#121212] shadow-[2px_2px_0_#121212]'
                  }`}
                >
                  {c.shortName}
                </button>
              );
            })}
          </div>

          <div className="mt-3 space-y-1.5">
            <label className="block text-[11px] font-extrabold uppercase tracking-[0.12em]">
              Select Campus Gate Drop Rack
            </label>
            {campus?.gateDrops.map((g) => {
              const active = g.id === selectedGateDropId;
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setGateDrop(g.id)}
                  className={`flex min-h-[44px] w-full items-center justify-between rounded-xl border-2 border-[#121212] px-3 py-2 text-left transition-all ${
                    active ? 'bg-white shadow-[3px_3px_0_#121212]' : 'bg-[#F3ECE0]/70 hover:bg-white'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <MapPin
                      className={`h-4 w-4 shrink-0 ${active ? 'text-[#FC8019]' : 'text-[#121212]'}`}
                    />
                    <div>
                      <div className="text-xs font-extrabold">{g.label}</div>
                      <div className="text-[11px] font-bold text-[#121212]/70">{g.landmark}</div>
                    </div>
                  </div>
                  {active && (
                    <span className="rounded-full border border-[#121212] bg-[#C8F560] px-2 py-0.5 text-[9px] font-extrabold uppercase">
                      ACTIVE
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setScreen('create')}
            className="brutal-btn mt-3.5 flex w-full items-center justify-center gap-2 bg-[#121212] px-4 py-3 font-display text-base text-[#C8F560]"
          >
            <Plus className="h-5 w-5" />
            Start a Huddle
          </button>
        </div>
      </StaggerCard>

      {/* Active Huddles Nearby + Join by Code */}
      <StaggerCard index={3}>
        <div className="brutal-card bg-white p-3.5">
          <div className="flex items-center justify-between">
            <span className="brutal-pill bg-[#B9A6FF]">ACTIVE NEARBY ({campusHuddles.length})</span>
            <Users className="h-4 w-4" />
          </div>

          <form onSubmit={handleJoinCode} className="mt-2.5 flex gap-2">
            <input
              type="text"
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value)}
              placeholder="Enter invite code (e.g. HUD-307)"
              aria-label="Huddle invite code"
              className="brutal-input flex-1 text-xs"
            />
            <button
              type="submit"
              className="brutal-btn bg-[#FFD447] px-3.5 text-xs font-extrabold uppercase"
            >
              Join
            </button>
          </form>
          {joinErr && <p className="mt-1.5 text-xs font-bold text-[#FF6FB5]">{joinErr}</p>}

          <div className="mt-3 space-y-2">
            {campusHuddles.length === 0 ? (
              <p className="rounded-xl border-2 border-dashed border-[#121212]/40 bg-[#F3ECE0] p-3 text-xs font-bold text-[#121212]/70">
                No active Huddles at {campus?.shortName} yet — be the captain &amp; start the first floor run!
              </p>
            ) : (
              campusHuddles.map((h) => (
                <div
                  key={h.id}
                  className="flex items-center justify-between gap-2 rounded-xl border-2 border-[#121212] bg-[#F3ECE0] p-2.5"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="rounded bg-[#121212] px-1.5 py-0.5 text-[10px] font-extrabold text-[#C8F560]">
                        {h.code}
                      </span>
                      <span className="truncate text-xs font-extrabold">{h.title}</span>
                    </div>
                    <p className="mt-0.5 text-[11px] font-bold text-[#121212]/75">
                      {h.occasion} · {h.memberIds.length} friends · ₹{h.budgetPerPerson} cap ·{' '}
                      {h.status}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openHuddle(h.id)}
                    className="brutal-btn shrink-0 bg-[#C8F560] px-3 py-1.5 text-xs font-extrabold"
                  >
                    {h.memberIds.includes(selectedStudentId) ? 'Open' : 'Join'}
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </StaggerCard>
    </div>
  );
}
