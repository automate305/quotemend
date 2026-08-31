"use client";

import { useState } from "react";
import type { DashboardEstimate, PilotMetrics } from "@/lib/types";

type GoogleSheetImportDialogProps = {
  isOpen: boolean;
  onClose: () => void;
  onImported: (estimates: DashboardEstimate[], message: string, metrics: PilotMetrics | null) => void;
};

export function GoogleSheetImportDialog({ isOpen, onClose, onImported }: GoogleSheetImportDialogProps) {
  const [spreadsheetUrl, setSpreadsheetUrl] = useState("");
  const [sheetName, setSheetName] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [isImporting, setIsImporting] = useState(false);

  if (!isOpen) return null;

  async function importSheet(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage("");
    setIsImporting(true);

    try {
      const response = await fetch("/api/integrations/google-sheets/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ spreadsheetUrl, sheetName: sheetName || undefined }),
      });
      const payload = await response.json() as {
        error?: string;
        estimates?: DashboardEstimate[];
        importedCount?: number;
        spreadsheetName?: string;
        metrics?: PilotMetrics;
      };
      if (!response.ok || !payload.estimates) throw new Error(payload.error || "The sheet could not be imported.");

      onImported(
        payload.estimates,
        `${payload.importedCount ?? 0} estimates synced from ${payload.spreadsheetName ?? "Google Sheets"}`,
        payload.metrics ?? null,
      );
      setSpreadsheetUrl("");
      setSheetName("");
      onClose();
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "The sheet could not be imported.");
    } finally {
      setIsImporting(false);
    }
  }

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section className="review-modal sheet-import-modal" role="dialog" aria-modal="true" aria-labelledby="sheet-import-title">
        <div className="modal-header">
          <div><p className="eyebrow">GOOGLE SHEETS</p><h2 id="sheet-import-title">Sync your open estimates</h2></div>
          <button className="close-button" onClick={onClose} aria-label="Close Google Sheet import">×</button>
        </div>
        <p className="modal-intro">Paste the URL of a spreadsheet your signed-in Google account can access. QuoteMend reads the first tab unless you specify another one.</p>
        <form className="sheet-form" onSubmit={importSheet}>
          <label htmlFor="spreadsheet-url">Google Sheet URL</label>
          <input
            id="spreadsheet-url"
            type="url"
            value={spreadsheetUrl}
            onChange={(event) => setSpreadsheetUrl(event.target.value)}
            placeholder="https://docs.google.com/spreadsheets/d/..."
            required
          />
          <label htmlFor="sheet-name">Tab name <span>optional</span></label>
          <input
            id="sheet-name"
            value={sheetName}
            onChange={(event) => setSheetName(event.target.value)}
            placeholder="Open Estimates"
          />
          <div className="sheet-requirements">
            <strong>Required columns</strong>
            <span>Customer Name · Estimate Amount</span>
            <small>Recommended: Phone, Estimate Date, Job Description, Status, Last Contact Date, Financing Interest.</small>
          </div>
          {errorMessage && <p className="form-error" role="alert">{errorMessage}</p>}
          <div className="modal-actions">
            <button className="secondary-button" type="button" onClick={onClose}>Cancel</button>
            <button className="primary-button" type="submit" disabled={isImporting}>
              {isImporting ? "Syncing…" : "Sync estimates"} <span>→</span>
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
