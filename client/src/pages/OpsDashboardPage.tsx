import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowLeft,
  Bike,
  Calculator,
  Layers,
  MapPin,
  RotateCcw,
  TrendingUp,
  Users,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { OpsAssumptions } from '@shared/types';
import { api } from '../lib/api';
import { useHuddleStore } from '../store/useHuddleStore';
import { BrutalFooterTag, BrutalHeader, SectionPill } from '../components/NeoPrimitives';
import { McpActivityPanel } from '../components/McpActivityPanel';

export function OpsDashboardPage() {
  const {
    initialized,
    init,
    activeHuddles,
    pastHuddles,
    campuses,
    opsAssumptions,
    mcpStatus,
    toggleMcpMode,
    updateOpsAssumptions,
    resetDemo,
    setOpsSync,
    appendLogFromSse,
  } = useHuddleStore();

  const [pilotCampuses, setPilotCampuses] = useState(5);
  const [pilotWeeks, setPilotWeeks] = useState(8);
  const [subsidyPerDrop, setSubsidyPerDrop] = useState(15);
  const [huddleAdoptionPct, setHuddleAdoptionPct] = useState(24);

  useEffect(() => {
    if (!initialized) {
      void init();
    } else {
      void api.getOpsState().then((d) => {
        setOpsSync({
          huddles: d.huddles,
          pastHuddles: d.pastHuddles,
          students: d.students,
        });
      });
    }
  }, [initialized, init, setOpsSync]);

  // Global SSE for live Ops updates
  useEffect(() => {
    const es = new EventSource('/api/stream/global');
    es.addEventListener('ops_update', (e) => {
      try {
        const data = JSON.parse((e as MessageEvent).data);
        setOpsSync(data);
      } catch {
        // ignore parse errors
      }
    });
    es.addEventListener('mcp_log', (e) => {
      try {
        appendLogFromSse(JSON.parse((e as MessageEvent).data));
      } catch {
        // ignore
      }
    });
    return () => es.close();
  }, [setOpsSync, appendLogFromSse]);

  const a: OpsAssumptions = opsAssumptions || {
    soloDeliveryCostToSwiggy: 44,
    huddleDeliveryCostToSwiggy: 52,
    soloDeliveryFeeUser: 32,
    huddleDeliveryFeeUser: 35,
    platformFeePerOrder: 10,
    commissionRatePct: 22,
    avgSoloOrderValue: 165,
    avgHuddleOrderValue: 640,
    avgHuddleSize: 4.8,
    soloRiderMins: 19,
    huddleRiderMins: 26,
    soloFailedDeliveryPct: 8.4,
    huddleFailedDeliveryPct: 1.1,
    baselineCampusOrdersPerWeek: 3200,
  };

  // Compute live state counts
  const liveOrderCount = activeHuddles.length + pastHuddles.length;
  const totalLiveMembers =
    activeHuddles.reduce((s, h) => s + h.memberIds.length, 0) +
    pastHuddles.reduce((s, p) => s + p.memberCount, 0);
  const avgLiveHuddleSize =
    liveOrderCount > 0 ? Number((totalLiveMembers / liveOrderCount).toFixed(1)) : a.avgHuddleSize;

  // Unit Economics: 5 Solo Orders vs 1 Huddle
  const nSolo = 5;
  const soloTotalCostSwiggy = nSolo * a.soloDeliveryCostToSwiggy;
  const huddleTotalCostSwiggy = a.huddleDeliveryCostToSwiggy;

  const soloRevenue =
    nSolo *
    (a.avgSoloOrderValue * (a.commissionRatePct / 100) +
      a.soloDeliveryFeeUser +
      a.platformFeePerOrder);
  const huddleRevenue =
    a.avgHuddleOrderValue * (a.commissionRatePct / 100) +
    a.huddleDeliveryFeeUser +
    a.platformFeePerOrder;

  const soloNetContribution = Math.round(soloRevenue - soloTotalCostSwiggy);
  const huddleNetContribution = Math.round(huddleRevenue - huddleTotalCostSwiggy);

  const soloTotalRiderMins = nSolo * a.soloRiderMins;
  const huddleTotalRiderMins = a.huddleRiderMins;

  const unitEconChartData = [
    {
      metric: 'Delivery Cost (₹)',
      '5 Solo Orders': soloTotalCostSwiggy,
      '1 Huddle Drop': huddleTotalCostSwiggy,
    },
    {
      metric: 'Rider Mins',
      '5 Solo Orders': soloTotalRiderMins,
      '1 Huddle Drop': huddleTotalRiderMins,
    },
    {
      metric: 'Net Margin / Drop (₹)',
      '5 Solo Orders': soloNetContribution,
      '1 Huddle Drop': huddleNetContribution,
    },
  ];

  // Pilot Planner projections
  const weeklyHuddlesAllCampuses = Math.round(
    pilotCampuses *
      ((a.baselineCampusOrdersPerWeek * (huddleAdoptionPct / 100)) / a.avgHuddleSize),
  );
  const totalPilotHuddles = weeklyHuddlesAllCampuses * pilotWeeks;
  const totalSubsidyCost = totalPilotHuddles * subsidyPerDrop;
  const totalDeliverySavings =
    totalPilotHuddles * (soloTotalCostSwiggy - huddleTotalCostSwiggy);
  const netPilotUpside = totalDeliverySavings - totalSubsidyCost;
  const newUsersAcquired = Math.round(totalPilotHuddles * 0.72);

  const pilotWeeklySeries = Array.from({ length: pilotWeeks }, (_, i) => {
    const wk = i + 1;
    const ramp = Math.min(1, 0.35 + (wk / Math.max(2, pilotWeeks)) * 0.65);
    const huddlesWk = Math.round(weeklyHuddlesAllCampuses * ramp);
    return {
      week: `W${wk}`,
      huddles: huddlesWk,
      savingsK: Math.round((huddlesWk * (soloTotalCostSwiggy - huddleTotalCostSwiggy)) / 1000),
      subsidyK: Math.round((huddlesWk * subsidyPerDrop) / 1000),
    };
  });

  // Gate Drop Queue aggregated by campus Gate Drop
  const gateDropQueue = campuses.flatMap((c) =>
    c.gateDrops.map((g) => {
      const huddlesHere = activeHuddles.filter(
        (h) => h.gateDropId === g.id && h.status !== 'DELIVERED',
      );
      return {
        campusShort: c.shortName,
        gateLabel: g.shortLabel,
        rider: g.activeBatchRider || 'Standby EV Pool',
        count: huddlesHere.length,
        codes: huddlesHere.map((h) => h.code),
      };
    }),
  );

  const patchNum = (key: keyof OpsAssumptions, val: number) => {
    if (Number.isNaN(val)) return;
    void updateOpsAssumptions({ [key]: val });
  };

  return (
    <div className="bg-dark-dots min-h-screen text-white">
      <div className="mx-auto flex min-h-screen max-w-7xl flex-col border-x-2 border-[#C8F560]/30">
        <BrutalHeader
          dark
          mode={mcpStatus.mode}
          onToggleMode={() => toggleMcpMode(mcpStatus.mode === 'live' ? 'demo' : 'live')}
        />

        <main className="flex-1 space-y-5 p-4 md:p-6">
          {/* Top Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <SectionPill color="bg-[#C8F560]" dark>
                09 · SWIGGY OPS COMMAND CENTER
              </SectionPill>
              <h1 className="mt-2 font-display text-3xl text-white md:text-4xl">
                Campus Unit Economics &amp; Gate Drop Ops
              </h1>
              <p className="mt-1 text-xs font-bold text-[#C8F560]">
                Live state synced via SSE ({activeHuddles.length} active Huddles,{' '}
                {pastHuddles.length} completed) · Editable assumptions clearly labeled.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Link
                to="/"
                className="brutal-btn-lime-on-dark flex items-center gap-1.5 bg-[#C8F560] px-4 py-2 text-xs font-extrabold text-[#121212]"
              >
                <ArrowLeft className="h-4 w-4" /> Phone App View
              </Link>
              <button
                type="button"
                onClick={resetDemo}
                className="brutal-btn-lime-on-dark flex items-center gap-1.5 bg-[#1E1E1E] px-3 py-2 text-xs font-extrabold text-white"
              >
                <RotateCcw className="h-4 w-4" /> Reset State
              </button>
            </div>
          </div>

          {/* 5 KPI Cards */}
          <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
            <div className="brutal-card-dark bg-[#1A1A1A] p-3.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#C8F560]">
                  Huddle Share
                </span>
                <span className="rounded bg-[#FFD447] px-1.5 py-0.5 text-[9px] font-extrabold text-[#121212]">
                  ILLUSTRATIVE
                </span>
              </div>
              <div className="mt-2 font-display text-2xl text-white">{huddleAdoptionPct}%</div>
              <p className="mt-0.5 text-[11px] font-bold text-white/70">
                of campus orders batched
              </p>
            </div>

            <div className="brutal-card-dark bg-[#1A1A1A] p-3.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#FF6FB5]">
                  Repeat Rate
                </span>
                <span className="rounded bg-[#C8F560] px-1.5 py-0.5 text-[9px] font-extrabold text-[#121212]">
                  ILLUSTRATIVE
                </span>
              </div>
              <div className="mt-2 font-display text-2xl text-white">74%</div>
              <p className="mt-0.5 text-[11px] font-bold text-white/70">
                7-day floor Huddle repeat
              </p>
            </div>

            <div className="brutal-card-dark bg-[#1A1A1A] p-3.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#FFD447]">
                  Cost / Meal Drop
                </span>
                <span className="rounded bg-[#FFD447] px-1.5 py-0.5 text-[9px] font-extrabold text-[#121212]">
                  ASSUMPTION
                </span>
              </div>
              <div className="mt-2 font-display text-2xl text-[#C8F560]">
                ₹{(a.huddleDeliveryCostToSwiggy / avgLiveHuddleSize).toFixed(1)}
              </div>
              <p className="mt-0.5 text-[11px] font-bold text-white/70">
                vs ₹{a.soloDeliveryCostToSwiggy} solo ({avgLiveHuddleSize} avg/drop)
              </p>
            </div>

            <div className="brutal-card-dark bg-[#1A1A1A] p-3.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#B9A6FF]">
                  Failed-Delivery
                </span>
                <span className="rounded bg-[#FFD447] px-1.5 py-0.5 text-[9px] font-extrabold text-[#121212]">
                  ILLUSTRATIVE
                </span>
              </div>
              <div className="mt-2 font-display text-2xl text-white">
                {a.huddleFailedDeliveryPct}%
              </div>
              <p className="mt-0.5 text-[11px] font-bold text-white/70">
                down from {a.soloFailedDeliveryPct}% gate misses
              </p>
            </div>

            <div className="brutal-card-dark col-span-2 bg-[#1A1A1A] p-3.5 md:col-span-1">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#C8F560]">
                  New Users / Huddle
                </span>
                <span className="rounded bg-[#C8F560] px-1.5 py-0.5 text-[9px] font-extrabold text-[#121212]">
                  LIVE + MODEL
                </span>
              </div>
              <div className="mt-2 font-display text-2xl text-white">0.72</div>
              <p className="mt-0.5 text-[11px] font-bold text-white/70">
                zero-CAC friend invites
              </p>
            </div>
          </div>

          {/* Unit Economics + Editable Assumptions */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="brutal-card bg-white p-4 text-[#121212] lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="brutal-pill bg-[#C8F560]">
                    <Calculator className="h-3 w-3" /> 5 SOLO ORDERS VS 1 HUDDLE
                  </span>
                  <h2 className="mt-1.5 font-display text-xl">
                    Swiggy Contribution &amp; Rider Savings
                  </h2>
                </div>
                <span className="rounded-lg border-2 border-[#121212] bg-[#FFD447] px-2.5 py-1 text-xs font-extrabold">
                  +₹{huddleNetContribution - soloNetContribution} Margin Lift / Drop
                </span>
              </div>

              <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
                <div className="rounded-xl border-2 border-[#121212] bg-[#F3ECE0] p-2.5">
                  <div className="font-bold text-[#121212]/70">5 Solo Del. Cost</div>
                  <div className="font-display text-lg">₹{soloTotalCostSwiggy}</div>
                  <div className="text-[11px] font-extrabold text-[#FC8019]">
                    Huddle: ₹{huddleTotalCostSwiggy}
                  </div>
                </div>
                <div className="rounded-xl border-2 border-[#121212] bg-[#F3ECE0] p-2.5">
                  <div className="font-bold text-[#121212]/70">Rider Minutes</div>
                  <div className="font-display text-lg">{soloTotalRiderMins}m</div>
                  <div className="text-[11px] font-extrabold text-[#4D6BFF]">
                    Huddle: {huddleTotalRiderMins}m (-
                    {Math.round(
                      ((soloTotalRiderMins - huddleTotalRiderMins) / soloTotalRiderMins) * 100,
                    )}
                    %)
                  </div>
                </div>
                <div className="rounded-xl border-2 border-[#121212] bg-[#C8F560] p-2.5">
                  <div className="font-bold">Net Margin / Drop</div>
                  <div className="font-display text-lg">₹{huddleNetContribution}</div>
                  <div className="text-[11px] font-extrabold">
                    5 Solo: ₹{soloNetContribution}
                  </div>
                </div>
              </div>

              <div className="mt-4 h-60 w-full">
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <BarChart data={unitEconChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#121212" opacity={0.15} />
                    <XAxis dataKey="metric" tick={{ fill: '#121212', fontSize: 11, fontWeight: 700 }} />
                    <YAxis tick={{ fill: '#121212', fontSize: 11, fontWeight: 700 }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#FFF',
                        border: '2px solid #121212',
                        borderRadius: '12px',
                        boxShadow: '3px 3px 0 #121212',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px', fontWeight: 700 }} />
                    <Bar dataKey="5 Solo Orders" fill="#FF6FB5" stroke="#121212" strokeWidth={2} radius={[6, 6, 0, 0]} />
                    <Bar dataKey="1 Huddle Drop" fill="#C8F560" stroke="#121212" strokeWidth={2} radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Editable Assumptions Widget */}
            <div className="brutal-card bg-[#FFD447] p-4 text-[#121212] lg:col-span-5">
              <div className="flex items-center justify-between">
                <span className="brutal-pill bg-white">EDITABLE ASSUMPTIONS</span>
                <span className="text-[10px] font-extrabold uppercase">ILLUSTRATIVE</span>
              </div>
              <h2 className="mt-1.5 font-display text-xl">Adjust Economics Live</h2>

              <div className="mt-3 grid grid-cols-2 gap-2.5 text-xs">
                <label className="rounded-xl border-2 border-[#121212] bg-white p-2.5">
                  <span className="block text-[10px] font-extrabold uppercase text-[#121212]/70">
                    Solo Del Cost (₹)
                  </span>
                  <input
                    type="number"
                    value={a.soloDeliveryCostToSwiggy}
                    onChange={(e) => patchNum('soloDeliveryCostToSwiggy', Number(e.target.value))}
                    className="mt-1 w-full font-display text-base focus:outline-none"
                  />
                </label>

                <label className="rounded-xl border-2 border-[#121212] bg-white p-2.5">
                  <span className="block text-[10px] font-extrabold uppercase text-[#121212]/70">
                    Huddle Del Cost (₹)
                  </span>
                  <input
                    type="number"
                    value={a.huddleDeliveryCostToSwiggy}
                    onChange={(e) => patchNum('huddleDeliveryCostToSwiggy', Number(e.target.value))}
                    className="mt-1 w-full font-display text-base focus:outline-none"
                  />
                </label>

                <label className="rounded-xl border-2 border-[#121212] bg-white p-2.5">
                  <span className="block text-[10px] font-extrabold uppercase text-[#121212]/70">
                    Solo Rider Mins
                  </span>
                  <input
                    type="number"
                    value={a.soloRiderMins}
                    onChange={(e) => patchNum('soloRiderMins', Number(e.target.value))}
                    className="mt-1 w-full font-display text-base focus:outline-none"
                  />
                </label>

                <label className="rounded-xl border-2 border-[#121212] bg-white p-2.5">
                  <span className="block text-[10px] font-extrabold uppercase text-[#121212]/70">
                    Huddle Rider Mins
                  </span>
                  <input
                    type="number"
                    value={a.huddleRiderMins}
                    onChange={(e) => patchNum('huddleRiderMins', Number(e.target.value))}
                    className="mt-1 w-full font-display text-base focus:outline-none"
                  />
                </label>

                <label className="rounded-xl border-2 border-[#121212] bg-white p-2.5">
                  <span className="block text-[10px] font-extrabold uppercase text-[#121212]/70">
                    Avg Solo AOV (₹)
                  </span>
                  <input
                    type="number"
                    value={a.avgSoloOrderValue}
                    onChange={(e) => patchNum('avgSoloOrderValue', Number(e.target.value))}
                    className="mt-1 w-full font-display text-base focus:outline-none"
                  />
                </label>

                <label className="rounded-xl border-2 border-[#121212] bg-white p-2.5">
                  <span className="block text-[10px] font-extrabold uppercase text-[#121212]/70">
                    Avg Huddle AOV (₹)
                  </span>
                  <input
                    type="number"
                    value={a.avgHuddleOrderValue}
                    onChange={(e) => patchNum('avgHuddleOrderValue', Number(e.target.value))}
                    className="mt-1 w-full font-display text-base focus:outline-none"
                  />
                </label>
              </div>
            </div>
          </div>

          {/* Live Huddle List & Gate Drop Rider Queue */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="brutal-card-white-on-dark bg-[#1A1A1A] p-4 lg:col-span-7">
              <div className="flex items-center justify-between">
                <span className="brutal-pill bg-[#B9A6FF]">
                  <Activity className="h-3 w-3" /> LIVE HUDDLES ({activeHuddles.length})
                </span>
                <span className="rounded bg-[#C8F560] px-2 py-0.5 text-[10px] font-extrabold text-[#121212]">
                  LIVE APP STATE
                </span>
              </div>

              <div className="mt-3 space-y-2">
                {activeHuddles.map((h) => (
                  <div
                    key={h.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border-2 border-white/30 bg-[#242424] p-3 text-xs"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-[#C8F560] px-1.5 py-0.5 font-extrabold text-[#121212]">
                          {h.code}
                        </span>
                        <span className="font-display text-sm text-white">{h.title}</span>
                      </div>
                      <p className="mt-1 font-bold text-white/75">
                        <Users className="mr-1 inline h-3.5 w-3.5" />
                        {h.memberIds.length} members · {h.orders.length} items · Gate:{' '}
                        {h.gateDropId}
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="rounded-full border border-[#C8F560] px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-[#C8F560]">
                        {h.status}
                      </span>
                      <div className="mt-1 font-display text-sm text-[#FFD447]">
                        {h.cart ? `₹${h.cart.grandTotal}` : `Cap ₹${h.budgetPerPerson}/p`}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="brutal-card-white-on-dark bg-[#1A1A1A] p-4 lg:col-span-5">
              <div className="flex items-center justify-between">
                <span className="brutal-pill bg-[#FF6FB5]">
                  <Bike className="h-3 w-3" /> GATE DROP QUEUE
                </span>
                <span className="text-[10px] font-extrabold uppercase text-[#C8F560]">
                  BATCHED DISPATCH
                </span>
              </div>

              <div className="mt-3 max-h-72 space-y-2 overflow-y-auto pr-1">
                {gateDropQueue
                  .filter((q) => q.count > 0 || q.campusShort === 'IIT Bombay')
                  .sort((x, y) => y.count - x.count)
                  .map((q, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between rounded-xl border border-[#C8F560]/40 bg-[#121212] p-2.5 text-xs"
                    >
                      <div>
                        <div className="flex items-center gap-1.5 font-extrabold text-white">
                          <MapPin className="h-3.5 w-3.5 text-[#FC8019]" />
                          {q.campusShort} · {q.gateLabel}
                        </div>
                        <div className="mt-0.5 text-[11px] font-bold text-white/65">
                          Rider: {q.rider}
                        </div>
                      </div>
                      <div className="text-right">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                            q.count > 0
                              ? 'bg-[#C8F560] text-[#121212]'
                              : 'bg-white/10 text-white/60'
                          }`}
                        >
                          <Layers className="h-3 w-3" /> {q.count} queued
                        </span>
                        {q.codes.length > 0 && (
                          <div className="mt-0.5 font-mono text-[10px] text-[#FFD447]">
                            {q.codes.join(', ')}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          </div>

          {/* Pilot Scale Planner */}
          <div className="brutal-card bg-[#B9A6FF] p-4 text-[#121212]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="brutal-pill bg-white">
                  <TrendingUp className="h-3 w-3" /> CAMPUS PILOT PLANNER (ILLUSTRATIVE)
                </span>
                <h2 className="mt-1.5 font-display text-xl">
                  {pilotCampuses} Campuses · {pilotWeeks} Weeks Forecast
                </h2>
              </div>
              <div className="flex flex-wrap gap-2 text-xs font-extrabold">
                <span className="rounded-xl border-2 border-[#121212] bg-white px-3 py-1.5">
                  Delivery Savings: ₹{(totalDeliverySavings / 100000).toFixed(2)}L
                </span>
                <span className="rounded-xl border-2 border-[#121212] bg-[#FFD447] px-3 py-1.5">
                  Pilot Subsidy Cost: ₹{(totalSubsidyCost / 100000).toFixed(2)}L
                </span>
                <span className="rounded-xl border-2 border-[#121212] bg-[#C8F560] px-3 py-1.5">
                  Net Upside: ₹{(netPilotUpside / 100000).toFixed(2)}L · +{newUsersAcquired} New Users
                </span>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
              <div className="space-y-3 lg:col-span-4">
                <div className="rounded-xl border-2 border-[#121212] bg-white p-3">
                  <div className="flex justify-between text-xs font-extrabold">
                    <span>Campuses</span>
                    <span>{pilotCampuses}</span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={25}
                    value={pilotCampuses}
                    onChange={(e) => setPilotCampuses(Number(e.target.value))}
                    className="brutal-range mt-2 w-full"
                  />
                </div>
                <div className="rounded-xl border-2 border-[#121212] bg-white p-3">
                  <div className="flex justify-between text-xs font-extrabold">
                    <span>Pilot Duration (Weeks)</span>
                    <span>{pilotWeeks}w</span>
                  </div>
                  <input
                    type="range"
                    min={2}
                    max={16}
                    value={pilotWeeks}
                    onChange={(e) => setPilotWeeks(Number(e.target.value))}
                    className="brutal-range mt-2 w-full"
                  />
                </div>
                <div className="rounded-xl border-2 border-[#121212] bg-white p-3">
                  <div className="flex justify-between text-xs font-extrabold">
                    <span>Free-Drop Subsidy / Huddle</span>
                    <span>₹{subsidyPerDrop}</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={35}
                    step={5}
                    value={subsidyPerDrop}
                    onChange={(e) => setSubsidyPerDrop(Number(e.target.value))}
                    className="brutal-range mt-2 w-full"
                  />
                </div>
                <div className="rounded-xl border-2 border-[#121212] bg-white p-3">
                  <div className="flex justify-between text-xs font-extrabold">
                    <span>Huddle Adoption Share</span>
                    <span>{huddleAdoptionPct}%</span>
                  </div>
                  <input
                    type="range"
                    min={10}
                    max={45}
                    value={huddleAdoptionPct}
                    onChange={(e) => setHuddleAdoptionPct(Number(e.target.value))}
                    className="brutal-range mt-2 w-full"
                  />
                </div>
              </div>

              <div className="rounded-2xl border-2 border-[#121212] bg-white p-3 lg:col-span-8">
                <div className="mb-1 text-xs font-extrabold uppercase">
                  Weekly Delivery Cost Saved vs Subsidy Cost (₹ Thousands)
                </div>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                    <AreaChart data={pilotWeeklySeries}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#121212" opacity={0.15} />
                      <XAxis dataKey="week" tick={{ fill: '#121212', fontSize: 11, fontWeight: 700 }} />
                      <YAxis tick={{ fill: '#121212', fontSize: 11, fontWeight: 700 }} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#FFF',
                          border: '2px solid #121212',
                          borderRadius: '12px',
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: '12px', fontWeight: 700 }} />
                      <Area
                        type="monotone"
                        dataKey="savingsK"
                        name="Delivery Savings (₹k)"
                        stroke="#121212"
                        strokeWidth={2.5}
                        fill="#C8F560"
                        fillOpacity={0.85}
                      />
                      <Area
                        type="monotone"
                        dataKey="subsidyK"
                        name="Subsidy Spend (₹k)"
                        stroke="#121212"
                        strokeWidth={2.5}
                        fill="#FF6FB5"
                        fillOpacity={0.75}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </div>

          {/* Embedded MCP Activity Log for Ops Judges */}
          <div className="text-[#121212]">
            <McpActivityPanel />
          </div>
        </main>

        <BrutalFooterTag dark slideNumber="09" label="OPS DASHBOARD" />
      </div>
    </div>
  );
}
