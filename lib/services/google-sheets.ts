import { and, eq } from "drizzle-orm";
import { GOOGLE_OAUTH_PROVIDER } from "@/lib/constants";
import { requireDatabase } from "@/lib/db";
import { accounts } from "@/lib/db/schema";

type GoogleTokenResponse = {
  access_token: string;
  expires_in: number;
  refresh_token?: string;
};

type GoogleSpreadsheetMetadata = {
  properties?: { title?: string };
  sheets?: Array<{ properties?: { title?: string } }>;
};

export function extractSpreadsheetId(spreadsheetUrl: string): string {
  const match = spreadsheetUrl.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (!match?.[1]) throw new Error("Enter a valid Google Sheets URL.");
  return match[1];
}

async function refreshGoogleAccessToken(userId: string, refreshToken: string): Promise<string> {
  const clientId = process.env.AUTH_GOOGLE_ID;
  const clientSecret = process.env.AUTH_GOOGLE_SECRET;
  if (!clientId || !clientSecret) throw new Error("Google OAuth is not configured.");

  const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      grant_type: "refresh_token",
      refresh_token: refreshToken,
    }),
    cache: "no-store",
  });

  if (!tokenResponse.ok) throw new Error("Google access expired. Sign in again to reconnect Sheets.");
  const tokenPayload = await tokenResponse.json() as GoogleTokenResponse;
  const expiresAt = Math.floor(Date.now() / 1000) + tokenPayload.expires_in;

  const database = requireDatabase();
  await database.update(accounts).set({
    access_token: tokenPayload.access_token,
    expires_at: expiresAt,
    refresh_token: tokenPayload.refresh_token ?? refreshToken,
  }).where(and(eq(accounts.userId, userId), eq(accounts.provider, GOOGLE_OAUTH_PROVIDER)));

  return tokenPayload.access_token;
}

export async function getGoogleAccessToken(userId: string): Promise<string> {
  const database = requireDatabase();
  const [googleAccount] = await database
    .select({
      accessToken: accounts.access_token,
      refreshToken: accounts.refresh_token,
      expiresAt: accounts.expires_at,
    })
    .from(accounts)
    .where(and(eq(accounts.userId, userId), eq(accounts.provider, GOOGLE_OAUTH_PROVIDER)))
    .limit(1);

  if (!googleAccount) throw new Error("Connect a Google account before importing a sheet.");
  const tokenIsCurrent = googleAccount.accessToken
    && googleAccount.expiresAt
    && googleAccount.expiresAt > Math.floor(Date.now() / 1000) + 60;
  if (tokenIsCurrent) return googleAccount.accessToken as string;
  if (!googleAccount.refreshToken) throw new Error("Google did not provide offline access. Sign in again to reconnect Sheets.");

  return refreshGoogleAccessToken(userId, googleAccount.refreshToken);
}

async function googleApiRequest<T>(url: string, accessToken: string): Promise<T> {
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
  });

  if (!response.ok) {
    const errorPayload = await response.text();
    throw new Error(`Google Sheets request failed (${response.status}): ${errorPayload.slice(0, 180)}`);
  }

  return response.json() as Promise<T>;
}

export async function readGoogleSheet(
  spreadsheetId: string,
  accessToken: string,
  requestedSheetName?: string,
) {
  const metadataUrl = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}?fields=properties.title,sheets.properties.title`;
  const metadata = await googleApiRequest<GoogleSpreadsheetMetadata>(metadataUrl, accessToken);
  const availableSheetNames = metadata.sheets?.flatMap((sheet) => sheet.properties?.title ? [sheet.properties.title] : []) ?? [];
  const sheetName = requestedSheetName?.trim() || availableSheetNames[0];
  if (!sheetName) throw new Error("The spreadsheet does not contain a readable sheet.");

  const valuesUrl = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(sheetName)}`;
  const valuesPayload = await googleApiRequest<{ values?: string[][] }>(valuesUrl, accessToken);

  return {
    spreadsheetName: metadata.properties?.title || "Google Sheet",
    sheetName,
    rows: valuesPayload.values ?? [],
  };
}
