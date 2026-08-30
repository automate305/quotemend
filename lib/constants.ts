export const DEFAULT_WORKSPACE_TIME_ZONE = "America/New_York";
export const GOOGLE_SHEETS_PROVIDER = "google-sheets";
export const GOOGLE_OAUTH_PROVIDER = "google";

export const ESTIMATE_HEADER_ALIASES = {
  customerName: ["customer name", "customer", "name", "homeowner"],
  phone: ["phone", "phone number", "mobile", "customer phone"],
  email: ["email", "email address", "customer email"],
  amount: ["estimate amount", "amount", "value", "total", "quote amount"],
  estimateDate: ["estimate date", "date", "quoted date", "created date"],
  jobType: ["job description", "job type", "description", "system", "scope"],
  status: ["status", "estimate status", "quote status"],
  lastContactDate: ["last contact date", "last contacted", "last follow up", "last follow-up"],
  financingInterest: ["financing interest", "financing", "asked about financing"],
  salesperson: ["salesperson", "comfort advisor", "technician", "owner"],
  externalId: ["estimate id", "quote id", "id"],
} as const;
