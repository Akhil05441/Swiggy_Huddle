import { useEffect, useRef } from 'react';
import confetti from 'canvas-confetti';
import {
  ArrowRight,
  Bike,
  CheckCircle2,
  FastForward,
  Layers,
  MapPin,
  RefreshCw,
  UserCheck,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import type { TrackingStage } from '@shared/types';
import { useHuddleStore } from '../store/useHuddleStore';
import { SectionPill } from '../components/NeoPrimitives';

const STAGES: Array<{ id: TrackingStage; label: string }> = [
  { id: 'PLACED', label: 'Placed' },
  { id: 'PREPARING', label: 'Cooking' },
  { id: 'RIDER_ASSIGNED', label: 'Rider' },
  { id: 'OUT_FOR_DELIVERY', label: 'En Route' },
  { id: 'AT_GATE_DROP', label: 'At Gate' },
  { id: 'PICKED_UP', label: 'Collected' },
];

export function GateDropTrackerScreen() {
  const {
    activeHuddle,
    campuses,
    students,
    setScreen,
    advanceTracking,
    reassignRunner,
    busyAction,
  } = useHuddleStore();

  const firedConfettiFor = useRef<string | null>(null);

  useEffect(() => {
    const code = activeHuddle?.tracking?.pickupCode;
    if (code && firedConfettiFor.current !== code) {
      firedConfettiFor.current = code;
      try {
        confetti({
          particleCount: 55,
          spread: 65,
          origin: { y: 0.45 },
          colors: ['#C8F560', '#FFD447', '#FF6FB5', '#FC8019', '#B9A6FF'],
        });
      } catch {
        // ignore in headless envs without canvas
      }
    }
  }, [activeHuddle?.tracking?.pickupCode]);

  if (!activeHuddle || !activeHuddle.tracking) {
    return (
      <div className="bg-[#121212] p-4 text-white">
        <div className="brutal-card-dark bg-[#1E1E1E] p-5 text-center">
          <p className="font-display text-lg text-[#C8F560]">No active delivery yet</p>
          <button
            type="button"
            onClick={() => setScreen('split')}
            className="brutal-btn-lime-on-dark mt-3 bg-[#C8F560] px-4 py-2 text-xs font-extrabold text-[#121212]"
          >
            Back to Split
          </button>
        </div>
      </div>
    );
  }

  const { tracking } = activeHuddle;
  const campus = campuses.find((c) => c.id === activeHuddle.campusId);
  const gateDrop = campus?.gateDrops.find((g) => g.id === activeHuddle.gateDropId);
  const currentIdx = STAGES.findIndex((s) => s.id === tracking.stage);

  const memberStudents = activeHuddle.memberIds
    .map((id) => students.find((s) => s.id === id))
    .filter((s): s is NonNullable<typeof s> => Boolean(s));

  const nextRunnerCandidate =
    memberStudents.find((m) => m.id !== tracking.runnerId) || memberStudents[0];

  return (
    <div className="bg-dark-dots space-y-3.5 p-4 text-white">
      {/* Header Pill + Stage Headline */}
      <div>
        <div className="flex items-center justify-between gap-2">
          <SectionPill color="bg-[#C8F560]" dark>
            06 · GATE DROP LIVE
          </SectionPill>
          <span className="rounded-full border border-[#C8F560] bg-[#1E1E1E] px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-[#C8F560]">
            {tracking.isDryRun ? 'DRY-RUN MCP' : 'LIVE ORDER'}
          </span>
        </div>
        <h1 className="mt-2 font-display text-2xl leading-tight text-white">
          {tracking.stage === 'AT_GATE_DROP'
            ? 'Arrived at Gate Drop!'
            : tracking.stage === 'PICKED_UP'
              ? 'Huddle Collected!'
              : `Dropping in ${tracking.etaMins} mins`}
        </h1>
        <p className="text-xs font-bold text-[#C8F560]">
          {gateDrop?.label} · Order {tracking.orderId}
        </p>
      </div>

      {/* Batching Banner */}
      <div className="brutal-card-dark flex items-start gap-2.5 bg-[#1F2912] p-3">
        <Layers className="mt-0.5 h-5 w-5 shrink-0 text-[#C8F560]" />
        <div className="text-xs">
          <div className="font-extrabold uppercase tracking-wide text-[#C8F560]">
            HOSTEL BATCHED RUN · {tracking.batchedHuddleCodes.length} HUDDLES
          </div>
          <p className="mt-0.5 font-bold text-white/90">
            Rider {tracking.riderName} carries {tracking.batchedHuddleCodes.join(' + ')} to{' '}
            {gateDrop?.shortLabel} — saved {tracking.batchMinutesSaved} rider mins!
          </p>
        </div>
      </div>

      {/* 4-Digit Pickup Code & QR Reveal */}
      <div className="brutal-card bg-[#C8F560] p-3.5 text-[#121212]">
        <div className="flex items-center justify-between gap-3">
          <div>
            <span className="brutal-pill bg-white">GATE DROP PICKUP CODE</span>
            <div className="mt-2 flex gap-1.5">
              {tracking.pickupCode.split('').map((digit, i) => (
                <span
                  key={i}
                  className="inline-flex h-12 w-10 items-center justify-center rounded-xl border-2 border-[#121212] bg-white font-display text-2xl shadow-[3px_3px_0_#121212]"
                >
                  {digit}
                </span>
              ))}
            </div>
            <p className="mt-1.5 text-[11px] font-extrabold">
              Show code or QR at {gateDrop?.shortLabel} Swiggy Rack.
            </p>
          </div>
          <div className="shrink-0 rounded-xl border-2 border-[#121212] bg-white p-2 shadow-[3px_3px_0_#121212]">
            <QRCodeSVG value={tracking.qrPayload} size={76} />
          </div>
        </div>
      </div>

      {/* Interactive Campus Map SVG Illustration */}
      <div className="brutal-card-white-on-dark bg-[#1A1A1A] p-3">
        <div className="mb-2 flex items-center justify-between text-[11px] font-extrabold uppercase tracking-wider text-[#C8F560]">
          <span>Campus Route Map</span>
          <span>{tracking.riderVehicle}</span>
        </div>

        <svg
          viewBox="0 0 340 120"
          className="w-full rounded-xl border-2 border-[#C8F560]/50 bg-[#121212]"
          aria-label="Campus delivery route map"
        >
          {/* Campus blocks */}
          <rect x="12" y="14" width="76" height="36" rx="8" fill="#262626" stroke="#B9A6FF" strokeWidth="2" />
          <text x="50" y="36" textAnchor="middle" fill="#FFFFFF" fontSize="10" fontWeight="bold">
            RESTAURANT
          </text>

          <rect x="135" y="18" width="84" height="34" rx="8" fill="#262626" stroke="#FFD447" strokeWidth="2" />
          <text x="177" y="38" textAnchor="middle" fill="#FFD447" fontSize="10" fontWeight="bold">
            {gateDrop?.shortLabel.toUpperCase()}
          </text>

          <rect x="248" y="14" width="80" height="36" rx="8" fill="#262626" stroke="#FF6FB5" strokeWidth="2" />
          <text x="288" y="36" textAnchor="middle" fill="#FF6FB5" fontSize="10" fontWeight="bold">
            HOSTEL FLOOR
          </text>

          {/* Route line */}
          <path
            d="M 50 75 L 177 75 L 288 75"
            stroke="#3A3A3A"
            strokeWidth="6"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d={`M 50 75 L ${
              currentIdx >= 5
                ? 288
                : 50 + Math.round((Math.min(currentIdx, 4) / 4) * 127)
            } 75`}
            stroke="#C8F560"
            strokeWidth="6"
            strokeLinecap="round"
            fill="none"
          />

          {/* Nodes */}
          <circle cx="50" cy="75" r="7" fill="#B9A6FF" stroke="#121212" strokeWidth="2" />
          <circle cx="177" cy="75" r="9" fill="#FFD447" stroke="#121212" strokeWidth="2" />
          <circle cx="288" cy="75" r="7" fill="#FF6FB5" stroke="#121212" strokeWidth="2" />

          {/* Animated Rider / Runner Marker */}
          <g
            transform={`translate(${
              currentIdx >= 5
                ? 288
                : 50 + Math.round((Math.min(currentIdx, 4) / 4) * 127)
            }, 75)`}
          >
            <circle
              r="11"
              fill={currentIdx >= 5 ? '#FF6FB5' : '#FC8019'}
              stroke="#FFFFFF"
              strokeWidth="2"
            />
            <text y="4" textAnchor="middle" fill="#121212" fontSize="10" fontWeight="bold">
              {currentIdx >= 5 ? '🏃' : '⚡'}
            </text>
          </g>

          <text x="50" y="103" textAnchor="middle" fill="#AAA" fontSize="9" fontWeight="bold">
            Kitchen
          </text>
          <text x="177" y="103" textAnchor="middle" fill="#C8F560" fontSize="9" fontWeight="bold">
            Rider Drops Here
          </text>
          <text x="288" y="103" textAnchor="middle" fill="#FF6FB5" fontSize="9" fontWeight="bold">
            Runner Walk (3m)
          </text>
        </svg>

        {/* 6-Stage Stepper */}
        <div className="mt-3 grid grid-cols-6 gap-1">
          {STAGES.map((st, idx) => {
            const done = idx <= currentIdx;
            return (
              <div key={st.id} className="text-center">
                <div
                  className={`mx-auto h-2.5 w-full rounded-full border border-[#121212] ${
                    done ? 'bg-[#C8F560]' : 'bg-[#2B2B2B]'
                  }`}
                />
                <span
                  className={`mt-1 block text-[9px] font-extrabold uppercase ${
                    done ? 'text-[#C8F560]' : 'text-white/45'
                  }`}
                >
                  {st.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Rotating Runner Assignment Card */}
      <div className="brutal-card bg-[#FFD447] p-3 text-[#121212]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <UserCheck className="h-5 w-5 shrink-0" />
            <div>
              <div className="text-[10px] font-extrabold uppercase tracking-[0.14em]">
                Rotating Gate Drop Runner
              </div>
              <div className="font-display text-sm">{tracking.runnerName}</div>
              <div className="text-[11px] font-bold">
                Fair rotation: lowest weekly run count goes to {gateDrop?.shortLabel}
              </div>
            </div>
          </div>

          {nextRunnerCandidate && nextRunnerCandidate.id !== tracking.runnerId && (
            <button
              type="button"
              onClick={() => reassignRunner(nextRunnerCandidate.id)}
              className="brutal-btn shrink-0 bg-white px-2.5 py-1.5 text-[10px] font-extrabold"
            >
              Swap &rarr; {nextRunnerCandidate.name.split(' ')[0]}
            </button>
          )}
        </div>
      </div>

      {/* Controls: Advance Stage via MCP track_food_order / Go to Post-Order */}
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          disabled={busyAction === 'track' || tracking.stage === 'PICKED_UP'}
          onClick={advanceTracking}
          className="brutal-btn-lime-on-dark flex items-center justify-center gap-1.5 bg-[#1E1E1E] px-3 py-3 text-xs font-extrabold text-[#C8F560]"
        >
          {busyAction === 'track' ? (
            <RefreshCw className="h-4 w-4 animate-spin" />
          ) : (
            <FastForward className="h-4 w-4" />
          )}
          {tracking.stage === 'PICKED_UP' ? 'Delivered ✓' : 'Advance MCP Stage'}
        </button>

        <button
          type="button"
          onClick={() => setScreen('post')}
          className="brutal-btn-lime-on-dark flex items-center justify-center gap-1.5 bg-[#C8F560] px-3 py-3 text-xs font-extrabold text-[#121212]"
        >
          <CheckCircle2 className="h-4 w-4" />
          Post-Order &amp; Dineout
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>

      <div className="flex items-center justify-between rounded-xl border border-white/20 bg-white/5 px-3 py-2 text-[11px] font-bold text-white/80">
        <span className="flex items-center gap-1.5">
          <Bike className="h-3.5 w-3.5 text-[#C8F560]" /> {tracking.riderName}
        </span>
        <span className="flex items-center gap-1">
          <MapPin className="h-3.5 w-3.5 text-[#FC8019]" /> {gateDrop?.shortLabel}
        </span>
      </div>
    </div>
  );
}
