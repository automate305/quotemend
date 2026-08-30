import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

const databaseUrl = process.env.DATABASE_URL;
const postgresClient = databaseUrl
  ? postgres(databaseUrl, { prepare: false, max: 5 })
  : null;

export const database = postgresClient
  ? drizzle(postgresClient, { schema })
  : null;

export function requireDatabase(): NonNullable<typeof database> {
  if (!database) {
    throw new Error("DATABASE_URL is required for the operational pilot.");
  }

  return database;
}
