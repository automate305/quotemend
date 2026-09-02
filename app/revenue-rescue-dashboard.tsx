"use client";

import { useMemo, useState } from "react";
import { GoogleSheetImportDialog } from "@/components/google-sheet-import-dialog";
import { MessagesDrawer } from "@/components/messages-drawer";
import {
  DispositionDialog,
  PilotBaselineDialog,
  PilotReportDialog,
} from "@/components/pilot-measurement-dialogs";
import type {
  ApprovalAuditSummary,
  ConversationMessage,
  DashboardEstimate,
  PilotBaseline,
  PilotMetrics,
  PilotOutcome,
} from "@/lib/types";

const demoEstimates: DashboardEstimate[] = [
  { id: "demo-1", customerName: "Maria Gonzalez", initials: "MG", jobType: "4-ton heat pump replacement", amount: 14250, age: 2, signal: "Reopened estimate 3× last night", priority: "Hot", accent: "coral", followUpSentAt: null, outcome: null },
  { id: "demo-2", customerName: "Derek Thompson", initials: "DT", jobType: "Ductless mini-split · 3 zones", amount: 11800, age: 5, signal: "Asked about financing", priority: "Hot", accent: "violet", followUpSentAt: null, outcome: null },
  { id: "demo-3", customerName: "Nina Patel", initials: "NP", jobType: "Air handler + duct repair", amount: 6950, age: 8, signal: "No follow-up since estimate", priority: "Warm", accent: "blue", followUpSentAt: null, outcome: null },
  { id: "demo-4", customerName: "James Whitaker", initials: "JW", jobType: "High-efficiency AC replacement", amount: 9800, age: 12, signal: "Price objection on call", priority: "Watch", accent: "sand", followUpSentAt: null, outcome: null },
];

const demoConversationMessages: ConversationMessage[] = [
  { id: "demo-message-1", estimateId: "demo-1", customerName: "Maria Gonzalez", direction: "outbound", body: "Hi Maria — just checking whether you had any questions about the heat pump estimate or financing options.", status: "delivered", sentAt: "2026-08-31T13:30:00.000Z" },
  { id: "demo-message-2", estimateId: "demo-1", customerName: "Maria Gonzalez", direction: "inbound", body: "Could we schedule the install for Thursday morning?", status: "received", sentAt: "2026-08-31T14:14:00.000Z" },
  { id: "demo-message-3", estimateId: "demo-2", customerName: "Derek Thompson", direction: "outbound", body: "Hi Derek — happy to walk through the three-zone system and payment options whenever it is helpful.", status: "delivered", sentAt: "2026-08-31T11:30:00.000Z" },
  { id: "demo-message-4", estimateId: "demo-2", customerName: "Derek Thompson", direction: "inbound", body: "Can you send the financing options?", status: "received", sentAt: "2026-08-31T12:02:00.000Z" },
  { id: "demo-message-5", estimateId: "demo-3", customerName: "Nina Patel", direction: "inbound", body: "Would Tuesday morning work?", status: "received", sentAt: "2026-08-31T10:48:00.000Z" },
];

type RevenueRescueDashboardProps = {
  initialEstimates?: DashboardEstimate[];
  initialBaseline?: PilotBaseline | null;
  initialMetrics?: PilotMetrics;
  initialApprovalEvents?: ApprovalAuditSummary[];
  initialConversationMessages?: ConversationMessage[];
  pilotMode?: boolean;
  smsConfigured?: boolean;
  userName?: string;
  workspaceName?: string;
};

const emptyPilotMetrics: PilotMetrics = {
  totalImportedEstimates: 0,
  contactedEstimates: 0,
  messagesSent: 0,
  customerReplies: 0,
  recoveredEstimateCount: 0,
  recoveredRevenue: 0,
  recoveredGrossProfit: 0,
  expectedWinsAtBaseline: 0,
  winsAboveBaseline: 0,
  optOutRatePercent: 0,
  averageTimeToFirstFollowUpHours: null,
  ownerMinutesPerRecoveredJob: null,
  approvalEditRatePercent: 0,
  approvalDecisionCount: 0,
};

function formatCurrency(value: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(value);
}

function buildFollowUpMessage(estimate: DashboardEstimate, userName: string, workspaceName: string): string {
  const firstName = estimate.customerName.split(" ")[0];
  return `Hi ${firstName} — ${userName} from ${workspaceName} here. I wanted to make sure you had everything you need on the ${estimate.jobType.toLowerCase()} estimate. Happy to answer a question or walk through financing options. Want me to give you a quick call today?`;
}

export function RevenueRescueDashboard({
  initialEstimates,
  initialBaseline = null,
  initialMetrics = emptyPilotMetrics,
  initialApprovalEvents = [],
  initialConversationMessages,
  pilotMode = false,
  smsConfigured = false,
  userName = "Camilo",
  workspaceName = "Cool Miami Air",
}: RevenueRescueDashboardProps = {}) {
  const [estimates, setEstimates] = useState<DashboardEstimate[]>(initialEstimates ?? demoEstimates);
  const [activeFilter, setActiveFilter] = useState("All");
  const [completedEstimateIds, setCompletedEstimateIds] = useState<string[]>([]);
  const [selectedEstimate, setSelectedEstimate] = useState<DashboardEstimate | null>(null);
  const [messageBody, setMessageBody] = useState("");
  const [originalMessageBody, setOriginalMessageBody] = useState("");
  const [reviewStartedAt, setReviewStartedAt] = useState("");
  const [baseline, setBaseline] = useState<PilotBaseline | null>(initialBaseline);
  const [metrics, setMetrics] = useState<PilotMetrics>(initialMetrics);
  const [approvalEvents, setApprovalEvents] = useState<ApprovalAuditSummary[]>(initialApprovalEvents);
  const [conversationMessages, setConversationMessages] = useState<ConversationMessage[]>(initialConversationMessages ?? demoConversationMessages);
  const [dispositionEstimate, setDispositionEstimate] = useState<DashboardEstimate | null>(null);
  const [isBaselineOpen, setIsBaselineOpen] = useState(false);
  const [isPilotReportOpen, setIsPilotReportOpen] = useState(false);
  const [isReplyPanelOpen, setIsReplyPanelOpen] = useState(false);
  const [isSheetImportOpen, setIsSheetImportOpen] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [notice, setNotice] = useState("");
  const [activeNavigation, setActiveNavigation] = useState("command-center");

  const visibleEstimates = useMemo(
    () => estimates.filter((estimate) => (activeFilter === "All" || estimate.priority === activeFilter) && !completedEstimateIds.includes(estimate.id)),
    [activeFilter, completedEstimateIds, estimates],
  );

  const totalPipeline = useMemo(() => estimates.reduce((total, estimate) => total + estimate.amount, 0), [estimates]);
  const recoverablePipeline = useMemo(
    () => estimates.filter((estimate) => estimate.priority !== "Watch").reduce((total, estimate) => total + estimate.amount, 0),
    [estimates],
  );
  const recoverablePercent = totalPipeline > 0 ? Math.round((recoverablePipeline / totalPipeline) * 100) : 0;

  function showNotice(message: string) {
    setNotice(message);
    window.setTimeout(() => setNotice(""), 3200);
  }

  function openFollowUp(estimate: DashboardEstimate) {
    const generatedMessage = buildFollowUpMessage(estimate, userName, workspaceName);
    setSelectedEstimate(estimate);
    setMessageBody(generatedMessage);
    setOriginalMessageBody(generatedMessage);
    setReviewStartedAt(new Date().toISOString());
  }

  function navigateTo(destination: "command-center" | "estimates" | "conversations" | "wins" | "settings") {
    setActiveNavigation(destination);
    if (destination === "conversations") {
      setIsReplyPanelOpen(true);
      return;
    }
    if (destination === "wins") {
      if (pilotMode) setIsPilotReportOpen(true);
      else document.getElementById("wins")?.scrollIntoView({ behavior: "auto", block: "center" });
      return;
    }
    if (destination === "settings") {
      if (pilotMode) setIsBaselineOpen(true);
      else showNotice("Pilot settings are available after sign-in");
      return;
    }
    document.getElementById(destination)?.scrollIntoView({ behavior: "auto", block: "start" });
  }

  async function approveFollowUp(estimate: DashboardEstimate) {
    if (!pilotMode) {
      setCompletedEstimateIds((currentIds) => [...currentIds, estimate.id]);
      setSelectedEstimate(null);
      showNotice(`Follow-up approved for ${estimate.customerName}`);
      return;
    }

    setIsSending(true);
    try {
      const response = await fetch("/api/follow-ups/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          estimateId: estimate.id,
          body: messageBody,
          originalBody: originalMessageBody,
          reviewStartedAt,
        }),
      });
      const payload = await response.json() as {
        error?: string;
        status?: string;
        sentAt?: string;
        metrics?: PilotMetrics;
        approvalEvent?: ApprovalAuditSummary;
        message?: ConversationMessage;
      };
      if (!response.ok) throw new Error(payload.error || "The follow-up could not be sent.");

      setEstimates((currentEstimates) => currentEstimates.map((currentEstimate) => currentEstimate.id === estimate.id
        ? { ...currentEstimate, followUpSentAt: payload.sentAt ?? new Date().toISOString() }
        : currentEstimate));
      if (payload.metrics) setMetrics(payload.metrics);
      if (payload.approvalEvent) setApprovalEvents((currentEvents) => [payload.approvalEvent!, ...currentEvents].slice(0, 8));
      if (payload.message) setConversationMessages((currentMessages) => [payload.message!, ...currentMessages]);
      setSelectedEstimate(null);
      showNotice(`SMS ${payload.status ?? "queued"} for ${estimate.customerName}`);
    } catch (error) {
      showNotice(error instanceof Error ? error.message : "The follow-up could not be sent.");
    } finally {
      setIsSending(false);
    }
  }

  async function sendConversationMessage(estimateId: string, body: string) {
    if (!pilotMode) {
      const customerName = estimates.find((estimate) => estimate.id === estimateId)?.customerName ?? "Customer";
      setConversationMessages((currentMessages) => [{
        id: `demo-message-${currentMessages.length + 1}`,
        estimateId,
        customerName,
        direction: "outbound",
        body,
        status: "queued",
        sentAt: new Date().toISOString(),
      }, ...currentMessages]);
      showNotice(`Reply queued for ${customerName}`);
      return;
    }

    const response = await fetch("/api/follow-ups/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        estimateId,
        body,
        originalBody: body,
        reviewStartedAt: new Date().toISOString(),
      }),
    });
    const payload = await response.json() as {
      error?: string;
      metrics?: PilotMetrics;
      approvalEvent?: ApprovalAuditSummary;
      message?: ConversationMessage;
      sentAt?: string;
    };
    if (!response.ok || !payload.message) throw new Error(payload.error || "The message could not be sent.");

    setConversationMessages((currentMessages) => [payload.message!, ...currentMessages]);
    if (payload.metrics) setMetrics(payload.metrics);
    if (payload.approvalEvent) setApprovalEvents((currentEvents) => [payload.approvalEvent!, ...currentEvents].slice(0, 8));
    setEstimates((currentEstimates) => currentEstimates.map((estimate) => estimate.id === estimateId
      ? { ...estimate, followUpSentAt: payload.sentAt ?? new Date().toISOString() }
      : estimate));
    showNotice("Reply sent and recorded");
  }

  async function recordApprovalDecision(action: "saved" | "rejected") {
    if (!selectedEstimate || !pilotMode) {
      setSelectedEstimate(null);
      return;
    }

    setIsSending(true);
    try {
      const response = await fetch("/api/follow-ups/approval-events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          estimateId: selectedEstimate.id,
          action,
          originalBody: originalMessageBody,
          finalBody: messageBody,
          reviewStartedAt,
        }),
      });
      const payload = await response.json() as {
        error?: string;
        metrics?: PilotMetrics;
        approvalEvent?: ApprovalAuditSummary;
      };
      if (!response.ok) throw new Error(payload.error || "The decision could not be recorded.");

      if (payload.metrics) setMetrics(payload.metrics);
      if (payload.approvalEvent) setApprovalEvents((currentEvents) => [payload.approvalEvent!, ...currentEvents].slice(0, 8));
      setSelectedEstimate(null);
      showNotice(action === "rejected" ? "Draft rejected and recorded" : "Draft saved with its edit history");
    } catch (error) {
      showNotice(error instanceof Error ? error.message : "The decision could not be recorded.");
    } finally {
      setIsSending(false);
    }
  }

  function saveDisposition(outcome: PilotOutcome, updatedMetrics: PilotMetrics, attributed: boolean) {
    if (!dispositionEstimate) return;
    const dispositionEstimateId = dispositionEstimate.id;
    setMetrics(updatedMetrics);
    setEstimates((currentEstimates) => outcome === "won" || outcome === "lost"
      ? currentEstimates.filter((estimate) => estimate.id !== dispositionEstimateId)
      : currentEstimates.map((estimate) => estimate.id === dispositionEstimateId ? { ...estimate, outcome } : estimate));
    showNotice(outcome === "won"
      ? attributed ? "Recovered win attributed to QuoteMend" : "Win saved without QuoteMend attribution"
      : `Estimate marked ${outcome}`);
  }

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <div className="brand-lockup"><span className="brand-mark">Q</span><span>quotemend</span></div>
        <nav className="primary-nav" aria-label="Primary navigation">
          <button className={`nav-link ${activeNavigation === "command-center" ? "active" : ""}`} onClick={() => navigateTo("command-center")}><span className="nav-icon">⌁</span><span>Command center</span></button>
          <button className={`nav-link ${activeNavigation === "estimates" ? "active" : ""}`} onClick={() => navigateTo("estimates")}><span className="nav-icon">□</span><span>Estimates</span><span className="nav-count">{estimates.length}</span></button>
          <button className={`nav-link ${activeNavigation === "conversations" ? "active" : ""}`} onClick={() => navigateTo("conversations")}><span className="nav-icon">◌</span><span>Conversations</span><span className="nav-count">{conversationMessages.length}</span></button>
          <button className={`nav-link ${activeNavigation === "wins" ? "active" : ""}`} onClick={() => navigateTo("wins")}><span className="nav-icon">↗</span><span>Recovered wins</span></button>
        </nav>
        <div className="sidebar-section">
          <p className="section-label">CONNECTED SOURCE</p>
          <div className="integration-card">
            <span className={`integration-logo ${pilotMode ? "sheets" : ""}`}>{pilotMode ? "GS" : "ST"}</span>
            <span><strong>{pilotMode ? "Google Sheets" : "ServiceTitan"}</strong><small><i /> {pilotMode ? "Private OAuth connection" : "Synced 2 min ago"}</small></span>
            <button aria-label={`${pilotMode ? "Google Sheets" : "ServiceTitan"} settings`} onClick={() => pilotMode && setIsSheetImportOpen(true)}>•••</button>
          </div>
        </div>
        <div className="sidebar-footer">
          <button className="nav-link account-row"><span className="avatar dark">{userName.slice(0, 2).toUpperCase()}</span><span><strong>{workspaceName}</strong><small>Owner workspace</small></span><span className="account-chevron">⌄</span></button>
          <button className={`nav-link ${activeNavigation === "settings" ? "active" : ""}`} onClick={() => navigateTo("settings")}><span className="nav-icon">⚙</span><span>Settings</span></button>
        </div>
      </aside>

      <section className="workspace" id="command-center">
        <header className="topbar">
          <div><p className="eyebrow">TODAY&apos;S REVENUE RESCUE</p><h1>Good morning, {userName.split(" ")[0]}.</h1><p>Here’s the money that needs your attention today.</p></div>
          <div className="topbar-actions"><button className="icon-button" aria-label="Open customer messages" onClick={() => navigateTo("conversations")}>◌<span /></button>{pilotMode ? <button className="primary-button" onClick={() => setIsSheetImportOpen(true)}>Sync Google Sheet <span>→</span></button> : <button className="primary-button" onClick={() => navigateTo("conversations")}>Review 3 replies <span>→</span></button>}</div>
        </header>

        <div className="content-grid">
          <section className="main-column">
            <div className="revenue-banner">
              <div><p className="eyebrow">RECOVERABLE PIPELINE</p><div className="revenue-value">{formatCurrency(pilotMode ? recoverablePipeline : 42800)} <span>likely to close</span></div><p className="summary-copy">Across {pilotMode ? estimates.length : 12} open estimates worth <strong>{formatCurrency(pilotMode ? totalPipeline : 128450)}</strong></p></div>
              <div className="pipeline-visual" aria-label={`${pilotMode ? recoverablePercent : 33} percent of open pipeline is likely recoverable`}><div className="pipeline-stacks" aria-hidden="true"><span /><span /><span /><span /><span /></div><div className="pipeline-label"><strong>{pilotMode ? recoverablePercent : 33}%</strong><span>recoverable</span></div></div>
            </div>

            <div className="queue-header" id="estimates">
              <div><h2>Revenue rescue queue</h2><p>Ranked by buying intent, job value, and time sensitivity.</p></div>
              <div className="filter-group" aria-label="Filter estimates">
                {["All", "Hot", "Warm"].map((filter) => <button className={activeFilter === filter ? "active" : ""} key={filter} onClick={() => setActiveFilter(filter)}>{filter}</button>)}
              </div>
            </div>

            <div className="estimate-list">
              {visibleEstimates.map((estimate) => (
                <article className="estimate-card" key={estimate.id}>
                  <div className={`avatar ${estimate.accent}`}>{estimate.initials}</div>
                  <div className="estimate-main"><div className="estimate-title-row"><h3>{estimate.customerName}</h3><span className={`priority ${estimate.priority.toLowerCase()}`}>{estimate.priority}</span></div><p>{estimate.jobType}</p><span className="buying-signal">↗ {estimate.signal}</span></div>
                  <div className="estimate-value"><strong>{formatCurrency(estimate.amount)}</strong><span>{estimate.age} days open</span></div>
                  <button className="approve-button" onClick={() => estimate.followUpSentAt && pilotMode ? setDispositionEstimate(estimate) : openFollowUp(estimate)}>{estimate.followUpSentAt && pilotMode ? "Record outcome" : "Review follow-up"} <span>→</span></button>
                </article>
              ))}
              {visibleEstimates.length === 0 && <div className="empty-state"><span>✓</span><h3>This queue is clear.</h3><p>QuoteMend will keep watching for the next opportunity.</p></div>}
            </div>
          </section>

          <aside className="insights-column">
            <section className="autopilot-card">
              <div className="card-heading-row"><span className="autopilot-icon">✦</span><div><h2>{pilotMode ? "Owner-approved follow-up" : "Autopilot ran overnight"}</h2><p>{pilotMode ? "Google Sheet → prioritized queue → SMS" : "While you were off the clock"}</p></div><span className="live-pill">{pilotMode ? (smsConfigured ? "SMS READY" : "SETUP") : "LIVE"}</span></div>
              <div className="autopilot-stats"><div><strong>{pilotMode ? metrics.messagesSent : 8}</strong><span>follow-ups sent</span></div><div><strong>{pilotMode ? metrics.customerReplies : 3}</strong><span>customers replied</span></div><div className="booked"><strong>{pilotMode ? formatCurrency(metrics.recoveredRevenue) : "$14.2k"}</strong><span>booked revenue</span></div></div>
              <div className="activity-feed">
                {pilotMode ? <>
                  <div className="activity-item"><span className="activity-mark win">✓</span><div><strong>{estimates.length} estimates ready</strong><p>Synced from your private Google Sheet</p></div><time>NOW</time></div>
                  <div className="activity-item"><span className="activity-mark reply">↗</span><div><strong>Approval mode is on</strong><p>No message sends without your review</p></div><time>SAFE</time></div>
                  <div className="activity-item"><span className="activity-mark sent">→</span><div><strong>{smsConfigured ? "Twilio is connected" : "Twilio setup remains"}</strong><p>{smsConfigured ? "Quiet hours and opt-outs enforced" : "Add SMS variables before sending"}</p></div><time>{smsConfigured ? "LIVE" : "NEXT"}</time></div>
                </> : <>
                  <div className="activity-item"><span className="activity-mark win">✓</span><div><strong>Gonzalez install booked</strong><p>$8,750 · Thursday at 8:00 AM</p></div><time>6:14a</time></div>
                  <div className="activity-item"><span className="activity-mark reply">↩</span><div><strong>Thompson replied</strong><p>“Can you send the financing options?”</p></div><time>7:02a</time></div>
                  <div className="activity-item"><span className="activity-mark sent">→</span><div><strong>6 check-ins sent</strong><p>Personalized to each estimate</p></div><time>7:30a</time></div>
                </>}
              </div>
              <button className="text-button" onClick={() => pilotMode ? setIsPilotReportOpen(true) : setIsReplyPanelOpen(true)}>{pilotMode ? "Open 30-day pilot report" : "See everything QuoteMend did"} <span>→</span></button>
            </section>

            {pilotMode ? <section className="impact-card pilot-impact-card" id="wins">
              <p className="eyebrow">PILOT PROOF</p><h2>{baseline ? "Attributed impact, not vanity metrics." : "Set a baseline to prove lift."}</h2><div className="impact-amount">{formatCurrency(metrics.recoveredGrossProfit)}</div><p className="impact-subtitle">gross profit from {metrics.recoveredEstimateCount} recovered estimates</p><div className="proof-grid"><span><strong>{metrics.winsAboveBaseline}</strong>wins above baseline</span><span><strong>{metrics.optOutRatePercent}%</strong>opt-out rate</span></div><div className="roi-row"><span>Owner time / recovered job</span><strong>{metrics.ownerMinutesPerRecoveredJob === null ? "—" : `${metrics.ownerMinutesPerRecoveredJob}m`}</strong></div><button className="text-button" onClick={() => baseline ? setIsPilotReportOpen(true) : setIsBaselineOpen(true)}>{baseline ? "View measurement report" : "Set pilot baseline"} <span>→</span></button>
            </section> : <section className="impact-card" id="wins">
              <p className="eyebrow">THIS MONTH</p><h2>Follow-up is paying for itself.</h2><div className="impact-amount">$38,650</div><p className="impact-subtitle">revenue recovered from 7 estimates</p><div className="impact-bar"><span /></div><div className="impact-labels"><span>Goal: $50k</span><strong>77%</strong></div><div className="roi-row"><span>Estimated ROI</span><strong>96×</strong></div>
            </section>}
            <blockquote>“It doesn’t give me more reports. It gives me the three things I need to do before my first call.”<cite>— Designed for the owner still running jobs</cite></blockquote>
          </aside>
        </div>
      </section>
      {selectedEstimate && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setSelectedEstimate(null);
        }}>
          <section className="review-modal" role="dialog" aria-modal="true" aria-labelledby="review-title">
            <div className="modal-header"><div><p className="eyebrow">FOLLOW-UP READY</p><h2 id="review-title">A personal nudge for {selectedEstimate.customerName.split(" ")[0]}</h2></div><button className="close-button" onClick={() => setSelectedEstimate(null)} aria-label="Close follow-up review">×</button></div>
            <div className="customer-context"><span className={`avatar ${selectedEstimate.accent}`}>{selectedEstimate.initials}</span><div><strong>{selectedEstimate.customerName}</strong><p>{selectedEstimate.jobType}</p></div><strong>{formatCurrency(selectedEstimate.amount)}</strong></div>
            <label className="message-label" htmlFor="follow-up-message">TEXT MESSAGE · SENDS FROM YOUR BUSINESS NUMBER</label>
            <textarea id="follow-up-message" value={messageBody} onChange={(event) => setMessageBody(event.target.value)} />
            <div className="reason-row"><span>✦</span><p><strong>Why now:</strong> {selectedEstimate.signal}. A helpful check-in is more likely to convert than a discount.</p></div>
            <div className="sequence-row"><span><i>Now</i> Personal check-in</span><b>→</b><span><i>+3 days</i> Financing reminder</span><b>→</b><span><i>+7 days</i> Last gentle nudge</span></div>
            <div className="modal-actions">{pilotMode ? <button className="danger-text-button" disabled={isSending} onClick={() => recordApprovalDecision("rejected")}>Reject draft</button> : null}<button className="secondary-button" disabled={isSending} onClick={() => pilotMode ? recordApprovalDecision("saved") : setSelectedEstimate(null)}>Save for later</button><button className="primary-button" disabled={isSending} onClick={() => approveFollowUp(selectedEstimate)}>{isSending ? "Saving…" : pilotMode ? "Approve & send" : "Approve & queue"} <span>→</span></button></div>
          </section>
        </div>
      )}
      {isReplyPanelOpen ? <MessagesDrawer messages={conversationMessages} onClose={() => {
        setIsReplyPanelOpen(false);
        setActiveNavigation("command-center");
      }} onSendMessage={sendConversationMessage} /> : null}
      <GoogleSheetImportDialog
        isOpen={isSheetImportOpen}
        onClose={() => setIsSheetImportOpen(false)}
        onImported={(importedEstimates, message, updatedMetrics) => {
          setEstimates(importedEstimates);
          setCompletedEstimateIds([]);
          if (updatedMetrics) setMetrics(updatedMetrics);
          showNotice(message);
        }}
      />
      {isBaselineOpen ? <PilotBaselineDialog
        baseline={baseline}
        onClose={() => setIsBaselineOpen(false)}
        onSaved={(savedBaseline, updatedMetrics) => {
          setBaseline(savedBaseline);
          setMetrics(updatedMetrics);
          showNotice("Pilot baseline saved");
        }}
      /> : null}
      {dispositionEstimate ? <DispositionDialog
        estimate={dispositionEstimate}
        baseline={baseline}
        onClose={() => setDispositionEstimate(null)}
        onSaved={saveDisposition}
      /> : null}
      <PilotReportDialog
        isOpen={isPilotReportOpen}
        baseline={baseline}
        metrics={metrics}
        approvalEvents={approvalEvents}
        onClose={() => setIsPilotReportOpen(false)}
        onEditBaseline={() => {
          setIsPilotReportOpen(false);
          setIsBaselineOpen(true);
        }}
      />
      {notice && <div className="toast" role="status"><span>✓</span>{notice}</div>}
    </main>
  );
}
