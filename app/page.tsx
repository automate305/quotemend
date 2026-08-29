import type { Metadata } from "next";
import { RevenueRescueDashboard } from "./revenue-rescue-dashboard";

export const metadata: Metadata = {
  title: "QuoteMend — HVAC revenue recovery",
  description:
    "Turn open HVAC estimates into booked work without living inside your field-service software.",
};

export default function Home() {
  return <RevenueRescueDashboard />;
}
