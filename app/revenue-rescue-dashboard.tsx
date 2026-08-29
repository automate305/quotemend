"use client";

import { useMemo, useState } from "react";

type Estimate = {
  id: number;
  customerName: string;
  initials: string;
  jobType: string;
  amount: number;
  age: number;
  signal: string;
  priority: "Hot" | "Warm" | "Watch";
  accent: string;
};

const estimates: Estimate[] = [
  { id: 1, customerName: "Maria Gonzalez", initials: "MG", jobType: "4-ton heat pump replacement", amount: 14250, age: 2, signal: "Reopened estimate 3× last night", priority: "Hot", accent: "coral" },
  { id: 2, customerName: "Derek Thompson", initials: "DT", jobType: "Ductless mini-split · 3 zones", amount: 11800, age: 5, signal: "Asked about financing", priority: "Hot", accent: "violet" },
  { id: 3, customerName: "Nina Patel", initials: "NP", jobType: "Air handler + duct repair", amount: 6950, age: 8, signal: "No follow-up since estimate", priority: "Warm", accent: "blue" },
  { id: 4, customerName: "James Whitaker", initials: "JW", jobType: "High-efficiency AC replacement", amount: 9800, age: 12, signal: "Price objection on call", priority: "Watch", accent: "sand" },
];

function formatCurrency(value: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(value);
}

export function RevenueRescueDashboard() {
  const [activeFilter, setActiveFilter] = useState("All");
  const [completedEstimateIds, setCompletedEstimateIds] = useState<number[]>([]);
  const [selectedEstimate, setSelectedEstimate] = useState<Estimate | null>(null);
  const [isReplyPanelOpen, setIsReplyPanelOpen] = useState(false);
  const [notice, setNotice] = useState("");

  const visibleEstimates = useMemo(
    () => estimates.filter((estimate) => (activeFilter === "All" || estimate.priority === activeFilter) && !completedEstimateIds.includes(estimate.id)),
    [activeFilter, completedEstimateIds],
  );

  function approveFollowUp(estimate: Estimate) {
    setCompletedEstimateIds((currentIds) => [...currentIds, estimate.id]);
    setSelectedEstimate(null);
    setNotice(`Follow-up approved for ${estimate.customerName}`);
    window.setTimeout(() => setNotice(""), 2800);
  }

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <div className="brand-lockup"><span className="brand-mark">Q</span><span>quotemend</span></div>
        <nav className="primary-nav" aria-label="Primary navigation">
          <a className="nav-link active" href="#command-center"><span className="nav-icon">⌁</span><span>Command center</span></a>
          <a className="nav-link" href="#estimates"><span className="nav-icon">□</span><span>Estimates</span><span className="nav-count">12</span></a>
          <a className="nav-link" href="#conversations"><span className="nav-icon">◌</span><span>Conversations</span><span className="nav-dot" /></a>
          <a className="nav-link" href="#wins"><span className="nav-icon">↗</span><span>Recovered wins</span></a>
        </nav>
        <div className="sidebar-section">
          <p className="section-label">CONNECTED SOURCE</p>
          <div className="integration-card">
            <span className="integration-logo">ST</span>
            <span><strong>ServiceTitan</strong><small><i /> Synced 2 min ago</small></span>
            <button aria-label="ServiceTitan settings">•••</button>
          </div>
        </div>
        <div className="sidebar-footer">
          <button className="nav-link account-row"><span className="avatar dark">CM</span><span><strong>Cool Miami Air</strong><small>Owner workspace</small></span><span className="account-chevron">⌄</span></button>
          <a className="nav-link" href="#settings"><span className="nav-icon">⚙</span><span>Settings</span></a>
        </div>
      </aside>

      <section className="workspace" id="command-center">
        <header className="topbar">
          <div><p className="eyebrow">TUESDAY · AUGUST 27</p><h1>Good morning, Camilo.</h1><p>Here’s the money that needs your attention today.</p></div>
          <div className="topbar-actions"><button className="icon-button" aria-label="Notifications">◌<span /></button><button className="primary-button" onClick={() => setIsReplyPanelOpen(true)}>Review 3 replies <span>→</span></button></div>
        </header>

        <div className="content-grid">
          <section className="main-column">
            <div className="revenue-banner">
              <div><p className="eyebrow">RECOVERABLE PIPELINE</p><div className="revenue-value">$42,800 <span>likely to close</span></div><p className="summary-copy">Across 12 open estimates worth <strong>$128,450</strong></p></div>
              <div className="pipeline-visual" aria-label="33 percent of open pipeline is likely recoverable"><div className="pipeline-stacks" aria-hidden="true"><span /><span /><span /><span /><span /></div><div className="pipeline-label"><strong>33%</strong><span>recoverable</span></div></div>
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
                  <button className="approve-button" onClick={() => setSelectedEstimate(estimate)}>Review follow-up <span>→</span></button>
                </article>
              ))}
              {visibleEstimates.length === 0 && <div className="empty-state"><span>✓</span><h3>This queue is clear.</h3><p>QuoteMend will keep watching for the next opportunity.</p></div>}
            </div>
          </section>

          <aside className="insights-column">
            <section className="autopilot-card">
              <div className="card-heading-row"><span className="autopilot-icon">✦</span><div><h2>Autopilot ran overnight</h2><p>While you were off the clock</p></div><span className="live-pill">LIVE</span></div>
              <div className="autopilot-stats"><div><strong>8</strong><span>follow-ups sent</span></div><div><strong>3</strong><span>customers replied</span></div><div className="booked"><strong>$14.2k</strong><span>booked revenue</span></div></div>
              <div className="activity-feed">
                <div className="activity-item"><span className="activity-mark win">✓</span><div><strong>Gonzalez install booked</strong><p>$8,750 · Thursday at 8:00 AM</p></div><time>6:14a</time></div>
                <div className="activity-item"><span className="activity-mark reply">↩</span><div><strong>Thompson replied</strong><p>“Can you send the financing options?”</p></div><time>7:02a</time></div>
                <div className="activity-item"><span className="activity-mark sent">→</span><div><strong>6 check-ins sent</strong><p>Personalized to each estimate</p></div><time>7:30a</time></div>
              </div>
              <button className="text-button">See everything QuoteMend did <span>→</span></button>
            </section>

            <section className="impact-card">
              <p className="eyebrow">THIS MONTH</p><h2>Follow-up is paying for itself.</h2><div className="impact-amount">$38,650</div><p className="impact-subtitle">revenue recovered from 7 estimates</p><div className="impact-bar"><span /></div><div className="impact-labels"><span>Goal: $50k</span><strong>77%</strong></div><div className="roi-row"><span>Estimated ROI</span><strong>96×</strong></div>
            </section>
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
            <textarea id="follow-up-message" defaultValue={`Hi ${selectedEstimate.customerName.split(" ")[0]} — Camilo from Cool Miami Air here. I wanted to make sure you had everything you need on the ${selectedEstimate.jobType.toLowerCase()} estimate. Happy to answer a question or walk through financing options. Want me to give you a quick call today?`} />
            <div className="reason-row"><span>✦</span><p><strong>Why now:</strong> {selectedEstimate.signal}. A helpful check-in is more likely to convert than a discount.</p></div>
            <div className="sequence-row"><span><i>Now</i> Personal check-in</span><b>→</b><span><i>+3 days</i> Financing reminder</span><b>→</b><span><i>+7 days</i> Last gentle nudge</span></div>
            <div className="modal-actions"><button className="secondary-button" onClick={() => setSelectedEstimate(null)}>Save for later</button><button className="primary-button" onClick={() => approveFollowUp(selectedEstimate)}>Approve & queue <span>→</span></button></div>
          </section>
        </div>
      )}
      {isReplyPanelOpen && (
        <div className="drawer-backdrop" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setIsReplyPanelOpen(false);
        }}>
          <aside className="reply-drawer" aria-label="Customer replies">
            <div className="modal-header"><div><p className="eyebrow">NEEDS YOU</p><h2>Three replies, one quick decision each.</h2></div><button className="close-button" onClick={() => setIsReplyPanelOpen(false)} aria-label="Close replies">×</button></div>
            <div className="reply-list">
              <article><span className="avatar violet">DT</span><div><strong>Derek Thompson</strong><p>“Can you send the financing options?”</p><button onClick={() => { setIsReplyPanelOpen(false); setSelectedEstimate(estimates[1]); }}>Open estimate →</button></div><time>7:02 AM</time></article>
              <article><span className="avatar blue">NP</span><div><strong>Nina Patel</strong><p>“Would Tuesday morning work?”</p><button onClick={() => setNotice("Install scheduling opened")}>Offer 9:00 AM →</button></div><time>6:48 AM</time></article>
              <article><span className="avatar sand">RB</span><div><strong>Robert Bell</strong><p>“Please call me after 4.”</p><button onClick={() => setNotice("Callback added for 4:05 PM")}>Add callback →</button></div><time>Yesterday</time></article>
            </div>
          </aside>
        </div>
      )}
      {notice && <div className="toast" role="status"><span>✓</span>{notice}</div>}
    </main>
  );
}
