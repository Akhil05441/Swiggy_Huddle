import { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  Edit3,
  ExternalLink,
  LogOut,
  QrCode,
  Send,
  Sparkles,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { QRCodeSVG } from 'qrcode.react';
import type { ParsedOrderItem } from '@shared/types';
import { useHuddleStore } from '../store/useHuddleStore';
import { SectionPill, springTransition } from '../components/NeoPrimitives';

const QUICK_HINGLISH_PROMPTS = [
  'butter chicken roll, less spicy',
  'ek paneer tikka roll, kam teekha, under 150',
  'same as last time',
  '2x veg hakka noodles',
];

export function HuddleRoomScreen() {
  const {
    activeHuddle,
    students,
    selectedStudentId,
    sseConnected,
    streamingParse,
    busyAction,
    setScreen,
    addDemoFriends,
    submitOrderText,
    editOrderItem,
    deleteOrderItem,
    matchRestaurants,
    leaveActiveHuddle,
  } = useHuddleStore();

  const [inputText, setInputText] = useState('');
  const [editingOrder, setEditingOrder] = useState<ParsedOrderItem | null>(null);
  const [editName, setEditName] = useState('');
  const [editQty, setEditQty] = useState(1);
  const [editMods, setEditMods] = useState('');
  const [showQr, setShowQr] = useState(false);

  if (!activeHuddle) {
    return (
      <div className="p-4">
        <div className="brutal-card bg-white p-5 text-center">
          <p className="font-display text-lg">No Huddle Selected</p>
          <button
            type="button"
            onClick={() => setScreen('home')}
            className="brutal-btn mt-3 bg-[#C8F560] px-4 py-2 text-xs font-extrabold"
          >
            Go Home
          </button>
        </div>
      </div>
    );
  }

  const members = activeHuddle.memberIds
    .map((id) => students.find((s) => s.id === id))
    .filter((s): s is NonNullable<typeof s> => Boolean(s));

  const isCaptain = activeHuddle.captainId === selectedStudentId;
  const activeStudent = students.find((s) => s.id === selectedStudentId);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim()) return;
    const text = inputText;
    setInputText('');
    await submitOrderText(text);
  };

  const openEditor = (ord: ParsedOrderItem) => {
    setEditingOrder(ord);
    setEditName(ord.item);
    setEditQty(ord.quantity);
    setEditMods(ord.modifiers.join(', '));
  };

  const saveEdit = async () => {
    if (!editingOrder) return;
    await editOrderItem(editingOrder.id, {
      item: editName,
      quantity: editQty,
      modifiers: editMods
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    });
    setEditingOrder(null);
  };

  const inviteUrl = `${window.location.origin}/?huddle=${activeHuddle.code}`;

  return (
    <div className="flex flex-col gap-3 p-4">
      {/* Dominant Purple Huddle Header Card */}
      <div className="brutal-card bg-[#B9A6FF] p-3.5">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setScreen('home')}
            className="flex min-h-[36px] items-center gap-1 rounded-xl border-2 border-[#121212] bg-white px-2.5 py-1 text-xs font-extrabold"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Home
          </button>

          <div className="flex items-center gap-1.5">
            <span
              className={`rounded-full border-2 border-[#121212] px-2 py-0.5 text-[10px] font-extrabold uppercase ${
                sseConnected ? 'bg-[#C8F560]' : 'bg-[#FFD447]'
              }`}
            >
              {sseConnected ? '● SSE LIVE' : 'SYNCING'}
            </span>
            <button
              type="button"
              onClick={() => setShowQr(!showQr)}
              className="rounded-xl border-2 border-[#121212] bg-white p-1.5"
              title="Toggle Invite QR"
              aria-label="Toggle Invite QR"
            >
              <QrCode className="h-4 w-4" />
            </button>
            {!isCaptain && (
              <button
                type="button"
                onClick={leaveActiveHuddle}
                className="rounded-xl border-2 border-[#121212] bg-[#FF6FB5] p-1.5"
                title="Leave Huddle"
                aria-label="Leave Huddle"
              >
                <LogOut className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        <div className="mt-2.5 flex items-start justify-between gap-2">
          <div>
            <SectionPill color="bg-white">{activeHuddle.code} · {activeHuddle.occasion}</SectionPill>
            <h1 className="mt-1.5 font-display text-xl leading-tight">{activeHuddle.title}</h1>
            <p className="mt-0.5 text-xs font-bold">
              Cap: ₹{activeHuddle.budgetPerPerson}/person · {activeHuddle.dietaryMode}
            </p>
          </div>
          <a
            href={`/?huddle=${activeHuddle.code}`}
            target="_blank"
            rel="noreferrer"
            className="brutal-btn flex shrink-0 items-center gap-1 bg-white px-2.5 py-1.5 text-[10px] font-extrabold uppercase"
            title="Open in second tab to test real-time multi-friend SSE sync"
          >
            <ExternalLink className="h-3 w-3" /> 2nd Tab
          </a>
        </div>

        {showQr && (
          <div className="mt-3 flex items-center gap-3 rounded-xl border-2 border-[#121212] bg-white p-2.5">
            <QRCodeSVG value={inviteUrl} size={72} />
            <div className="text-xs font-bold">
              <div>Invite code: {activeHuddle.code}</div>
              <div className="mt-0.5 text-[10px] text-[#121212]/70 break-all">{inviteUrl}</div>
            </div>
          </div>
        )}

        {/* Member Avatar Row + Add Demo Friends */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {members.map((m) => (
              <span
                key={m.id}
                className="inline-flex items-center gap-1 rounded-full border-2 border-[#121212] px-2 py-0.5 text-[11px] font-extrabold"
                style={{ backgroundColor: m.avatarColor }}
              >
                {m.initials}
                <span className="text-[10px]">{m.name.split(' ')[0]}</span>
              </span>
            ))}
          </div>

          <button
            type="button"
            disabled={busyAction === 'friends' || members.length >= 6}
            onClick={addDemoFriends}
            className="brutal-btn flex items-center gap-1 bg-[#FFD447] px-2.5 py-1 text-[11px] font-extrabold"
          >
            <UserPlus className="h-3.5 w-3.5" />
            {busyAction === 'friends' ? 'Adding...' : 'Add Demo Friends'}
          </button>
        </div>
      </div>

      {/* Chat & Structured Parsed Order Feed */}
      <div className="brutal-card bg-white p-3">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-[11px] font-extrabold uppercase tracking-[0.14em]">
            Order Thread ({activeHuddle.orders.length} items parsed)
          </span>
          <span className="text-[11px] font-bold text-[#121212]/65">
            Posting as: {activeStudent?.name.split(' ')[0]}
          </span>
        </div>

        <div className="max-h-72 space-y-2.5 overflow-y-auto pr-1">
          <AnimatePresence initial={false}>
            {activeHuddle.messages.map((msg) => {
              const linkedOrder = msg.parsedOrderId
                ? activeHuddle.orders.find((o) => o.id === msg.parsedOrderId)
                : undefined;

              if (msg.kind === 'system' || msg.kind === 'nudge') {
                return (
                  <motion.div
                    key={msg.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={springTransition}
                    className={`rounded-xl border-2 border-[#121212] px-3 py-2 text-xs font-bold ${
                      msg.kind === 'nudge' ? 'bg-[#FFD447]' : 'bg-[#F3ECE0]'
                    }`}
                  >
                    <span className="mr-1.5 font-extrabold uppercase">{msg.senderName}:</span>
                    {msg.text}
                  </motion.div>
                );
              }

              return (
                <motion.div
                  key={msg.id}
                  initial={{ opacity: 0, x: -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={springTransition}
                  className="rounded-2xl border-2 border-[#121212] bg-[#F3ECE0] p-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span
                        className="inline-flex h-6 w-6 items-center justify-center rounded-full border-2 border-[#121212] text-[10px] font-extrabold"
                        style={{ backgroundColor: msg.senderColor }}
                      >
                        {msg.senderInitials}
                      </span>
                      <span className="text-xs font-extrabold">{msg.senderName}</span>
                    </div>
                    <span className="text-[10px] font-bold text-[#121212]/60">
                      “{msg.text}”
                    </span>
                  </div>

                  {linkedOrder && (
                    <div className="mt-2 rounded-xl border-2 border-[#121212] bg-white p-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="rounded bg-[#121212] px-1.5 py-0.5 text-[10px] font-extrabold text-[#C8F560]">
                              {linkedOrder.quantity}x
                            </span>
                            <span className="text-xs font-extrabold">{linkedOrder.item}</span>
                            {linkedOrder.unitPrice && (
                              <span className="text-xs font-extrabold text-[#FC8019]">
                                ~₹{linkedOrder.unitPrice * linkedOrder.quantity}
                              </span>
                            )}
                          </div>

                          <div className="mt-1 flex flex-wrap gap-1">
                            <span className="rounded-full border border-[#121212] bg-[#C8F560] px-1.5 py-0.5 text-[9px] font-extrabold">
                              {Math.round(linkedOrder.confidence * 100)}% {linkedOrder.confidenceLabel}
                            </span>
                            {linkedOrder.dietaryTags.map((tag) => (
                              <span
                                key={tag}
                                className="rounded-full border border-[#121212] bg-[#F3ECE0] px-1.5 py-0.5 text-[9px] font-extrabold"
                              >
                                {tag}
                              </span>
                            ))}
                            {linkedOrder.modifiers.map((m) => (
                              <span
                                key={m}
                                className="rounded-full border border-[#121212] bg-[#B9A6FF] px-1.5 py-0.5 text-[9px] font-extrabold"
                              >
                                {m}
                              </span>
                            ))}
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditor(linkedOrder)}
                            className="rounded-lg border-2 border-[#121212] bg-[#FFD447] p-1.5"
                            title="Edit parsed order"
                            aria-label="Edit parsed order"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteOrderItem(linkedOrder.id)}
                            className="rounded-lg border-2 border-[#121212] bg-[#FF6FB5] p-1.5"
                            title="Remove order"
                            aria-label="Remove order"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {linkedOrder.overBudget && (
                        <div className="mt-1.5 flex items-center justify-between gap-2 rounded-lg border border-[#121212] bg-[#FF6FB5] px-2 py-1 text-[10px] font-extrabold">
                          <span className="flex items-center gap-1">
                            <AlertTriangle className="h-3 w-3" /> Exceeds ₹{activeHuddle.budgetPerPerson} cap!
                          </span>
                          <button
                            type="button"
                            onClick={() => matchRestaurants(true)}
                            className="underline"
                          >
                            Find cheaper swap
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </motion.div>
              );
            })}
          </AnimatePresence>

          {/* Streaming AI Skeleton Loader */}
          {streamingParse && (
            <div className="animate-pulse rounded-2xl border-2 border-[#121212] bg-[#C8F560] p-2.5 text-xs font-extrabold">
              <div className="flex items-center gap-1.5">
                <Sparkles className="h-4 w-4 animate-spin" />
                <span>Agent parsing {streamingParse.senderName}’s order...</span>
              </div>
              <p className="mt-1 font-mono text-[11px]">{streamingParse.partial}</p>
            </div>
          )}
        </div>

        {/* Inline Edit Chip Popover */}
        {editingOrder && (
          <div className="mt-2.5 rounded-xl border-2 border-[#121212] bg-[#FFD447] p-3">
            <div className="flex items-center justify-between text-xs font-extrabold">
              <span>Edit Parsed Item ({editingOrder.person})</span>
              <button type="button" onClick={() => setEditingOrder(null)} className="underline">
                Cancel
              </button>
            </div>
            <div className="mt-2 grid grid-cols-4 gap-2">
              <input
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="brutal-input col-span-3 text-xs"
                aria-label="Dish name"
              />
              <input
                type="number"
                min={1}
                max={10}
                value={editQty}
                onChange={(e) => setEditQty(Number(e.target.value))}
                className="brutal-input col-span-1 text-xs"
                aria-label="Quantity"
              />
            </div>
            <input
              type="text"
              value={editMods}
              onChange={(e) => setEditMods(e.target.value)}
              placeholder="Modifiers comma-separated (e.g. less spicy, extra cheese)"
              className="brutal-input mt-2 w-full text-xs"
              aria-label="Modifiers"
            />
            <button
              type="button"
              onClick={saveEdit}
              className="brutal-btn mt-2 flex w-full items-center justify-center gap-1.5 bg-[#121212] py-2 text-xs font-extrabold text-[#C8F560]"
            >
              <Check className="h-4 w-4" /> Save Edit
            </button>
          </div>
        )}

        {/* Quick Hinglish / Saved Order Chips */}
        <div className="mt-3 flex gap-1.5 overflow-x-auto pb-1">
          {QUICK_HINGLISH_PROMPTS.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => submitOrderText(q)}
              className="shrink-0 rounded-full border-2 border-[#121212] bg-[#C8F560] px-2.5 py-1 text-[11px] font-extrabold hover:bg-[#FFD447]"
            >
              + “{q}”
            </button>
          ))}
        </div>

        {/* Order Input */}
        <form onSubmit={handleSend} className="mt-2 flex gap-2">
          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder='Type order (e.g. "ek paneer roll, kam teekha")'
            aria-label="Type your food order in English or Hinglish"
            className="brutal-input flex-1 text-xs"
          />
          <button
            type="submit"
            disabled={busyAction === 'parse' || !inputText.trim()}
            className="brutal-btn flex items-center justify-center bg-[#FC8019] px-3.5 text-[#121212]"
            aria-label="Send order"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>
      </div>

      {/* Build Cart CTA */}
      <button
        type="button"
        disabled={activeHuddle.orders.length === 0 || busyAction === 'match'}
        onClick={() => matchRestaurants(false)}
        className="brutal-btn flex w-full items-center justify-center gap-2 bg-[#121212] px-4 py-3.5 font-display text-base text-[#C8F560]"
      >
        <Sparkles className="h-5 w-5" />
        {busyAction === 'match'
          ? 'Calling Swiggy MCP...'
          : `Find Top 3 Restaurants (${activeHuddle.orders.length} items)`}
        <ArrowRight className="h-5 w-5" />
      </button>
    </div>
  );
}
