import { useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Copy, ExternalLink, QrCode, Sparkles } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import type { DietaryMode, Huddle, HuddleOccasion } from '@shared/types';
import { useHuddleStore } from '../store/useHuddleStore';
import { NumberBadge, SectionPill, StaggerCard } from '../components/NeoPrimitives';

const OCCASIONS: HuddleOccasion[] = ['Dinner', 'Exam Night', 'Match Day', 'Late-night'];
const TIMES = ['ASAP · 26m', '9:30 PM', '11:00 PM', '12:15 AM'];
const CUISINES = [
  'Rolls & Wraps',
  'North Indian',
  'Biryani',
  'Chinese',
  'Burgers',
  'Healthy/Bowls',
  'Budget Combos',
];
const DIETARY_MODES: DietaryMode[] = ['Mixed', 'Veg Only', 'Jain Friendly'];

export function CreateHuddleScreen() {
  const {
    campuses,
    selectedCampusId,
    selectedGateDropId,
    createHuddle,
    setScreen,
    busyAction,
    showToast,
  } = useHuddleStore();

  const [occasion, setOccasion] = useState<HuddleOccasion>('Exam Night');
  const [deliveryTime, setDeliveryTime] = useState('ASAP · 26m');
  const [budgetPerPerson, setBudgetPerPerson] = useState(155);
  const [selectedCuisines, setSelectedCuisines] = useState<string[]>([
    'Rolls & Wraps',
    'North Indian',
    'Biryani',
  ]);
  const [dietaryMode, setDietaryMode] = useState<DietaryMode>('Mixed');
  const [title, setTitle] = useState('');
  const [createdHuddle, setCreatedHuddle] = useState<Huddle | null>(null);
  const [copied, setCopied] = useState(false);

  const campus = campuses.find((c) => c.id === selectedCampusId);
  const gateDrop = campus?.gateDrops.find((g) => g.id === selectedGateDropId);

  const toggleCuisine = (c: string) => {
    setSelectedCuisines((prev) =>
      prev.includes(c)
        ? prev.length > 1
          ? prev.filter((x) => x !== c)
          : prev
        : [...prev, c],
    );
  };

  const handleCreate = async () => {
    const huddle = await createHuddle({
      title: title.trim() || undefined,
      occasion,
      deliveryTime,
      budgetPerPerson,
      cuisines: selectedCuisines,
      dietaryMode,
    });
    if (huddle) {
      setCreatedHuddle(huddle);
      showToast(`Huddle ${huddle.code} created! Share QR or enter room.`, 'lime');
    }
  };

  const shareUrl = createdHuddle
    ? `${window.location.origin}/?huddle=${createdHuddle.code}`
    : '';

  const copyShareUrl = () => {
    if (!shareUrl) return;
    navigator.clipboard?.writeText(shareUrl);
    setCopied(true);
    showToast('Invite link copied!', 'lime');
    setTimeout(() => setCopied(false), 1800);
  };

  if (createdHuddle) {
    return (
      <div className="space-y-4 p-4">
        <StaggerCard index={0}>
          <SectionPill color="bg-[#C8F560]">02 · SHARE INVITE</SectionPill>
          <h1 className="mt-2 font-display text-2xl leading-tight">
            {createdHuddle.code} is live!
          </h1>
          <p className="mt-1 text-xs font-bold text-[#121212]/75">
            Drop: {gateDrop?.label} · Budget ₹{createdHuddle.budgetPerPerson}/person
          </p>
        </StaggerCard>

        <StaggerCard index={1}>
          <div className="brutal-card flex flex-col items-center bg-[#FFD447] p-5 text-center">
            <div className="rounded-2xl border-2 border-[#121212] bg-white p-3 shadow-[4px_4px_0_#121212]">
              <QRCodeSVG value={shareUrl} size={156} level="M" />
            </div>
            <div className="mt-3 flex items-center gap-2">
              <QrCode className="h-4 w-4" />
              <span className="font-display text-xl tracking-wide">{createdHuddle.code}</span>
            </div>
            <p className="mt-1 text-xs font-bold">
              Scan on hostel WhatsApp or open a 2nd browser tab as another friend!
            </p>

            <div className="mt-3 grid w-full grid-cols-2 gap-2">
              <button
                type="button"
                onClick={copyShareUrl}
                className="brutal-btn flex items-center justify-center gap-1.5 bg-white px-3 py-2 text-xs font-extrabold"
              >
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {copied ? 'Copied' : 'Copy Link'}
              </button>
              <a
                href={`/?huddle=${createdHuddle.code}`}
                target="_blank"
                rel="noreferrer"
                className="brutal-btn flex items-center justify-center gap-1.5 bg-[#B9A6FF] px-3 py-2 text-xs font-extrabold"
              >
                <ExternalLink className="h-4 w-4" />
                Friend Tab
              </a>
            </div>
          </div>
        </StaggerCard>

        <StaggerCard index={2}>
          <button
            type="button"
            onClick={() => setScreen('room')}
            className="brutal-btn flex w-full items-center justify-center gap-2 bg-[#121212] px-4 py-3.5 font-display text-base text-[#C8F560]"
          >
            Enter Huddle Room
            <ArrowRight className="h-5 w-5" />
          </button>
        </StaggerCard>
      </div>
    );
  }

  return (
    <div className="space-y-4 p-4">
      <StaggerCard index={0}>
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => setScreen('home')}
            className="brutal-btn flex items-center gap-1.5 bg-white px-3 py-1.5 text-xs font-extrabold"
          >
            <ArrowLeft className="h-4 w-4" /> Back
          </button>
          <SectionPill color="bg-[#FFD447]">02 · CREATE HUDDLE</SectionPill>
        </div>
        <h1 className="mt-3 font-display text-2xl leading-tight">Set the floor rules.</h1>
        <p className="text-xs font-bold text-[#121212]/70">
          {campus?.shortName} · {gateDrop?.shortLabel}
        </p>
      </StaggerCard>

      {/* Dominant Yellow Card */}
      <StaggerCard index={1}>
        <div className="brutal-card space-y-4 bg-[#FFD447] p-4">
          <div>
            <div className="flex items-center justify-between">
              <label className="text-[11px] font-extrabold uppercase tracking-[0.14em]">
                Huddle Name (Optional)
              </label>
              <NumberBadge num="1" bg="bg-white" />
            </div>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={`e.g. H-12 ${occasion} Run`}
              className="brutal-input mt-1.5 w-full"
            />
          </div>

          <div>
            <label className="text-[11px] font-extrabold uppercase tracking-[0.14em]">
              Occasion
            </label>
            <div className="mt-1.5 grid grid-cols-2 gap-2">
              {OCCASIONS.map((o) => {
                const active = occasion === o;
                return (
                  <button
                    key={o}
                    type="button"
                    onClick={() => setOccasion(o)}
                    className={`min-h-[44px] rounded-xl border-2 border-[#121212] px-3 py-2 text-xs font-extrabold ${
                      active
                        ? 'bg-[#121212] text-[#FFD447]'
                        : 'bg-white text-[#121212] shadow-[2px_2px_0_#121212]'
                    }`}
                  >
                    {o}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label className="text-[11px] font-extrabold uppercase tracking-[0.14em]">
                Per-Person Budget Cap
              </label>
              <span className="rounded-lg border-2 border-[#121212] bg-[#C8F560] px-2.5 py-0.5 font-display text-sm">
                ₹{budgetPerPerson}
              </span>
            </div>
            <input
              type="range"
              min={80}
              max={350}
              step={5}
              value={budgetPerPerson}
              onChange={(e) => setBudgetPerPerson(Number(e.target.value))}
              aria-label="Per-person budget slider"
              className="brutal-range mt-2.5 w-full"
            />
            <div className="mt-1 flex justify-between text-[10px] font-extrabold text-[#121212]/70">
              <span>₹80 Saver</span>
              <span>₹160 Sweet Spot</span>
              <span>₹350 Feast</span>
            </div>
          </div>
        </div>
      </StaggerCard>

      {/* Secondary White/Purple Card */}
      <StaggerCard index={2}>
        <div className="brutal-card space-y-3.5 bg-white p-4">
          <div>
            <label className="text-[11px] font-extrabold uppercase tracking-[0.14em]">
              Drop Window
            </label>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {TIMES.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setDeliveryTime(t)}
                  className={`min-h-[38px] rounded-full border-2 border-[#121212] px-3 py-1 text-xs font-extrabold ${
                    deliveryTime === t ? 'bg-[#C8F560]' : 'bg-[#F3ECE0]'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-[11px] font-extrabold uppercase tracking-[0.14em]">
              Group Cuisines
            </label>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {CUISINES.map((c) => {
                const active = selectedCuisines.includes(c);
                return (
                  <button
                    key={c}
                    type="button"
                    onClick={() => toggleCuisine(c)}
                    className={`min-h-[38px] rounded-full border-2 border-[#121212] px-3 py-1 text-xs font-extrabold ${
                      active ? 'bg-[#B9A6FF]' : 'bg-white'
                    }`}
                  >
                    {c}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="text-[11px] font-extrabold uppercase tracking-[0.14em]">
              Dietary Guardrail
            </label>
            <div className="mt-1.5 grid grid-cols-3 gap-1.5">
              {DIETARY_MODES.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDietaryMode(d)}
                  className={`min-h-[40px] rounded-xl border-2 border-[#121212] px-2 text-xs font-extrabold ${
                    dietaryMode === d ? 'bg-[#FF6FB5]' : 'bg-[#F3ECE0]'
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>
        </div>
      </StaggerCard>

      <StaggerCard index={3}>
        <button
          type="button"
          disabled={busyAction === 'create'}
          onClick={handleCreate}
          className="brutal-btn flex w-full items-center justify-center gap-2 bg-[#121212] px-4 py-3.5 font-display text-base text-[#C8F560]"
        >
          <Sparkles className="h-5 w-5" />
          {busyAction === 'create' ? 'Creating Huddle...' : 'Generate Invite & Open Room'}
        </button>
      </StaggerCard>
    </div>
  );
}
