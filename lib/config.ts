function hasValue(value: string | undefined): value is string {
  return Boolean(value?.trim());
}

export function isDatabaseConfigured(): boolean {
  return hasValue(process.env.DATABASE_URL);
}

export function isGoogleAuthConfigured(): boolean {
  return hasValue(process.env.AUTH_SECRET)
    && hasValue(process.env.AUTH_GOOGLE_ID)
    && hasValue(process.env.AUTH_GOOGLE_SECRET);
}

export function isTwilioConfigured(): boolean {
  return hasValue(process.env.TWILIO_ACCOUNT_SID)
    && hasValue(process.env.TWILIO_AUTH_TOKEN)
    && hasValue(process.env.TWILIO_PHONE_NUMBER);
}

export function isPilotConfigured(): boolean {
  return isDatabaseConfigured() && isGoogleAuthConfigured();
}
