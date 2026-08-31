import { ESTIMATE_HEADER_ALIASES } from "@/lib/constants";
import type { DashboardEstimate, EstimatePriority, ImportedEstimate } from "@/lib/types";

function normalizeHeader(value: string): string {
  return value.trim().toLowerCase().replace(/[_-]+/g, " ").replace(/\s+/g, " ");
}

function findColumnIndex(headers: string[], aliases: readonly string[]): number {
  return headers.findIndex((header) => aliases.includes(normalizeHeader(header)));
}

function valueAt(row: string[], columnIndex: number): string {
  return columnIndex >= 0 ? (row[columnIndex] ?? "").trim() : "";
}

function parseAmountCents(value: string): number {
  const normalizedValue = value.replace(/[^0-9.-]/g, "");
  const amount = Number.parseFloat(normalizedValue);
  return Number.isFinite(amount) ? Math.max(0, Math.round(amount * 100)) : 0;
}

function parseDate(value: string, fallbackDate: Date): Date {
  const parsedDate = new Date(value);
  return Number.isNaN(parsedDate.getTime()) ? fallbackDate : parsedDate;
}

function parseBoolean(value: string): boolean {
  return ["yes", "true", "1", "interested", "asked"].includes(value.trim().toLowerCase());
}

function normalizePhone(value: string): string | null {
  const digits = value.replace(/\D/g, "");
  if (digits.length === 10) return `+1${digits}`;
  if (digits.length === 11 && digits.startsWith("1")) return `+${digits}`;
  if (value.trim().startsWith("+") && digits.length >= 10) return `+${digits}`;
  return value.trim() || null;
}

export function calculateEstimatePriority(
  amountCents: number,
  estimateDate: Date,
  financingInterest: boolean,
  now = new Date(),
): EstimatePriority {
  const ageInDays = Math.max(0, Math.floor((now.getTime() - estimateDate.getTime()) / 86_400_000));
  if (financingInterest || (amountCents >= 500_000 && ageInDays <= 5)) return "Hot";
  if (amountCents >= 300_000 && ageInDays <= 21) return "Warm";
  return "Watch";
}

export function buildBuyingSignal(
  financingInterest: boolean,
  lastContactedAt: Date | null,
  estimateDate: Date,
  now = new Date(),
): string {
  if (financingInterest) return "Asked about financing";
  if (!lastContactedAt) return "No follow-up since estimate";

  const daysSinceContact = Math.max(0, Math.floor((now.getTime() - lastContactedAt.getTime()) / 86_400_000));
  if (daysSinceContact >= 7) return `No contact in ${daysSinceContact} days`;

  const estimateAge = Math.max(0, Math.floor((now.getTime() - estimateDate.getTime()) / 86_400_000));
  return `${estimateAge} days open`;
}

export function normalizeSheetRows(rows: string[][], sourcePrefix: string): ImportedEstimate[] {
  if (rows.length < 2) return [];

  const headers = rows[0];
  const columnIndexes = Object.fromEntries(
    Object.entries(ESTIMATE_HEADER_ALIASES).map(([field, aliases]) => [field, findColumnIndex(headers, aliases)]),
  ) as Record<keyof typeof ESTIMATE_HEADER_ALIASES, number>;

  if (columnIndexes.customerName < 0 || columnIndexes.amount < 0) {
    throw new Error("The sheet needs at least Customer Name and Estimate Amount columns.");
  }

  const now = new Date();

  return rows.slice(1).flatMap((row, rowIndex) => {
    const customerName = valueAt(row, columnIndexes.customerName);
    const amountCents = parseAmountCents(valueAt(row, columnIndexes.amount));
    if (!customerName || amountCents <= 0) return [];

    const estimateDate = parseDate(valueAt(row, columnIndexes.estimateDate), now);
    const lastContactValue = valueAt(row, columnIndexes.lastContactDate);
    const externalIdValue = valueAt(row, columnIndexes.externalId);

    return [{
      externalId: externalIdValue || `${sourcePrefix}:row-${rowIndex + 2}`,
      customerName,
      phone: normalizePhone(valueAt(row, columnIndexes.phone)),
      email: valueAt(row, columnIndexes.email) || null,
      amountCents,
      estimateDate,
      jobType: valueAt(row, columnIndexes.jobType) || "HVAC estimate",
      status: valueAt(row, columnIndexes.status) || "open",
      lastContactedAt: lastContactValue ? parseDate(lastContactValue, estimateDate) : null,
      financingInterest: parseBoolean(valueAt(row, columnIndexes.financingInterest)),
      salesperson: valueAt(row, columnIndexes.salesperson) || null,
      sourceRow: rowIndex + 2,
    }];
  });
}

export function toDashboardEstimate(
  estimate: {
    id: string;
    customerName: string;
    jobType: string;
    amountCents: number;
    estimateDate: Date;
    priority: string;
    buyingSignal: string;
    lastContactedAt?: Date | null;
    outcome?: string | null;
  },
  index: number,
  now = new Date(),
): DashboardEstimate {
  const initials = estimate.customerName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((namePart) => namePart[0]?.toUpperCase())
    .join("");
  const accents = ["coral", "violet", "blue", "sand"];

  return {
    id: estimate.id,
    customerName: estimate.customerName,
    initials: initials || "HV",
    jobType: estimate.jobType,
    amount: estimate.amountCents / 100,
    age: Math.max(0, Math.floor((now.getTime() - estimate.estimateDate.getTime()) / 86_400_000)),
    signal: estimate.buyingSignal,
    priority: (["Hot", "Warm", "Watch"].includes(estimate.priority) ? estimate.priority : "Watch") as EstimatePriority,
    accent: accents[index % accents.length],
    followUpSentAt: estimate.lastContactedAt?.toISOString() ?? null,
    outcome: (["won", "lost", "pending", "unreachable", "deferred"].includes(estimate.outcome ?? "")
      ? estimate.outcome
      : null) as DashboardEstimate["outcome"],
  };
}
