import { useState, useEffect, useCallback } from "react";
import { PageHeader } from "../components/PageHeader";
import type { GestureDefinition, CalibrationStep } from "../types";

const api = (window as any).electronAPI;

// ── Metadata ────────────────────────────────────────────────────────────────

const CATEGORY_LABELS: Record<string, string> = {
  tap: "Tap",
  hold: "Hold",
  toggle: "Toggle",
  "multi-tap": "Multi-Tap",
};

const CATEGORY_COLORS: Record<string, string> = {
  tap: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
  hold: "bg-amber-500/15 text-amber-400 border-amber-500/30",
  toggle: "bg-purple-500/15 text-purple-400 border-purple-500/30",
  "multi-tap": "bg-blue-500/15 text-blue-400 border-blue-500/30",
};

const STEP_LABELS: Record<string, string> = {
  single_tap: "Quick Tap",
  long_hold: "Long Hold",
  super_long_hold: "Super Long Hold",
  double_tap: "Double Tap",
  triple_tap: "Triple Tap",
  quadruple_tap: "Quadruple Tap",
};

const ALL_CALIBRATION_STEPS: CalibrationStep[] = [
  "single_tap", "long_hold", "super_long_hold",
  "double_tap", "triple_tap", "quadruple_tap",
];

const ALL_CATEGORIES = ["tap", "hold", "toggle", "multi-tap"] as const;

// ── Approved gesture card ───────────────────────────────────────────────────

function ApprovedCard({
  def,
  onToggleEnabled,
  onRevoke,
  onEdit,
}: {
  def: GestureDefinition;
  onToggleEnabled: () => void;
  onRevoke: () => void;
  onEdit: () => void;
}) {
  const catColors =
    CATEGORY_COLORS[def.category] ?? "bg-zinc-500/15 text-zinc-400 border-zinc-500/30";
  const [confirmRevoke, setConfirmRevoke] = useState(false);

  return (
    <div className="rounded-xl border border-zinc-700 bg-zinc-800/80 p-4 transition-all">
      <div className="flex items-start gap-3">
        {/* Approve badge */}
        <div className="mt-0.5 shrink-0 rounded-full bg-emerald-500/15 border border-emerald-500/30 p-1">
          <svg className="w-3 h-3 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
          </svg>
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <span className="font-semibold text-sm text-zinc-100">{def.name}</span>
            <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${catColors}`}>
              {CATEGORY_LABELS[def.category] ?? def.category}
            </span>
          </div>
          <p className="text-xs text-zinc-500 leading-relaxed">{def.description}</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {def.calibrationSteps.map((s) => (
              <span key={s} className="rounded bg-emerald-500/10 border border-emerald-500/20 px-1.5 py-0.5 text-[10px] text-emerald-400 font-mono">
                {STEP_LABELS[s] ?? s}
              </span>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 ml-1">
          <button onClick={onEdit} className="rounded p-1 text-zinc-500 hover:text-zinc-300 transition-colors" title="Edit">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
            </svg>
          </button>

          {/* Enable/disable toggle */}
          <button
            onClick={onToggleEnabled}
            className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
              def.enabled ? "bg-emerald-500" : "bg-zinc-700"
            }`}
            title={def.enabled ? "Disable detection" : "Enable detection"}
          >
            <span className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${def.enabled ? "translate-x-4" : "translate-x-0.5"}`} />
          </button>
        </div>
      </div>

      {/* Revoke approval */}
      <div className="mt-3 pt-3 border-t border-zinc-700/40 flex items-center justify-end gap-3">
        {confirmRevoke ? (
          <>
            <span className="text-xs text-zinc-500">Remove from calibration?</span>
            <button onClick={() => setConfirmRevoke(false)} className="text-xs text-zinc-500 hover:text-zinc-300 transition">Cancel</button>
            <button
              onClick={() => { setConfirmRevoke(false); onRevoke(); }}
              className="text-xs text-red-400 hover:text-red-300 transition font-medium"
            >
              Revoke approval
            </button>
          </>
        ) : (
          <button
            onClick={() => setConfirmRevoke(true)}
            className="text-[11px] text-zinc-600 hover:text-zinc-400 transition"
          >
            Revoke
          </button>
        )}
      </div>
    </div>
  );
}

// ── Locked gesture card ─────────────────────────────────────────────────────

function LockedCard({
  def,
  onApprove,
  onEdit,
  onDelete,
}: {
  def: GestureDefinition;
  onApprove: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const catColors =
    CATEGORY_COLORS[def.category] ?? "bg-zinc-500/15 text-zinc-400 border-zinc-500/30";

  return (
    <div className="rounded-xl border border-zinc-800/60 bg-zinc-900/50 p-4 transition-all">
      <div className="flex items-start gap-3">
        {/* Lock icon */}
        <div className="mt-0.5 shrink-0 rounded-full bg-zinc-700/50 border border-zinc-700 p-1">
          <svg className="w-3 h-3 text-zinc-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
          </svg>
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <span className="font-semibold text-sm text-zinc-400">{def.name}</span>
            <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase opacity-60 ${catColors}`}>
              {CATEGORY_LABELS[def.category] ?? def.category}
            </span>
          </div>
          <p className="text-xs text-zinc-600 leading-relaxed">{def.description}</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <span className="text-[10px] text-zinc-600">Requires calibration steps:</span>
            {def.calibrationSteps.map((s) => (
              <span key={s} className="rounded bg-zinc-800 border border-zinc-700 px-1.5 py-0.5 text-[10px] text-zinc-500 font-mono">
                {STEP_LABELS[s] ?? s}
              </span>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0 ml-1">
          <button onClick={onEdit} className="rounded p-1 text-zinc-700 hover:text-zinc-500 transition-colors" title="Edit">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
            </svg>
          </button>
          <button onClick={onDelete} className="rounded p-1 text-zinc-700 hover:text-red-500 transition-colors" title="Delete">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
          </button>
        </div>
      </div>

      {/* Approve CTA */}
      <div className="mt-3 pt-3 border-t border-zinc-800/60 flex items-center justify-between gap-3">
        <span className="text-[11px] text-zinc-600 leading-tight">
          Not included in calibration sessions until approved.
        </span>
        <button
          onClick={onApprove}
          className="shrink-0 rounded-lg bg-blue-600/80 hover:bg-blue-600 border border-blue-500/40 px-3 py-1.5 text-xs font-semibold text-white transition-colors"
        >
          Approve
        </button>
      </div>
    </div>
  );
}

// ── Editor modal ────────────────────────────────────────────────────────────

function GestureEditor({
  initial,
  mode,
  onSave,
  onCancel,
}: {
  initial: GestureDefinition;
  mode: "create" | "edit";
  onSave: (def: GestureDefinition) => void;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState<GestureDefinition>({ ...initial });

  const toggleStep = (step: CalibrationStep) => {
    setDraft((d) => ({
      ...d,
      calibrationSteps: d.calibrationSteps.includes(step)
        ? d.calibrationSteps.filter((s) => s !== step)
        : [...d.calibrationSteps, step],
    }));
  };

  const valid = draft.id.trim() && draft.name.trim() && draft.calibrationSteps.length > 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-zinc-700 bg-zinc-900 p-6 shadow-2xl">
        <h3 className="text-lg font-bold text-zinc-100 mb-4">
          {mode === "create" ? "New Gesture" : `Edit: ${initial.name}`}
        </h3>

        <label className="block mb-3">
          <span className="text-xs text-zinc-400 font-medium">ID (unique)</span>
          <input
            value={draft.id}
            onChange={(e) => setDraft((d) => ({ ...d, id: e.target.value.replace(/\s/g, "_").toLowerCase() }))}
            disabled={mode === "edit"}
            className="mt-1 w-full rounded-lg bg-zinc-800 border border-zinc-700 px-3 py-1.5 text-sm text-zinc-200 outline-none focus:border-emerald-500 disabled:opacity-50"
            placeholder="e.g. quick, double_tap"
          />
        </label>

        <label className="block mb-3">
          <span className="text-xs text-zinc-400 font-medium">Display Name</span>
          <input
            value={draft.name}
            onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
            className="mt-1 w-full rounded-lg bg-zinc-800 border border-zinc-700 px-3 py-1.5 text-sm text-zinc-200 outline-none focus:border-emerald-500"
          />
        </label>

        <label className="block mb-3">
          <span className="text-xs text-zinc-400 font-medium">Description</span>
          <input
            value={draft.description}
            onChange={(e) => setDraft((d) => ({ ...d, description: e.target.value }))}
            className="mt-1 w-full rounded-lg bg-zinc-800 border border-zinc-700 px-3 py-1.5 text-sm text-zinc-200 outline-none focus:border-emerald-500"
          />
        </label>

        <label className="block mb-3">
          <span className="text-xs text-zinc-400 font-medium">Category</span>
          <div className="mt-1 flex flex-wrap gap-2">
            {ALL_CATEGORIES.map((cat) => (
              <button
                key={cat}
                onClick={() => setDraft((d) => ({ ...d, category: cat }))}
                className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                  draft.category === cat
                    ? CATEGORY_COLORS[cat]
                    : "border-zinc-700 text-zinc-500 hover:text-zinc-300"
                }`}
              >
                {CATEGORY_LABELS[cat]}
              </button>
            ))}
          </div>
        </label>

        <div className="mb-4">
          <span className="text-xs text-zinc-400 font-medium block mb-1.5">
            Required Calibration Steps
          </span>
          <div className="flex flex-wrap gap-2">
            {ALL_CALIBRATION_STEPS.map((step) => (
              <button
                key={step}
                onClick={() => toggleStep(step)}
                className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                  draft.calibrationSteps.includes(step)
                    ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-400"
                    : "border-zinc-700 text-zinc-500 hover:text-zinc-300"
                }`}
              >
                {STEP_LABELS[step]}
              </button>
            ))}
          </div>
        </div>

        <div className="flex gap-4 mb-5">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={draft.enabled}
              onChange={(e) => setDraft((d) => ({ ...d, enabled: e.target.checked }))}
              className="rounded border-zinc-600 bg-zinc-800 text-emerald-500 focus:ring-emerald-500"
            />
            <span className="text-sm text-zinc-300">Enabled</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={draft.approved}
              onChange={(e) => setDraft((d) => ({ ...d, approved: e.target.checked }))}
              className="rounded border-zinc-600 bg-zinc-800 text-blue-500 focus:ring-blue-500"
            />
            <span className="text-sm text-zinc-300">Approved for calibration</span>
          </label>
        </div>

        <div className="flex justify-end gap-2">
          <button onClick={onCancel} className="rounded-lg px-4 py-2 text-sm text-zinc-400 hover:text-zinc-200 transition-colors">
            Cancel
          </button>
          <button
            onClick={() => valid && onSave(draft)}
            disabled={!valid}
            className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-500 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            {mode === "create" ? "Create" : "Save"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// Page
// ═══════════════════════════════════════════════════════════════════════════

export function GestureGallery() {
  const [gestures, setGestures] = useState<GestureDefinition[]>([]);
  const [editing, setEditing] = useState<{ def: GestureDefinition; mode: "create" | "edit" } | null>(null);

  useEffect(() => {
    api.listGestureDefinitions?.().then((defs: GestureDefinition[]) => setGestures(defs));
  }, []);

  const persist = useCallback(async (updated: GestureDefinition[]) => {
    setGestures(updated);
    await api.saveGestureDefinitions?.(updated);
  }, []);

  const approveGesture = useCallback(
    (id: string) => persist(gestures.map((g) => g.id === id ? { ...g, approved: true, enabled: true } : g)),
    [gestures, persist],
  );

  const revokeGesture = useCallback(
    (id: string) => persist(gestures.map((g) => g.id === id ? { ...g, approved: false } : g)),
    [gestures, persist],
  );

  const toggleEnabled = useCallback(
    (id: string) => persist(gestures.map((g) => g.id === id ? { ...g, enabled: !g.enabled } : g)),
    [gestures, persist],
  );

  const deleteGesture = useCallback(
    (id: string) => persist(gestures.filter((g) => g.id !== id)),
    [gestures, persist],
  );

  const saveGesture = useCallback(
    (def: GestureDefinition) => {
      const exists = gestures.some((g) => g.id === def.id);
      persist(exists ? gestures.map((g) => g.id === def.id ? def : g) : [...gestures, def]);
      setEditing(null);
    },
    [gestures, persist],
  );

  const approved = gestures.filter((g) => g.approved);
  const locked = gestures.filter((g) => !g.approved);

  // Calibration steps covered by all approved gestures
  const coveredSteps = [...new Set(approved.flatMap((g) => g.calibrationSteps))];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Gestures"
        description={`${approved.length} approved · ${locked.length} available to unlock`}
        actions={
          <button
            onClick={() =>
              setEditing({
                def: { id: "", name: "", description: "", enabled: true, approved: false, category: "tap", calibrationSteps: ["single_tap"] },
                mode: "create",
              })
            }
            className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-500 transition-colors"
          >
            + New Gesture
          </button>
        }
      />

      {/* ── Calibration coverage summary ─────────────────────── */}
      {coveredSteps.length > 0 && (
        <div className="rounded-lg border border-zinc-700/50 bg-zinc-800/40 p-3">
          <h3 className="text-xs font-medium text-zinc-400 mb-2">
            Calibration steps active across approved gestures
          </h3>
          <div className="flex flex-wrap gap-1.5">
            {coveredSteps.map((s) => (
              <span key={s} className="rounded bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 text-[11px] font-mono text-emerald-400">
                {STEP_LABELS[s] ?? s}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* ── Approved gestures ─────────────────────────────────── */}
      <section>
        <h2 className="text-sm font-semibold text-zinc-300 mb-3 flex items-center gap-2">
          <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-emerald-500/20 border border-emerald-500/40">
            <svg className="w-2.5 h-2.5 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
            </svg>
          </span>
          Approved
          <span className="text-zinc-600 font-normal">— included in calibration sessions</span>
        </h2>

        {approved.length === 0 ? (
          <div className="rounded-lg border border-zinc-800 bg-zinc-900/40 py-8 text-center text-zinc-600 text-sm">
            No gesture types approved yet. Approve one below to start.
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {approved.map((g) => (
              <ApprovedCard
                key={g.id}
                def={g}
                onToggleEnabled={() => toggleEnabled(g.id)}
                onRevoke={() => revokeGesture(g.id)}
                onEdit={() => setEditing({ def: g, mode: "edit" })}
              />
            ))}
          </div>
        )}
      </section>

      {/* ── Available to unlock ───────────────────────────────── */}
      {locked.length > 0 && (
        <section>
          <h2 className="text-sm font-semibold text-zinc-500 mb-3 flex items-center gap-2">
            <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-zinc-700/50 border border-zinc-700">
              <svg className="w-2.5 h-2.5 text-zinc-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
              </svg>
            </span>
            Available to unlock
            <span className="text-zinc-700 font-normal">— approve to add to calibration</span>
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {locked.map((g) => (
              <LockedCard
                key={g.id}
                def={g}
                onApprove={() => approveGesture(g.id)}
                onEdit={() => setEditing({ def: g, mode: "edit" })}
                onDelete={() => deleteGesture(g.id)}
              />
            ))}
          </div>
        </section>
      )}

      {editing && (
        <GestureEditor
          initial={editing.def}
          mode={editing.mode}
          onSave={saveGesture}
          onCancel={() => setEditing(null)}
        />
      )}
    </div>
  );
}

export default GestureGallery;
