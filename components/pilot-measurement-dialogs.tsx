"use client";

import { useState } from "react";
import type {
  ApprovalAuditSummary,
  DashboardEstimate,
  PilotBaseline,
  PilotMetrics,
  PilotOutcome,
} from "@/lib/types";

function formatCurrency(value: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(value);
}

function todayAsDateInput(): string {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

export function PilotBaselineDialog({
  baseline,
  onClose,
  onSaved,
}: {
  baseline: PilotBaseline | null;
  onClose: () => void;
  onSaved: (baseline: PilotBaseline, metrics: PilotMetrics) => void;
}) {
  const [closeRate, setCloseRate] = useState(String(baseline?.baselineCloseRatePercent ?? 20));
  const [grossMargin, setGrossMargin] = useState(String(baseline?.defaultGrossMarginPercent ?? 40));
  const [pilotStartedAt, setPilotStartedAt] = useState(baseline?.pilotStartedAt.slice(0, 10) ?? todayAsDateInput);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");

  async function saveBaseline() {
    setIsSaving(true);
    setError("");
    try {
      const response = await fetch("/api/pilot/baseline", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          baselineCloseRatePercent: Number(closeRate),
          defaultGrossMarginPercent: Number(grossMargin),
          pilotStartedAt,
        }),
      });
      const payload = await response.json() as { baseline?: PilotBaseline; metrics?: PilotMetrics; error?: string };
      if (!response.ok || !payload.baseline || !payload.metrics) {
        throw new Error(payload.error || "The baseline could not be saved.");
      }
      onSaved(payload.baseline, payload.metrics);
      onClose();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "The baseline could not be saved.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section className="review-modal measurement-modal" role="dialog" aria-modal="true" aria-labelledby="baseline-title">
        <div className="modal-header"><div><p className="eyebrow">PILOT BASELINE</p><h2 id="baseline-title">Define what “incremental” means.</h2></div><button className="close-button" onClick={onClose} aria-label="Close baseline settings">×</button></div>
        <p className="modal-intro">Use the shop’s historical estimate close rate and typical gross margin. QuoteMend will compare attributed wins against that starting point.</p>
        <div className="measurement-form">
          <label>Historical estimate close rate <span>%</span><input type="number" min="0" max="100" step="0.1" value={closeRate} onChange={(event) => setCloseRate(event.target.value)} /></label>
          <label>Typical gross margin <span>%</span><input type="number" min="0" max="100" step="0.1" value={grossMargin} onChange={(event) => setGrossMargin(event.target.value)} /></label>
          <label>Pilot start date<input type="date" value={pilotStartedAt} onChange={(event) => setPilotStartedAt(event.target.value)} /></label>
        </div>
        {error ? <p className="form-error">{error}</p> : null}
        <div className="modal-actions"><button className="secondary-button" onClick={onClose}>Cancel</button><button className="primary-button" disabled={isSaving} onClick={saveBaseline}>{isSaving ? "Saving…" : "Save pilot baseline"} <span>→</span></button></div>
      </section>
    </div>
  );
}

export function DispositionDialog({
  estimate,
  baseline,
  onClose,
  onSaved,
}: {
  estimate: DashboardEstimate;
  baseline: PilotBaseline | null;
  onClose: () => void;
  onSaved: (outcome: PilotOutcome, metrics: PilotMetrics, attributed: boolean) => void;
}) {
  const [outcome, setOutcome] = useState<PilotOutcome>(estimate.outcome ?? "won");
  const [recoveredRevenue, setRecoveredRevenue] = useState(String(estimate.amount));
  const [grossMargin, setGrossMargin] = useState(String(baseline?.defaultGrossMarginPercent ?? 40));
  const [notes, setNotes] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");

  const activeEstimate = estimate;

  async function saveDisposition() {
    setIsSaving(true);
    setError("");
    try {
      const response = await fetch("/api/dispositions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          estimateId: activeEstimate.id,
          outcome,
          recoveredRevenue: outcome === "won" ? Number(recoveredRevenue) : undefined,
          grossMarginPercent: outcome === "won" ? Number(grossMargin) : undefined,
          notes: notes || undefined,
        }),
      });
      const payload = await response.json() as {
        disposition?: { attributedToQuoteMend: boolean };
        metrics?: PilotMetrics;
        error?: string;
      };
      if (!response.ok || !payload.disposition || !payload.metrics) {
        throw new Error(payload.error || "The outcome could not be saved.");
      }
      onSaved(outcome, payload.metrics, payload.disposition.attributedToQuoteMend);
      onClose();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "The outcome could not be saved.");
    } finally {
      setIsSaving(false);
    }
  }

  const outcomes: Array<{ value: PilotOutcome; label: string }> = [
    { value: "won", label: "Won" },
    { value: "lost", label: "Lost" },
    { value: "pending", label: "Pending" },
    { value: "deferred", label: "Deferred" },
    { value: "unreachable", label: "Unreachable" },
  ];

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section className="review-modal measurement-modal" role="dialog" aria-modal="true" aria-labelledby="disposition-title">
        <div className="modal-header"><div><p className="eyebrow">RECORD OUTCOME</p><h2 id="disposition-title">What happened with {estimate.customerName}?</h2></div><button className="close-button" onClick={onClose} aria-label="Close outcome form">×</button></div>
        <div className="outcome-options" aria-label="Estimate outcome">
          {outcomes.map((option) => <button className={outcome === option.value ? "active" : ""} key={option.value} onClick={() => setOutcome(option.value)}>{option.label}</button>)}
        </div>
        {outcome === "won" ? <div className="measurement-form two-column">
          <label>Booked revenue <span>$</span><input type="number" min="0" step="1" value={recoveredRevenue} onChange={(event) => setRecoveredRevenue(event.target.value)} /></label>
          <label>Gross margin <span>%</span><input type="number" min="0" max="100" step="0.1" value={grossMargin} onChange={(event) => setGrossMargin(event.target.value)} /></label>
        </div> : null}
        <label className="notes-field">Notes <span>optional</span><textarea value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="What moved the decision?" /></label>
        {error ? <p className="form-error">{error}</p> : null}
        <div className="modal-actions"><button className="secondary-button" onClick={onClose}>Cancel</button><button className="primary-button" disabled={isSaving} onClick={saveDisposition}>{isSaving ? "Saving…" : "Save outcome"} <span>→</span></button></div>
      </section>
    </div>
  );
}

export function PilotReportDialog({
  isOpen,
  baseline,
  metrics,
  approvalEvents,
  onClose,
  onEditBaseline,
}: {
  isOpen: boolean;
  baseline: PilotBaseline | null;
  metrics: PilotMetrics;
  approvalEvents: ApprovalAuditSummary[];
  onClose: () => void;
  onEditBaseline: () => void;
}) {
  if (!isOpen) return null;

  const metricCards = [
    [formatCurrency(metrics.recoveredGrossProfit), "attributed gross profit"],
    [String(metrics.recoveredEstimateCount), "recovered estimates"],
    [metrics.averageTimeToFirstFollowUpHours === null ? "—" : `${metrics.averageTimeToFirstFollowUpHours}h`, "time to first follow-up"],
    [`${metrics.optOutRatePercent}%`, "SMS opt-out rate"],
    [metrics.ownerMinutesPerRecoveredJob === null ? "—" : `${metrics.ownerMinutesPerRecoveredJob}m`, "owner time per recovered job"],
    [`${metrics.approvalEditRatePercent}%`, "approved drafts edited"],
  ];

  return (
    <div className="drawer-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <aside className="reply-drawer pilot-report" role="dialog" aria-modal="true" aria-labelledby="pilot-report-title">
        <div className="modal-header"><div><p className="eyebrow">30-DAY PILOT PROOF</p><h2 id="pilot-report-title">Revenue QuoteMend can defend.</h2></div><button className="close-button" onClick={onClose} aria-label="Close pilot report">×</button></div>
        {!baseline ? <div className="baseline-callout"><strong>Set the shop’s baseline first.</strong><p>We need the historical close rate and gross margin to calculate incremental impact.</p><button onClick={onEditBaseline}>Set pilot baseline →</button></div> : <div className="baseline-summary"><span>Baseline close rate <strong>{baseline.baselineCloseRatePercent}%</strong></span><span>Gross margin <strong>{baseline.defaultGrossMarginPercent}%</strong></span><button onClick={onEditBaseline}>Edit</button></div>}
        <div className="report-hero"><p>ATTRIBUTED GROSS PROFIT</p><strong>{formatCurrency(metrics.recoveredGrossProfit)}</strong><span>{formatCurrency(metrics.recoveredRevenue)} recovered revenue · {metrics.winsAboveBaseline} wins above baseline expectation</span></div>
        <div className="report-metrics">{metricCards.map(([value, label]) => <div key={label}><strong>{value}</strong><span>{label}</span></div>)}</div>
        <section className="audit-section"><div><h3>Owner approval audit</h3><span>{metrics.approvalDecisionCount} decisions recorded</span></div>{approvalEvents.length === 0 ? <p className="audit-empty">Owner edits, approvals, saves, and rejections will appear here.</p> : <div className="audit-list">{approvalEvents.map((event) => <article key={event.id}><span className={`audit-action ${event.action}`}>{event.action.slice(0, 1).toUpperCase()}</span><div><strong>{event.customerName}</strong><p>{event.action} · {event.characterChanges > 0 ? `${event.characterChanges} character edits` : "sent as written"}</p></div><time>{event.reviewDurationSeconds < 60 ? "<1m" : `${Math.round(event.reviewDurationSeconds / 60)}m`}</time></article>)}</div>}</section>
        <p className="attribution-note">A win is attributed only when a QuoteMend outbound message was sent before the owner recorded the estimate as won.</p>
      </aside>
    </div>
  );
}
