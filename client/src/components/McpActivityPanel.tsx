import { useState } from 'react';
import { ChevronDown, ChevronUp, KeyRound, Plug, RefreshCw, Terminal } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { useHuddleStore } from '../store/useHuddleStore';
import { springTransition } from './NeoPrimitives';

export function McpActivityPanel({ compact = false }: { compact?: boolean }) {
  const {
    mcpStatus,
    mcpLogs,
    mcpDrawerOpen,
    setMcpDrawerOpen,
    toggleMcpMode,
    oauthModalOpen,
    setOauthModalOpen,
    connectMcpToken,
    startMcpOAuth,
    showToast,
  } = useHuddleStore();

  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [tokenInput, setTokenInput] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  const handleOAuthPopup = async () => {
    setAuthBusy(true);
    try {
      const authUrl = await startMcpOAuth();
      if (authUrl) {
        window.open(authUrl, 'swiggy_mcp_oauth', 'width=540,height=720');
        showToast('Complete Swiggy login in the OAuth window', 'yellow');
      } else {
        showToast('Swiggy MCP connected!', 'lime');
        setOauthModalOpen(false);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'OAuth init failed (check network)', 'pink');
    } finally {
      setAuthBusy(false);
    }
  };

  return (
    <>
      <div className="brutal-card bg-white p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setMcpDrawerOpen(!mcpDrawerOpen)}
            className="flex min-h-[36px] items-center gap-2 text-left"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-lg border-2 border-[#121212] bg-[#B9A6FF]">
              <Terminal className="h-4 w-4 text-[#121212]" />
            </span>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-display text-xs uppercase tracking-wide">MCP Activity</span>
                <span className="rounded-full border-2 border-[#121212] bg-[#C8F560] px-1.5 py-0.5 text-[10px] font-extrabold">
                  {mcpLogs.length}
                </span>
              </div>
              <p className="text-[11px] font-bold text-[#121212]/70">
                {mcpStatus.mode === 'live'
                  ? mcpStatus.foodConnected
                    ? 'Swiggy MCP Connected'
                    : 'Live MCP (auto-fallback)'
                  : 'Demo Seeded (Swiggy Schema)'}
              </p>
            </div>
            {mcpDrawerOpen ? (
              <ChevronUp className="ml-1 h-4 w-4" />
            ) : (
              <ChevronDown className="ml-1 h-4 w-4" />
            )}
          </button>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => toggleMcpMode(mcpStatus.mode === 'live' ? 'demo' : 'live')}
              className={`rounded-xl border-2 border-[#121212] px-2.5 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.12em] shadow-[2px_2px_0_#121212] active:translate-x-[1px] active:translate-y-[1px] ${
                mcpStatus.mode === 'live' ? 'bg-[#FFD447]' : 'bg-[#C8F560]'
              }`}
            >
              {mcpStatus.mode === 'live' ? 'Live MCP' : 'Demo Data'}
            </button>
            <button
              type="button"
              onClick={() => setOauthModalOpen(true)}
              className="rounded-xl border-2 border-[#121212] bg-white p-1.5 shadow-[2px_2px_0_#121212] hover:bg-[#F3ECE0]"
              title="Configure Live Swiggy OAuth / Bearer Token"
              aria-label="Configure Live Swiggy OAuth"
            >
              <Plug className="h-4 w-4" />
            </button>
          </div>
        </div>

        <AnimatePresence initial={false}>
          {mcpDrawerOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={springTransition}
              className="overflow-hidden"
            >
              <div className="mt-3 border-t-2 border-[#121212] pt-2.5">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-[0.12em]">
                  <span>
                    Food Tools: {mcpStatus.foodTools.length} · Dineout: {mcpStatus.dineoutTools.length}
                  </span>
                  <span
                    className={`rounded px-1.5 py-0.5 border border-[#121212] ${
                      mcpStatus.hasAnthropicKey ? 'bg-[#C8F560]' : 'bg-[#FFD447]'
                    }`}
                  >
                    {mcpStatus.hasAnthropicKey ? 'Claude Sonnet 4.6 LIVE' : 'Hinglish Parser Local'}
                  </span>
                </div>

                {mcpLogs.length === 0 ? (
                  <p className="rounded-xl border-2 border-dashed border-[#121212]/40 bg-[#F3ECE0] p-3 text-xs font-bold text-[#121212]/70">
                    No MCP calls yet. Start a Huddle, parse an order, or match restaurants to see live tool traces.
                  </p>
                ) : (
                  <div className={`space-y-2 overflow-y-auto pr-1 ${compact ? 'max-h-56' : 'max-h-80'}`}>
                    {mcpLogs.map((log) => {
                      const isExpanded = expandedId === log.id;
                      const badgeBg =
                        log.status === 'OK'
                          ? log.mode === 'LIVE'
                            ? 'bg-[#C8F560]'
                            : 'bg-[#B9A6FF]'
                          : log.status === 'DRY_RUN'
                            ? 'bg-[#FFD447]'
                            : log.status === 'FALLBACK'
                              ? 'bg-[#FF6FB5]'
                              : 'bg-[#FF6FB5]';

                      return (
                        <div
                          key={log.id}
                          className="rounded-xl border-2 border-[#121212] bg-[#F3ECE0] p-2 text-xs"
                        >
                          <button
                            type="button"
                            onClick={() => setExpandedId(isExpanded ? null : log.id)}
                            className="flex w-full items-start justify-between gap-2 text-left"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="rounded bg-[#121212] px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-white">
                                  {log.server}
                                </span>
                                <span className="font-mono text-[11px] font-extrabold text-[#121212]">
                                  {log.toolName}
                                </span>
                              </div>
                              <p className="mt-0.5 truncate text-[11px] font-bold text-[#121212]/80">
                                {log.inputSummary}
                              </p>
                            </div>

                            <div className="flex shrink-0 flex-col items-end gap-1">
                              <span
                                className={`rounded-full border border-[#121212] px-1.5 py-0.5 text-[9px] font-extrabold uppercase ${badgeBg}`}
                              >
                                {log.mode} · {log.status}
                              </span>
                              <span className="font-mono text-[10px] font-bold text-[#121212]/70">
                                {log.latencyMs}ms
                              </span>
                            </div>
                          </button>

                          {log.note && (
                            <p className="mt-1 rounded bg-white/80 px-1.5 py-1 text-[10px] font-bold text-[#121212]/80">
                              {log.note}
                            </p>
                          )}

                          {isExpanded && (
                            <div className="mt-2 space-y-1.5 border-t border-[#121212]/30 pt-2 font-mono text-[10px]">
                              <div>
                                <div className="font-bold uppercase text-[#121212]/60">Request</div>
                                <pre className="max-h-28 overflow-auto rounded border border-[#121212] bg-white p-1.5">
                                  {JSON.stringify(log.requestPreview, null, 2)}
                                </pre>
                              </div>
                              <div>
                                <div className="font-bold uppercase text-[#121212]/60">Response</div>
                                <pre className="max-h-28 overflow-auto rounded border border-[#121212] bg-white p-1.5">
                                  {JSON.stringify(log.responsePreview, null, 2)}
                                </pre>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Live Swiggy OAuth 2.1 PKCE / Bearer Modal */}
      {oauthModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Connect Live Swiggy MCP"
        >
          <div className="brutal-card w-full max-w-md bg-[#F3ECE0] p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="brutal-pill bg-[#FFD447]">SWIGGY BUILDERS MCP</span>
                <h3 className="mt-2 font-display text-xl">Connect Live Swiggy MCP</h3>
              </div>
              <button
                type="button"
                onClick={() => setOauthModalOpen(false)}
                className="brutal-btn bg-white px-3 py-1 text-xs font-extrabold"
              >
                CLOSE
              </button>
            </div>

            <p className="mt-2 text-xs font-bold text-[#121212]/80">
              Endpoints: <code>https://mcp.swiggy.com/food</code> &amp;{' '}
              <code>https://mcp.swiggy.com/dineout</code> (OAuth 2.1 PKCE). Live checkout stays
              protected by Dry-Run Mode unless explicitly armed.
            </p>

            <div className="mt-4 space-y-3">
              <button
                type="button"
                disabled={authBusy}
                onClick={handleOAuthPopup}
                className="brutal-btn flex w-full items-center justify-center gap-2 bg-[#C8F560] px-4 py-2.5 text-sm font-extrabold"
              >
                <RefreshCw className={`h-4 w-4 ${authBusy ? 'animate-spin' : ''}`} />
                Start Swiggy OAuth 2.1 PKCE Flow
              </button>

              <div className="rounded-xl border-2 border-[#121212] bg-white p-3">
                <label className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.12em]">
                  <KeyRound className="h-3.5 w-3.5" />
                  Or Paste OAuth Bearer Token
                </label>
                <input
                  type="password"
                  value={tokenInput}
                  onChange={(e) => setTokenInput(e.target.value)}
                  placeholder="eyJhbGciOi..."
                  className="brutal-input mt-2 w-full"
                />
                <button
                  type="button"
                  onClick={() => connectMcpToken(tokenInput)}
                  className="brutal-btn mt-2 w-full bg-[#B9A6FF] px-3 py-2 text-xs font-extrabold uppercase"
                >
                  Save Token &amp; Arm Live Mode
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
