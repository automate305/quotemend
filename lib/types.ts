export type EstimatePriority = "Hot" | "Warm" | "Watch";

export type DashboardEstimate = {
  id: string;
  customerName: string;
  initials: string;
  jobType: string;
  amount: number;
  age: number;
  signal: string;
  priority: EstimatePriority;
  accent: string;
  followUpSentAt: string | null;
  outcome: PilotOutcome | null;
};

export type PilotOutcome = "won" | "lost" | "pending" | "unreachable" | "deferred";

export type PilotBaseline = {
  baselineCloseRatePercent: number;
  defaultGrossMarginPercent: number;
  pilotStartedAt: string;
  measurementWindowDays: number;
};

export type PilotMetrics = {
  totalImportedEstimates: number;
  contactedEstimates: number;
  messagesSent: number;
  customerReplies: number;
  recoveredEstimateCount: number;
  recoveredRevenue: number;
  recoveredGrossProfit: number;
  expectedWinsAtBaseline: number;
  winsAboveBaseline: number;
  optOutRatePercent: number;
  averageTimeToFirstFollowUpHours: number | null;
  ownerMinutesPerRecoveredJob: number | null;
  approvalEditRatePercent: number;
  approvalDecisionCount: number;
};

export type ApprovalAuditSummary = {
  id: string;
  estimateId: string;
  customerName: string;
  action: "approved" | "saved" | "rejected";
  characterChanges: number;
  reviewDurationSeconds: number;
  createdAt: string;
};

export type ConversationMessage = {
  id: string;
  estimateId: string;
  customerName: string;
  direction: "inbound" | "outbound";
  body: string;
  status: string;
  sentAt: string;
};

export type PilotDashboardData = {
  estimates: DashboardEstimate[];
  workspaceName: string;
  baseline: PilotBaseline | null;
  metrics: PilotMetrics;
  recentApprovalEvents: ApprovalAuditSummary[];
  conversationMessages: ConversationMessage[];
};

export type ImportedEstimate = {
  externalId: string;
  customerName: string;
  phone: string | null;
  email: string | null;
  amountCents: number;
  estimateDate: Date;
  jobType: string;
  status: string;
  lastContactedAt: Date | null;
  financingInterest: boolean;
  salesperson: string | null;
  sourceRow: number;
};
