import { useEffect } from 'react';
import { BrowserRouter, Link, Route, Routes, useParams, useSearchParams } from 'react-router-dom';
import { BarChart3, ExternalLink, Info, Users } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { useHuddleStore } from './store/useHuddleStore';
import { BrutalFooterTag, BrutalHeader, springTransition } from './components/NeoPrimitives';
import { McpActivityPanel } from './components/McpActivityPanel';
import { DemoModeController } from './components/DemoRunner';
import { HomeScreen } from './screens/HomeScreen';
import { CreateHuddleScreen } from './screens/CreateHuddleScreen';
import { HuddleRoomScreen } from './screens/HuddleRoomScreen';
import { AgentCartScreen } from './screens/AgentCartScreen';
import { BillSplitScreen } from './screens/BillSplitScreen';
import { GateDropTrackerScreen } from './screens/GateDropTrackerScreen';
import { PostOrderScreen } from './screens/PostOrderScreen';
import { BudgetGuardrailsScreen } from './screens/BudgetGuardrailsScreen';
import { OpsDashboardPage } from './pages/OpsDashboardPage';

const SCREEN_META: Record<string, { num: string; label: string; dark?: boolean }> = {
  home: { num: '01', label: 'ONBOARDING' },
  create: { num: '02', label: 'CREATE HUDDLE' },
  room: { num: '03', label: 'HUDDLE ROOM' },
  cart: { num: '04', label: 'MCP CART' },
  split: { num: '05', label: 'BILL SPLIT' },
  tracking: { num: '06', label: 'GATE DROP LIVE', dark: true },
  post: { num: '07', label: 'POST-ORDER & DINEOUT' },
  budget: { num: '08', label: 'BUDGET GUARDRAILS' },
};

function PhoneAppShell() {
  const { code } = useParams<{ code?: string }>();
  const [searchParams] = useSearchParams();
  const initialCode = code || searchParams.get('huddle') || undefined;

  const {
    initialized,
    loading,
    error,
    clearError,
    toast,
    init,
    activeScreen,
    setScreen,
    activeHuddle,
    students,
    selectedStudentId,
    setSelectedStudent,
    mcpStatus,
    toggleMcpMode,
    applyHuddleSync,
    setStreamingParse,
    setSseConnected,
    appendLogFromSse,
    setOpsSync,
  } = useHuddleStore();

  useEffect(() => {
    void init(initialCode);
  }, [init, initialCode]);

  // Global SSE for MCP Activity + State Reset
  useEffect(() => {
    const es = new EventSource('/api/stream/global');
    es.addEventListener('mcp_log', (e) => {
      try {
        appendLogFromSse(JSON.parse((e as MessageEvent).data));
      } catch {
        // ignore
      }
    });
    es.addEventListener('ops_update', (e) => {
      try {
        setOpsSync(JSON.parse((e as MessageEvent).data));
      } catch {
        // ignore
      }
    });
    return () => es.close();
  }, [appendLogFromSse, setOpsSync]);

  // Per-Huddle SSE for instant multi-tab friend sync & streaming AI order parse chunks
  useEffect(() => {
    if (!activeHuddle?.id) {
      setSseConnected(false);
      return;
    }
    const es = new EventSource(`/api/huddles/${activeHuddle.id}/stream`);
    es.onopen = () => setSseConnected(true);
    es.onerror = () => setSseConnected(false);

    es.addEventListener('huddle_update', (e) => {
      try {
        applyHuddleSync(JSON.parse((e as MessageEvent).data));
      } catch {
        // ignore
      }
    });
    es.addEventListener('parse_start', (e) => {
      try {
        const d = JSON.parse((e as MessageEvent).data);
        setStreamingParse({ senderName: d.senderName, partial: 'Thinking...' });
      } catch {
        // ignore
      }
    });
    es.addEventListener('parse_chunk', (e) => {
      try {
        const d = JSON.parse((e as MessageEvent).data);
        setStreamingParse({
          senderName: useHuddleStore.getState().streamingParse?.senderName || 'Friend',
          partial: d.partial,
        });
      } catch {
        // ignore
      }
    });

    return () => {
      es.close();
      setSseConnected(false);
    };
  }, [activeHuddle?.id, applyHuddleSync, setStreamingParse, setSseConnected]);

  const meta = SCREEN_META[activeScreen] || SCREEN_META.home;
  const isDarkScreen = Boolean(meta.dark);

  const renderScreen = () => {
    switch (activeScreen) {
      case 'home':
        return <HomeScreen />;
      case 'create':
        return <CreateHuddleScreen />;
      case 'room':
        return <HuddleRoomScreen />;
      case 'cart':
        return <AgentCartScreen />;
      case 'split':
        return <BillSplitScreen />;
      case 'tracking':
        return <GateDropTrackerScreen />;
      case 'post':
        return <PostOrderScreen />;
      case 'budget':
        return <BudgetGuardrailsScreen />;
      default:
        return <HomeScreen />;
    }
  };

  return (
    <div className="bg-cream-dots min-h-screen px-2 py-4 sm:px-6 lg:py-6">
      {/* Toast banner */}
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: -16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            transition={springTransition}
            className={`fixed left-1/2 top-4 z-50 -translate-x-1/2 rounded-2xl border-2 border-[#121212] px-4 py-2.5 text-xs font-extrabold shadow-[4px_4px_0_#121212] ${
              toast.tone === 'pink'
                ? 'bg-[#FF6FB5]'
                : toast.tone === 'yellow'
                  ? 'bg-[#FFD447]'
                  : 'bg-[#C8F560]'
            }`}
          >
            {toast.text}
          </motion.div>
        )}
      </AnimatePresence>

      <div className="mx-auto flex max-w-6xl flex-col items-center justify-center gap-6 lg:flex-row lg:items-start">
        {/* Main Mobile-First 390px Phone Frame */}
        <div className="w-full max-w-[390px] shrink-0">
          <div
            className={`flex min-h-[760px] flex-col overflow-hidden rounded-[24px] border-2 border-[#121212] shadow-[6px_6px_0_#121212] ${
              isDarkScreen ? 'bg-[#121212]' : 'bg-[#F3ECE0]'
            }`}
          >
            <BrutalHeader
              dark={isDarkScreen}
              mode={mcpStatus.mode}
              onToggleMode={() => toggleMcpMode(mcpStatus.mode === 'live' ? 'demo' : 'live')}
              onGoHome={() => setScreen('home')}
            />

            {/* Screen Error Banner */}
            {error && (
              <div className="mx-4 mt-3 flex items-center justify-between gap-2 rounded-xl border-2 border-[#121212] bg-[#FF6FB5] px-3 py-2 text-xs font-extrabold">
                <span>{error}</span>
                <button type="button" onClick={clearError} className="underline">
                  Dismiss
                </button>
              </div>
            )}

            {/* Quick Journey Step Tabs when a Huddle is active */}
            {activeHuddle && (
              <div
                className={`flex gap-1 overflow-x-auto border-b-2 px-3 py-2 ${
                  isDarkScreen
                    ? 'border-[#C8F560]/30 bg-[#1A1A1A]'
                    : 'border-[#121212] bg-white'
                }`}
              >
                {(
                  [
                    ['room', 'Room'],
                    ['cart', 'Picks'],
                    ['split', 'Split'],
                    ['tracking', 'Gate Drop'],
                    ['post', 'Dineout'],
                  ] as const
                ).map(([id, lbl]) => {
                  const active = activeScreen === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setScreen(id)}
                      className={`shrink-0 rounded-full border-2 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider ${
                        active
                          ? 'border-[#121212] bg-[#C8F560] text-[#121212]'
                          : isDarkScreen
                            ? 'border-[#C8F560]/40 bg-[#121212] text-white/80'
                            : 'border-[#121212] bg-[#F3ECE0] text-[#121212]'
                      }`}
                    >
                      {lbl}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Main Phone Body */}
            <main className="flex-1 overflow-y-auto">
              {!initialized && loading ? (
                <div className="space-y-3 p-4">
                  <div className="h-20 animate-pulse rounded-2xl border-2 border-[#121212] bg-white" />
                  <div className="h-40 animate-pulse rounded-2xl border-2 border-[#121212] bg-[#C8F560]/60" />
                  <div className="h-32 animate-pulse rounded-2xl border-2 border-[#121212] bg-white" />
                </div>
              ) : (
                renderScreen()
              )}
            </main>

            <BrutalFooterTag dark={isDarkScreen} slideNumber={meta.num} label={meta.label} />
          </div>
        </div>

        {/* Desktop Side Companion Panel (Judges Controls, Multi-Tab Switcher, Demo Mode, MCP Log, Ops Link) */}
        <aside className="w-full max-w-[390px] space-y-4 lg:max-w-[420px]">
          {/* Ops Dashboard CTA Card */}
          <div className="brutal-card bg-[#121212] p-4 text-white">
            <div className="flex items-center justify-between gap-2">
              <div>
                <span className="brutal-pill border-[#C8F560] bg-[#C8F560] text-[#121212]">
                  JUDGES VIEW
                </span>
                <h2 className="mt-1.5 font-display text-lg text-white">
                  Swiggy Ops &amp; Unit Economics
                </h2>
              </div>
              <Link
                to="/ops"
                className="brutal-btn-lime-on-dark flex items-center gap-1.5 bg-[#C8F560] px-3.5 py-2 text-xs font-extrabold text-[#121212]"
              >
                <BarChart3 className="h-4 w-4" />
                Open /ops
              </Link>
            </div>
            <p className="mt-1.5 text-xs font-bold text-white/75">
              Compare 5 solo orders vs 1 Huddle Drop, edit unit-economics assumptions, and plan a
              multi-campus pilot.
            </p>
          </div>

          {/* 90-Second Demo Auto-Play */}
          <DemoModeController />

          {/* Multi-Tab Friend Identity Switcher */}
          <div className="brutal-card bg-white p-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Users className="h-4 w-4" />
                <span className="font-display text-xs uppercase tracking-wide">
                  Active Tab Persona (SSE Sync)
                </span>
              </div>
              {activeHuddle && (
                <a
                  href={`/?huddle=${activeHuddle.code}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg border-2 border-[#121212] bg-[#B9A6FF] px-2 py-1 text-[10px] font-extrabold"
                >
                  <ExternalLink className="h-3 w-3" /> Open 2nd Tab
                </a>
              )}
            </div>
            <p className="mt-1 text-[11px] font-bold text-[#121212]/70">
              Each browser tab stores its own persona in <code>sessionStorage</code> so two tabs
              act as different hostel friends in real time.
            </p>
            <select
              value={selectedStudentId}
              onChange={(e) => setSelectedStudent(e.target.value)}
              aria-label="Switch active student persona for this tab"
              className="brutal-input mt-2 w-full text-xs"
            >
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.hostel} · {s.dietary})
                </option>
              ))}
            </select>
          </div>

          {/* Collapsible MCP Activity Panel */}
          <McpActivityPanel compact />

          {/* Simulated vs Real Transparency Card */}
          <div className="brutal-card bg-[#F3ECE0] p-3 text-[11px] font-bold text-[#121212]/80">
            <div className="flex items-center gap-1.5 font-extrabold text-[#121212]">
              <Info className="h-4 w-4 text-[#FC8019]" />
              Real vs Simulated Guardrails
            </div>
            <ul className="mt-1.5 list-disc space-y-0.5 pl-4">
              <li>
                <strong>Swiggy MCP:</strong> Streamable HTTP client wired to{' '}
                <code>mcp.swiggy.com/food</code> &amp; <code>/dineout</code> (OAuth 2.1 PKCE) with
                automatic seeded fallback.
              </li>
              <li>
                <strong>Checkout &amp; UPI:</strong> Dry-run guarded &amp; UPI Collect simulated so
                no real charges fire during demo.
              </li>
              <li>
                <strong>AI Parsing:</strong> Calls Anthropic <code>claude-sonnet-4-6</code> when{' '}
                <code>ANTHROPIC_API_KEY</code> is set; local Hinglish parser fallback otherwise.
              </li>
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<PhoneAppShell />} />
        <Route path="/huddle/:code" element={<PhoneAppShell />} />
        <Route path="/ops" element={<OpsDashboardPage />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
