"use client";

import { useState, useCallback } from "react";

// ── Types ──────────────────────────────────────────────────────────────────
type ToastType = "success" | "error" | "info";
interface Toast {
  id: number;
  message: string;
  type: ToastType;
  icon: string;
  exiting?: boolean;
}

// ── Constants ──────────────────────────────────────────────────────────────
const API_URL = process.env.NEXT_PUBLIC_API_URL || "https://aibuilder-gutsense-ai.onrender.com";
const USER_ID = "demo-user";

const MEAL_OPTIONS = [
  { value: "rice-heavy", label: "🍚 Rice-Heavy" },
  { value: "tiffin",     label: "🥞 Tiffin" },
  { value: "junk",       label: "🍔 Junk Food" },
  { value: "protein",    label: "💪 Protein-Rich" },
  { value: "skipped",    label: "⏭️ Skipped" },
];

const MOOD_EMOJIS    = ["😞", "😕", "😐", "🙂", "😄"];
const ENERGY_EMOJIS  = ["🪫", "🔋", "⚡", "🚀", "🌟"];
const TOAST_ICONS: Record<ToastType, string> = {
  success: "✅",
  error:   "❌",
  info:    "💡",
};

// ── Toast hook ─────────────────────────────────────────────────────────────
let toastCounter = 0;

function useToast() {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const show = useCallback((message: string, type: ToastType = "info") => {
    const id = ++toastCounter;
    const toast: Toast = { id, message, type, icon: TOAST_ICONS[type] };
    setToasts(prev => [...prev, toast]);

    setTimeout(() => {
      setToasts(prev => prev.map(t => t.id === id ? { ...t, exiting: true } : t));
      setTimeout(() => {
        setToasts(prev => prev.filter(t => t.id !== id));
      }, 300);
    }, 3000);
  }, []);

  return { toasts, show };
}

// ── Component ──────────────────────────────────────────────────────────────
export default function Home() {
  const { toasts, show: toast } = useToast();

  const [form, setForm] = useState({
    meal:   "rice-heavy",
    mood:   3,
    sleep:  7,
    energy: 3,
  });

  const [insight, setInsight]   = useState("");
  const [tip, setTip]           = useState("");
  const [saving, setSaving]     = useState(false);
  const [analyzing, setAnalyzing] = useState(false);

  // ── Save log ────────────────────────────────────────────────────────────
  const handleSave = async () => {
    setSaving(true);
    const today = new Date().toISOString().split("T")[0];
    try {
      const res = await fetch(`${API_URL}/api/log?user_id=${USER_ID}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, date: today }),
      });
      if (!res.ok) throw new Error();
      toast("Daily log saved successfully!", "success");
    } catch {
      toast("Failed to save log. Is the backend running?", "error");
    } finally {
      setSaving(false);
    }
  };

  // ── Get insight ─────────────────────────────────────────────────────────
  const handleInsight = async () => {
    setAnalyzing(true);
    setInsight("");
    setTip("");
    try {
      const logsRes = await fetch(`${API_URL}/api/logs?user_id=${USER_ID}`);
      const logs = await logsRes.json();

      if (logs.length < 1) {
        toast("Save at least one daily log first.", "info");
        setAnalyzing(false);
        return;
      }

      const res = await fetch(`${API_URL}/api/insight`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ logs }),
      });
      if (!res.ok) throw new Error();
      const data = await res.json();
      setInsight(data.insight);
      setTip(data.tip);
      toast("Insight ready!", "success");
    } catch {
      toast("Failed to fetch insight. Try again.", "error");
    } finally {
      setAnalyzing(false);
    }
  };

  // ── Render ──────────────────────────────────────────────────────────────
  return (
    <>
      {/* Toast container */}
      <div className="toast-container">
        {toasts.map(t => (
          <div key={t.id} className={`toast toast-${t.type}${t.exiting ? " exiting" : ""}`}>
            <span className="toast-icon">{t.icon}</span>
            <span>{t.message}</span>
          </div>
        ))}
      </div>

      <div className="app-wrapper">
        {/* Header */}
        <header className="app-header">
          <div className="app-logo">🧠</div>
          <h1 className="app-title">GutMind Insights</h1>
          <p className="app-subtitle">Track your gut–brain health every day</p>
        </header>

        {/* Daily Log Card */}
        <div className="card">
          <div className="card-header">
            <span className="card-icon">📋</span>
            <span className="card-title">Today&apos;s Log</span>
          </div>

          {/* Meal */}
          <div className="field">
            <div className="field-label">
              <span>Meal Type</span>
            </div>
            <select
              className="styled-select"
              value={form.meal}
              onChange={e => setForm({ ...form, meal: e.target.value })}
            >
              {MEAL_OPTIONS.map(o => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </div>

          {/* Mood */}
          <div className="field">
            <div className="field-label">
              <span>Mood</span>
              <span className="field-value-badge">{MOOD_EMOJIS[form.mood - 1]} {form.mood}/5</span>
            </div>
            <div className="emoji-scale">
              {MOOD_EMOJIS.map((e, i) => (
                <span
                  key={i}
                  className={form.mood === i + 1 ? "active" : ""}
                  onClick={() => setForm({ ...form, mood: i + 1 })}
                >
                  {e}
                </span>
              ))}
            </div>
            <input
              type="range"
              className="styled-range"
              min={1} max={5}
              value={form.mood}
              onChange={e => setForm({ ...form, mood: Number(e.target.value) })}
            />
          </div>

          {/* Sleep */}
          <div className="field">
            <div className="field-label">
              <span>😴 Sleep (hours)</span>
              <span className="field-value-badge">{form.sleep}h</span>
            </div>
            <input
              type="number"
              className="styled-input"
              min={0} max={24} step={0.5}
              value={form.sleep}
              onChange={e => setForm({ ...form, sleep: Number(e.target.value) })}
            />
          </div>

          {/* Energy */}
          <div className="field">
            <div className="field-label">
              <span>Energy</span>
              <span className="field-value-badge">{ENERGY_EMOJIS[form.energy - 1]} {form.energy}/5</span>
            </div>
            <div className="emoji-scale">
              {ENERGY_EMOJIS.map((e, i) => (
                <span
                  key={i}
                  className={form.energy === i + 1 ? "active" : ""}
                  onClick={() => setForm({ ...form, energy: i + 1 })}
                >
                  {e}
                </span>
              ))}
            </div>
            <input
              type="range"
              className="styled-range"
              min={1} max={5}
              value={form.energy}
              onChange={e => setForm({ ...form, energy: Number(e.target.value) })}
            />
          </div>

          <div className="divider" />

          <div className="btn-row">
            <button className="btn btn-primary" onClick={handleSave} disabled={saving}>
              {saving ? <><div className="spinner" />Saving…</> : <>💾 Save Log</>}
            </button>
            <button className="btn btn-secondary" onClick={handleInsight} disabled={analyzing}>
              {analyzing ? <><div className="spinner" />Analyzing…</> : <>✨ Get Insight</>}
            </button>
          </div>
        </div>

        {/* Insight Card */}
        {(insight || tip) && (
          <div className="card insight-card">
            <div className="card-header">
              <span className="card-icon">🔬</span>
              <span className="card-title">Your Health Insight</span>
            </div>

            {insight && (
              <div className="insight-section">
                <div className="insight-section-label">
                  <span>🧠</span> Insight
                </div>
                <p className="insight-section-text">{insight}</p>
              </div>
            )}

            {tip && (
              <div className="insight-section">
                <div className="insight-section-label">
                  <span>💡</span> Today&apos;s Tip
                </div>
                <p className="insight-section-text">{tip}</p>
              </div>
            )}
          </div>
        )}
      </div>
    </>
  );
}
