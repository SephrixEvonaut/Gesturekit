import { useState, useEffect } from "react";
import { Sidebar } from "./components/Sidebar";
import { DemoModeBadge } from "./components/DemoModeBadge";
import { useEngineStatus } from "./hooks/useEngineStatus";
import { Dashboard } from "./pages/Dashboard";
import { InputMonitor } from "./pages/InputMonitor";
import { GestureGallery } from "./pages/GestureGallery";
import { Profiles } from "./pages/Profiles";
import Calibration from "./pages/Calibration";
import { TrafficController } from "./pages/TrafficController";
import { TimingEngine } from "./pages/TimingEngine";
import { ExecutionPipeline } from "./pages/ExecutionPipeline";
import OnboardingModal from "./components/OnboardingModal";
import type { OnboardingState } from "./types";

const pages: Record<string, () => JSX.Element> = {
  dashboard: Dashboard,
  "input-monitor": InputMonitor,
  gestures: GestureGallery,
  profiles: Profiles,
  calibration: Calibration,
  "traffic-control": TrafficController,
  "timing-engine": TimingEngine,
  pipeline: ExecutionPipeline,
};

const api = (window as any).electronAPI;

// Show reminder banner if onboarding incomplete but was shown before (not first-run)
function shouldShowBanner(state: OnboardingState): boolean {
  if (state.completed) return false;
  if (!state.lastShownAt) return false; // first-run: modal handles it
  const ONE_DAY = 24 * 60 * 60 * 1000;
  return Date.now() - state.lastShownAt > ONE_DAY;
}

export default function App() {
  const [activePage, setActivePage] = useState("dashboard");
  const status = useEngineStatus();
  const Page = pages[activePage] ?? Dashboard;

  const [onboarding, setOnboarding] = useState<OnboardingState | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(false);

  useEffect(() => {
    api.getOnboardingState?.().then((s: OnboardingState) => {
      setOnboarding(s);
      // Show modal on launch if setup is due
      const THREE_DAYS = 3 * 24 * 60 * 60 * 1000;
      const due =
        !s.completed &&
        (s.skippedAt === null || Date.now() - s.skippedAt >= THREE_DAYS) &&
        s.reminderCount < 12;
      setShowModal(due);
    });
  }, []);

  const handleModalClose = () => {
    setShowModal(false);
    // Refresh local state so the banner logic recalculates
    api.getOnboardingState?.().then((s: OnboardingState) => setOnboarding(s));
  };

  const showBanner =
    !bannerDismissed &&
    onboarding !== null &&
    shouldShowBanner(onboarding);

  return (
    <div className="flex h-screen bg-zinc-950 text-zinc-100">
      <Sidebar activePage={activePage} onNavigate={setActivePage} />

      <div className="flex flex-col flex-1 min-w-0">
        {/* ── Reminder banner ──────────────────────────────────── */}
        {showBanner && (
          <div className="flex items-center justify-between gap-4 bg-amber-500/10 border-b border-amber-500/20 px-5 py-2 text-xs shrink-0">
            <span className="text-amber-300">
              <span className="font-semibold">Setup incomplete</span>
              {" — "}
              Tell GestureKit which keys you use so calibration focuses on what matters.
            </span>
            <div className="flex gap-3 shrink-0">
              <button
                onClick={() => setShowModal(true)}
                className="rounded bg-amber-500/20 border border-amber-500/30 px-3 py-1 font-medium text-amber-200 hover:bg-amber-500/30 transition"
              >
                Continue setup
              </button>
              <button
                onClick={() => {
                  setBannerDismissed(true);
                  if (onboarding) {
                    const next = { ...onboarding, lastShownAt: Date.now() };
                    setOnboarding(next);
                    api.saveOnboardingState?.(next);
                  }
                }}
                className="text-amber-600 hover:text-amber-400 transition"
              >
                ✕
              </button>
            </div>
          </div>
        )}

        <main className="flex-1 overflow-y-auto p-6">
          <Page />
        </main>
      </div>

      <DemoModeBadge visible={status?.mock === true} />

      {showModal && <OnboardingModal onClose={handleModalClose} />}
    </div>
  );
}
