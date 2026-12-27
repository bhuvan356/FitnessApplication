import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

const globalForDb = globalThis as unknown as {
  pgClient: ReturnType<typeof postgres> | undefined;
};

const connectionString = process.env.DATABASE_URL;

// Reuse the pooled client across warm Vercel serverless invocations and dev HMR.
// Disable prepared statements (`prepare: false`) for Supabase Transaction Pooler (port 6543).
const client =
  globalForDb.pgClient ??
  (connectionString
    ? postgres(connectionString, {
        prepare: false,
        max: 10,
        idle_timeout: 20,
        connect_timeout: 20,
      })
    : postgres({ prepare: false, max: 1 }));

globalForDb.pgClient = client;

export const db = drizzle({ client, schema });
