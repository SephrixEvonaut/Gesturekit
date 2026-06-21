import { useState, useEffect, useCallback } from "react";
import type { OnboardingState } from "../types";

// ─── Gesture pre-approval presets by use case ────────────────────────────────

const USE_CASE_APPROVALS: Record<string, string[]> = {
  // Gamers need quick taps + long holds as minimum; standard layout users also
  // get toggles since W/Y/Q toggles are natural for ability modifiers
  gaming_standard: ["quick", "long", "q_toggle", "l_toggle"],
  gaming_custom:   ["quick", "long"],
  // Comms: quick press (PTT) + long hold (sustained signal) covers 90% of cases
  communication:   ["quick", "long"],
  // Business: quick + long + quick_toggle for three-tier macro depth
  business:        ["quick", "long", "q_toggle"],
  general:         ["quick", "long"],
};

function getApprovalPreset(
  useCase: string | null,
  keyStyle: string | null,
): string[] {
  if (!useCase) return ["quick", "long"];
  const key = useCase === "gaming" ? `gaming_${keyStyle ?? "custom"}` : useCase;
  return USE_CASE_APPROVALS[key] ?? ["quick", "long"];
}

// ─── Constants ───────────────────────────────────────────────────────────────

const STANDARD_GAMING_KEYS = [
  "1", "2", "3", "4", "5", "6",
  "W", "A", "S", "D", "Q", "E",
  "SPACEBAR",
];

// Keys available for communication / business users to choose from
const COMM_SUGGESTED_KEYS = [
  "F2", "T", "B", "H", "P", "=",
  "SPACEBAR", "E", "G", "C",
];

// All selectable INPUT_KEYS for custom picker
const ALL_INPUT_KEYS = [
  "W", "A", "S", "D", "B", "I", "Y", "U", "T", "C", "H", "P",
  "E", "F", "G", "F2", "SPACEBAR", "Q",
  "1", "2", "3", "4", "5", "6", "7", "8",
  "=", "MIDDLE_CLICK", ";",
  "NUMPAD4", "NUMPAD5", "NUMPAD6",
  "F10", "F11", "F12", "INSERT",
];

const USE_CASES = [
  {
    id: "gaming" as const,
    icon: "🎮",
    label: "Gaming",
    desc: "Abilities, macros, in-game actions",
  },
  {
    id: "communication" as const,
    icon: "💬",
    label: "Communication",
    desc: "Push-to-talk, mute, voice shortcuts",
  },
  {
    id: "business" as const,
    icon: "💼",
    label: "Business / Productivity",
    desc: "App shortcuts, macros, workflows",
  },
  {
    id: "general" as const,
    icon: "🔧",
    label: "General Use",
    desc: "Custom configuration",
  },
];

const api = (window as any).electronAPI;

// ─── Helpers ─────────────────────────────────────────────────────────────────

function shouldShowOnboarding(state: OnboardingState): boolean {
  if (state.completed) return false;
  const THREE_DAYS = 3 * 24 * 60 * 60 * 1000;
  if (state.skippedAt && Date.now() - state.skippedAt < THREE_DAYS) return false;
  if (state.reminderCount >= 12) return false;
  return true;
}

// ─── Key picker sub-component ─────────────────────────────────────────────

function KeyPicker({
  keys,
  selected,
  onToggle,
  highlighted = [],
}: {
  keys: string[];
  selected: string[];
  onToggle: (k: string) => void;
  highlighted?: string[];
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {keys.map((k) => {
        const sel = selected.includes(k);
        const isHighlighted = highlighted.includes(k);
        return (
          <button
            key={k}
            onClick={() => onToggle(k)}
            className={`
              relative rounded px-3 py-2 font-mono text-sm font-bold transition
              ${
                sel
                  ? "bg-blue-600 text-white ring-2 ring-blue-400"
                  : isHighlighted
                    ? "bg-zinc-700 text-zinc-200 ring-1 ring-zinc-500 hover:bg-zinc-600"
                    : "bg-zinc-800 text-zinc-400 border border-zinc-700 hover:bg-zinc-700 hover:text-zinc-300"
              }
            `}
          >
            {k}
          </button>
        );
      })}
    </div>
  );
}

// ─── Main modal ───────────────────────────────────────────────────────────────

interface Props {
  onClose: () => void;
}

export default function OnboardingModal({ onClose }: Props) {
  const [state, setState] = useState<OnboardingState | null>(null);
  const [localKeys, setLocalKeys] = useState<string[]>([]);

  // Load persisted state on mount
  useEffect(() => {
    api.getOnboardingState?.().then((s: OnboardingState) => {
      setState(s);
      setLocalKeys(s.comfortKeys ?? []);
    });
  }, []);

  const save = useCallback(
    (patch: Partial<OnboardingState>) => {
      if (!state) return;
      const next = { ...state, ...patch };
      setState(next);
      api.saveOnboardingState?.(next);
      return next;
    },
    [state],
  );

  const skipLater = () => {
    save({
      skippedAt: Date.now(),
      lastShownAt: Date.now(),
      reminderCount: (state?.reminderCount ?? 0) + 1,
    });
    onClose();
  };

  const toggleKey = (k: string) => {
    setLocalKeys((prev) =>
      prev.includes(k) ? prev.filter((x) => x !== k) : [...prev, k],
    );
  };

  if (!state) return null;

  // ── Derive which logical step we're rendering ──────────────────
  const { useCase, keyStyle } = state;

  // Step 0 — use case
  if (!useCase) {
    return (
      <Overlay>
        <div className="space-y-6">
          <Header
            step={0}
            total={3}
            title="What will you use GestureKit for?"
            subtitle="We'll suggest a sensible starting key layout for you."
          />

          <div className="grid grid-cols-2 gap-3">
            {USE_CASES.map(({ id, icon, label, desc }) => (
              <button
                key={id}
                onClick={() => save({ useCase: id, step: 1 })}
                className="flex flex-col gap-1 rounded-lg border border-zinc-700 bg-zinc-800/60 p-4 text-left hover:border-blue-500/60 hover:bg-zinc-800 transition"
              >
                <span className="text-2xl">{icon}</span>
                <span className="text-sm font-semibold text-zinc-200">
                  {label}
                </span>
                <span className="text-xs text-zinc-500">{desc}</span>
              </button>
            ))}
          </div>

          <Footer onSkip={skipLater} />
        </div>
      </Overlay>
    );
  }

  // Step 1 (gaming only) — standard vs custom keys
  if (useCase === "gaming" && !keyStyle) {
    return (
      <Overlay>
        <div className="space-y-6">
          <Header
            step={1}
            total={3}
            title="How do you have your keys set up?"
            subtitle="Standard WASD gives you a pre-filled starting list. Custom lets you pick freely."
          />

          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={() => {
                const preset = [...STANDARD_GAMING_KEYS];
                setLocalKeys(preset);
                save({ keyStyle: "standard", comfortKeys: preset, step: 2 });
              }}
              className="flex flex-col gap-2 rounded-lg border border-zinc-700 bg-zinc-800/60 p-4 text-left hover:border-blue-500/60 hover:bg-zinc-800 transition"
            >
              <span className="text-xl">⌨️</span>
              <span className="text-sm font-semibold text-zinc-200">
                Standard WASD
              </span>
              <span className="text-xs text-zinc-500">
                1–6, W A S D, Q E, SPACEBAR
              </span>
            </button>

            <button
              onClick={() => {
                setLocalKeys([]);
                save({ keyStyle: "custom", step: 2 });
              }}
              className="flex flex-col gap-2 rounded-lg border border-zinc-700 bg-zinc-800/60 p-4 text-left hover:border-blue-500/60 hover:bg-zinc-800 transition"
            >
              <span className="text-xl">🎛️</span>
              <span className="text-sm font-semibold text-zinc-200">
                Custom layout
              </span>
              <span className="text-xs text-zinc-500">
                Specialized controller, remapped keys, or non-standard setup
              </span>
            </button>
          </div>

          <Footer
            onBack={() => save({ useCase: null, keyStyle: null, step: 0 })}
            onSkip={skipLater}
          />
        </div>
      </Overlay>
    );
  }

  // Step 2 — key selection
  const isGamingStandard = useCase === "gaming" && keyStyle === "standard";
  const keysToShow = useCase === "gaming" ? ALL_INPUT_KEYS : ALL_INPUT_KEYS;
  const suggestedKeys =
    useCase === "gaming"
      ? STANDARD_GAMING_KEYS
      : useCase === "communication"
        ? COMM_SUGGESTED_KEYS
        : [];

  const stepTitle =
    useCase === "gaming"
      ? isGamingStandard
        ? "Confirm your standard keys"
        : "Pick your keys"
      : useCase === "communication"
        ? "Which keys do you use for comms?"
        : "Which keys will you use?";

  const stepSubtitle =
    useCase === "gaming"
      ? isGamingStandard
        ? "These are pre-selected. Uncheck anything you don't use, or add extras."
        : "Select every key you're comfortable pressing during gameplay."
      : useCase === "communication"
        ? "Highlighted keys are common for push-to-talk and voice shortcuts. Adjust as needed."
        : "Select all keys you plan to bind gestures to.";

  if (state.step < 3) {
    return (
      <Overlay>
        <div className="space-y-5">
          <Header
            step={2}
            total={3}
            title={stepTitle}
            subtitle={stepSubtitle}
          />

          <KeyPicker
            keys={keysToShow}
            selected={localKeys}
            onToggle={toggleKey}
            highlighted={suggestedKeys}
          />

          <div className="flex items-center justify-between text-xs text-zinc-500 pt-1">
            <button
              onClick={() => setLocalKeys(suggestedKeys)}
              className="hover:text-zinc-300 transition"
            >
              Restore suggested
            </button>
            <span>{localKeys.length} key{localKeys.length !== 1 ? "s" : ""} selected</span>
          </div>

          <Footer
            onBack={() =>
              save({
                keyStyle: useCase === "gaming" ? null : keyStyle,
                step: useCase === "gaming" ? 1 : 0,
              })
            }
            onNext={() => {
              save({ comfortKeys: localKeys, step: 3 });
            }}
            nextDisabled={localKeys.length === 0}
            nextLabel="Review →"
            onSkip={skipLater}
          />
        </div>
      </Overlay>
    );
  }

  // Step 3 — summary + apply
  const useCaseMeta = USE_CASES.find((u) => u.id === state.useCase);
  return (
    <Overlay>
      <div className="space-y-5">
        <Header
          step={3}
          total={3}
          title="You're all set"
          subtitle="GestureKit will highlight these keys in the Calibration tab so you can get data on the ones that matter most."
        />

        <div className="rounded-lg border border-zinc-700 bg-zinc-800/60 p-4 space-y-3">
          <div className="flex items-center gap-2 text-sm text-zinc-300">
            <span className="text-lg">{useCaseMeta?.icon}</span>
            <span className="font-medium">{useCaseMeta?.label}</span>
            {state.keyStyle && (
              <span className="text-zinc-500">· {state.keyStyle}</span>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            {state.comfortKeys.map((k) => (
              <span
                key={k}
                className="rounded bg-blue-600/20 border border-blue-500/40 px-2.5 py-1 font-mono text-xs font-bold text-blue-300"
              >
                {k}
              </span>
            ))}
            {state.comfortKeys.length === 0 && (
              <span className="text-xs text-zinc-500 italic">No keys selected</span>
            )}
          </div>
        </div>

        <p className="text-xs text-zinc-500 leading-relaxed">
          These keys will appear at the top of the Calibration tab as your
          primary focus. You can always update your preferences in Settings.
        </p>

        {/* Show which gestures will be pre-approved */}
        {(() => {
          const preset = getApprovalPreset(state.useCase, state.keyStyle);
          return (
            <div className="rounded-lg border border-blue-500/20 bg-blue-500/5 p-3 text-xs text-zinc-400 space-y-1.5">
              <p className="font-medium text-blue-300">Gesture types that will be approved</p>
              <p className="text-zinc-500">
                Based on your use case. You can unlock more anytime from the
                Gestures tab.
              </p>
              <div className="flex flex-wrap gap-1.5 mt-1">
                {preset.map((id) => (
                  <span
                    key={id}
                    className="rounded bg-blue-500/15 border border-blue-500/30 px-2 py-0.5 font-mono text-[10px] text-blue-300"
                  >
                    {id}
                  </span>
                ))}
              </div>
            </div>
          );
        })()}

        <div className="flex gap-3">
          <button
            onClick={async () => {
              // Apply gesture approvals based on use case
              const preset = getApprovalPreset(state.useCase, state.keyStyle);
              try {
                const defs = await api.listGestureDefinitions?.();
                if (Array.isArray(defs)) {
                  const updated = defs.map((g: any) => ({
                    ...g,
                    approved: preset.includes(g.id) ? true : g.approved,
                    enabled: preset.includes(g.id) ? true : g.enabled,
                  }));
                  await api.saveGestureDefinitions?.(updated);
                }
              } catch {
                // Non-fatal — gesture approvals can be set later in Gestures tab
              }
              save({
                completed: true,
                lastShownAt: Date.now(),
                comfortKeys: state.comfortKeys,
              });
              onClose();
            }}
            className="flex-1 rounded-lg bg-blue-600 px-4 py-3 text-sm font-semibold text-white hover:bg-blue-500 transition"
          >
            Done — open GestureKit
          </button>
          <button
            onClick={() => save({ step: 2 })}
            className="rounded-lg bg-zinc-700 px-4 py-2.5 text-sm text-zinc-300 hover:bg-zinc-600 transition"
          >
            ← Edit keys
          </button>
        </div>
      </div>
    </Overlay>
  );
}

// ─── Layout sub-components ───────────────────────────────────────────────────

function Overlay({ children }: { children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="w-full max-w-xl rounded-xl border border-zinc-700 bg-zinc-900 shadow-2xl p-6 max-h-[90vh] overflow-y-auto">
        {children}
      </div>
    </div>
  );
}

function Header({
  step,
  total,
  title,
  subtitle,
}: {
  step: number;
  total: number;
  title: string;
  subtitle: string;
}) {
  return (
    <div className="space-y-3">
      {/* Step dots */}
      <div className="flex gap-1.5">
        {Array.from({ length: total + 1 }, (_, i) => (
          <div
            key={i}
            className={`h-1.5 rounded-full transition-all ${
              i <= step ? "bg-blue-500 w-6" : "bg-zinc-700 w-3"
            }`}
          />
        ))}
      </div>
      <div>
        <h2 className="text-lg font-semibold text-zinc-100">{title}</h2>
        <p className="text-sm text-zinc-500 mt-1">{subtitle}</p>
      </div>
    </div>
  );
}

function Footer({
  onBack,
  onNext,
  onSkip,
  nextLabel = "Next →",
  nextDisabled = false,
}: {
  onBack?: () => void;
  onNext?: () => void;
  onSkip: () => void;
  nextLabel?: string;
  nextDisabled?: boolean;
}) {
  return (
    <div className="flex items-center justify-between pt-1 border-t border-zinc-800">
      <button
        onClick={onSkip}
        className="text-xs text-zinc-600 hover:text-zinc-400 transition"
      >
        Remind me later
      </button>
      <div className="flex gap-2">
        {onBack && (
          <button
            onClick={onBack}
            className="rounded-lg bg-zinc-800 px-3 py-2 text-sm text-zinc-400 hover:bg-zinc-700 transition"
          >
            ← Back
          </button>
        )}
        {onNext && (
          <button
            onClick={onNext}
            disabled={nextDisabled}
            className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
              nextDisabled
                ? "bg-zinc-700 text-zinc-500 cursor-not-allowed"
                : "bg-blue-600 text-white hover:bg-blue-500"
            }`}
          >
            {nextLabel}
          </button>
        )}
      </div>
    </div>
  );
}
