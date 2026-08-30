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
