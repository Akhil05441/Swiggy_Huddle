import { useEffect, useRef } from 'react';
import { Pause, Play, RotateCcw, SkipForward } from 'lucide-react';
import { useHuddleStore } from '../store/useHuddleStore';

interface DemoStep {
  caption: string;
  durationMs: number;
  run: () => Promise<void>;
}

export function DemoModeController() {
  const { demoPlayback, setDemoPlayback, resetDemo } = useHuddleStore();
  const timerRef = useRef<number | null>(null);
  const runTokenRef = useRef(0);

  const steps: DemoStep[] = [
    {
      caption: '1/9 · Pick IIT Bombay Gate 2 & review weekly budget pace',
      durationMs: 7000,
      run: async () => {
        const st = useHuddleStore.getState();
        st.setCampus('iitb');
        st.setGateDrop('iitb-gate2');
        st.setScreen('home');
      },
    },
    {
      caption: '2/9 · Create "Exam Night" Huddle (₹155/person cap + QR invite)',
      durationMs: 8500,
      run: async () => {
        const st = useHuddleStore.getState();
        st.setScreen('create');
        await new Promise((r) => setTimeout(r, 1200));
        await st.createHuddle({
          title: 'H-12 Exam Night Roll Run',
          occasion: 'Exam Night',
          deliveryTime: 'ASAP · 26m',
          budgetPerPerson: 155,
          cuisines: ['Rolls & Wraps', 'Biryani', 'North Indian'],
          dietaryMode: 'Mixed',
        });
        st.setScreen('room');
      },
    },
    {
      caption: '3/9 · Captain drops natural-language Hinglish order',
      durationMs: 9000,
      run: async () => {
        const st = useHuddleStore.getState();
        await st.submitOrderText('butter chicken roll, less spicy');
      },
    },
    {
      caption: '4/9 · Hostel friends join & stream Hinglish / saved orders in real time',
      durationMs: 11000,
      run: async () => {
        const st = useHuddleStore.getState();
        await st.addDemoFriends();
      },
    },
    {
      caption: '5/9 · Agent calls Swiggy MCP (search_restaurants + get_restaurant_menu)',
      durationMs: 10500,
      run: async () => {
        const st = useHuddleStore.getState();
        await st.matchRestaurants();
      },
    },
    {
      caption: '6/9 · Captain picks #1 Roll Mafia -> update_food_cart + HUDDLE50 coupon',
      durationMs: 11000,
      run: async () => {
        const st = useHuddleStore.getState();
        const top = st.activeHuddle?.candidateRestaurants[0];
        if (top) {
          await st.selectRestaurant(top.restaurantId);
        }
      },
    },
    {
      caption: '7/9 · Solo vs Huddle savings shown; friends pay UPI shares (₹0 fronted)',
      durationMs: 10500,
      run: async () => {
        const st = useHuddleStore.getState();
        await st.payUpi(undefined, true);
      },
    },
    {
      caption: '8/9 · Place Huddle order (Dry-Run MCP) -> Confetti Gate Drop Code & Batching!',
      durationMs: 12000,
      run: async () => {
        const st = useHuddleStore.getState();
        await st.placeOrder(false);
        const tok = runTokenRef.current;
        await new Promise((r) => setTimeout(r, 3200));
        if (runTokenRef.current !== tok) return;
        await st.advanceTracking();
        await new Promise((r) => setTimeout(r, 3200));
        if (runTokenRef.current !== tok) return;
        await st.advanceTracking();
      },
    },
    {
      caption: '9/9 · Post-order saved prefs + Swiggy Dineout Weekend Group Upsell!',
      durationMs: 10500,
      run: async () => {
        const st = useHuddleStore.getState();
        st.setScreen('post');
        await st.loadDineoutVenues();
        await st.submitReview(5, ['Hot & Fresh', 'Easy Gate Drop']);
      },
    },
  ];

  const executeStep = async (idx: number, token = runTokenRef.current) => {
    if (runTokenRef.current !== token) return;
    if (idx >= steps.length) {
      setDemoPlayback({
        running: false,
        paused: false,
        stepIndex: steps.length - 1,
        progressPct: 100,
        caption: '90s Demo Complete — explore /ops or start a fresh Huddle!',
      });
      return;
    }

    const step = steps[idx];
    setDemoPlayback({
      running: true,
      paused: false,
      stepIndex: idx,
      caption: step.caption,
      progressPct: Math.round(((idx + 1) / steps.length) * 100),
    });

    await step.run();
    if (runTokenRef.current !== token) return;

    const latest = useHuddleStore.getState().demoPlayback;
    if (latest.running && !latest.paused) {
      timerRef.current = window.setTimeout(() => {
        void executeStep(idx + 1, token);
      }, step.durationMs);
    }
  };

  useEffect(() => {
    return () => {
      runTokenRef.current += 1;
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const handleStartOrToggle = () => {
    if (!demoPlayback.running) {
      if (timerRef.current) clearTimeout(timerRef.current);
      const token = ++runTokenRef.current;
      void executeStep(0, token);
      return;
    }
    if (demoPlayback.paused) {
      setDemoPlayback({ paused: false });
      const token = ++runTokenRef.current;
      void executeStep(demoPlayback.stepIndex + 1, token);
    } else {
      runTokenRef.current += 1;
      if (timerRef.current) clearTimeout(timerRef.current);
      setDemoPlayback({ paused: true });
    }
  };

  const handleNext = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    const token = ++runTokenRef.current;
    const nextIdx = Math.min(steps.length - 1, demoPlayback.stepIndex + 1);
    void executeStep(nextIdx, token);
  };

  const handleReset = async () => {
    runTokenRef.current += 1;
    if (timerRef.current) clearTimeout(timerRef.current);
    await resetDemo();
  };

  return (
    <div className="brutal-card bg-[#FFD447] p-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <span className="brutal-pill bg-white">90S AUTO-DEMO</span>
          <h3 className="mt-1 font-display text-sm">Walkthrough Player</h3>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleStartOrToggle}
            className="brutal-btn flex items-center gap-1.5 bg-[#121212] px-3 py-1.5 text-xs font-extrabold text-[#C8F560]"
          >
            {!demoPlayback.running ? (
              <>
                <Play className="h-3.5 w-3.5 fill-current" /> Play 90s
              </>
            ) : demoPlayback.paused ? (
              <>
                <Play className="h-3.5 w-3.5 fill-current" /> Resume
              </>
            ) : (
              <>
                <Pause className="h-3.5 w-3.5 fill-current" /> Pause
              </>
            )}
          </button>

          {demoPlayback.running && (
            <button
              type="button"
              onClick={handleNext}
              className="brutal-btn bg-white p-2"
              title="Next step"
              aria-label="Next demo step"
            >
              <SkipForward className="h-4 w-4" />
            </button>
          )}

          <button
            type="button"
            onClick={handleReset}
            className="brutal-btn bg-white p-2"
            title="Reset demo state"
            aria-label="Reset demo state"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>
      </div>

      {(demoPlayback.running || demoPlayback.caption) && (
        <div className="mt-2.5 space-y-1.5">
          <div className="h-2.5 w-full overflow-hidden rounded-full border-2 border-[#121212] bg-white">
            <div
              className="h-full bg-[#FC8019] transition-all duration-500"
              style={{ width: `${demoPlayback.progressPct}%` }}
            />
          </div>
          <p className="text-xs font-extrabold text-[#121212]">{demoPlayback.caption}</p>
        </div>
      )}
    </div>
  );
}
