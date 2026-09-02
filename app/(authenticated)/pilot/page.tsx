import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { RevenueRescueDashboard } from "@/app/revenue-rescue-dashboard";
import { isPilotConfigured, isTwilioConfigured } from "@/lib/config";
import { getDashboardData } from "@/lib/services/dashboard";

export const dynamic = "force-dynamic";

export default async function PilotPage() {
  if (!isPilotConfigured()) {
    return (
      <main className="auth-shell">
        <section className="auth-card setup-card">
          <div className="brand-lockup auth-brand"><span className="brand-mark">Q</span><span>quotemend</span></div>
          <p className="eyebrow">OPERATIONAL PILOT</p>
          <h1>The Google Sheets pilot is code-complete.</h1>
          <p>Add the required Vercel environment variables and run the database migration to activate Google sign-in and private sheet syncing.</p>
          <ul>
            <li>DATABASE_URL</li>
            <li>AUTH_SECRET</li>
            <li>AUTH_GOOGLE_ID</li>
            <li>AUTH_GOOGLE_SECRET</li>
          </ul>
          <p className="setup-footnote">Twilio variables are optional until you are ready to send real SMS.</p>
        </section>
      </main>
    );
  }

  const session = await auth();
  if (!session?.user?.id) redirect("/sign-in");
  const dashboardData = await getDashboardData(session.user.id);

  return (
    <RevenueRescueDashboard
      initialEstimates={dashboardData.estimates}
      initialBaseline={dashboardData.baseline}
      initialMetrics={dashboardData.metrics}
      initialApprovalEvents={dashboardData.recentApprovalEvents}
      initialConversationMessages={dashboardData.conversationMessages}
      pilotMode
      smsConfigured={isTwilioConfigured()}
      userName={session.user.name ?? "Owner"}
      workspaceName={dashboardData.workspaceName}
    />
  );
}
