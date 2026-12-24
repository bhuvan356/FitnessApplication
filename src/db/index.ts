import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

const globalForDb = globalThis as unknown as {
  pgClient: ReturnType<typeof postgres> | undefined;
};

const connectionString = process.env.DATABASE_URL;

// Disable prepared statements (`prepare: false`) for Supabase Transaction Pooler
// compatibility in Vercel serverless functions.
const client =
  globalForDb.pgClient ??
  (connectionString
    ? postgres(connectionString, { prepare: false })
    : postgres({ prepare: false }));

if (process.env.NODE_ENV !== "production") {
  globalForDb.pgClient = client;
}

export const db = drizzle({ client, schema });
