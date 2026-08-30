import Link from "next/link";
import { signIn } from "@/auth";
import { isPilotConfigured } from "@/lib/config";

export default function SignInPage() {
  const pilotConfigured = isPilotConfigured();

  return (
    <main className="auth-shell">
      <section className="auth-card">
        <div className="brand-lockup auth-brand"><span className="brand-mark">Q</span><span>quotemend</span></div>
        <p className="eyebrow">OWNER WORKSPACE</p>
        <h1>Recover the estimates already sitting in your sheet.</h1>
        <p>Sign in with the Google account that can access your HVAC estimate spreadsheet.</p>
        {pilotConfigured ? (
          <form action={async () => {
            "use server";
            await signIn("google", { redirectTo: "/pilot" });
          }}>
            <button className="primary-button auth-button" type="submit">Continue with Google <span>→</span></button>
          </form>
        ) : (
          <div className="setup-warning"><strong>Pilot setup required</strong><span>Add the database and Google OAuth environment variables before signing in.</span></div>
        )}
        <Link href="/">View the product demo</Link>
      </section>
    </main>
  );
}
