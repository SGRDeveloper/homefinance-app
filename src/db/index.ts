// src/db/index.ts
import { Pool, type PoolClient, type PoolConfig } from "pg";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { loadEnv, usingDatabaseUrl, parsePgSsl } from "../config/env";

import * as usersSchema from "./schema/users";
import * as familiesSchema from "./schema/families";
import * as categoriesSchema from "./schema/categories";
import * as expensesSchema from "./schema/expenses";
import * as sharingSchema from "./schema/sharing";
import * as incomesSchema from "./schema/incomes";
const env = loadEnv();

let poolConfig: PoolConfig;
if (usingDatabaseUrl(env)) {
  poolConfig = {
    connectionString: env.DATABASE_URL,
    max: Number(process.env.PGPOOL_MAX ?? 10),
    idleTimeoutMillis: Number(process.env.PGPOOL_IDLE_TIMEOUT_MS ?? 10_000),
    ssl: parsePgSsl(env) ? { rejectUnauthorized: false } : undefined,
  };
} else {
  poolConfig = {
    host: env.PGHOST!,
    port: env.PGPORT!,
    user: env.PGUSER!,
    password: env.PGPASSWORD!,
    database: env.PGDATABASE!,
    max: Number(process.env.PGPOOL_MAX ?? 10),
    idleTimeoutMillis: Number(process.env.PGPOOL_IDLE_TIMEOUT_MS ?? 10_000),
    ssl: parsePgSsl(env) ? { rejectUnauthorized: false } : undefined,
  };
}

export const pool = new Pool(poolConfig);

export const dbSchema = {
  ...usersSchema,
  ...familiesSchema,
  ...categoriesSchema,
  ...expensesSchema,
  ...sharingSchema,
  ...incomesSchema,
};

export const db = drizzle(pool, {
  schema: dbSchema,
  logger: env.NODE_ENV !== "production",
});

export type AppDatabase = NodePgDatabase<typeof dbSchema>;
type ScopedDb = AppDatabase & { $client: PoolClient };

// ---------- HELPER RLS: executa função com o family_id "escopado" ----------
/**
 * Executa `fn` dentro de uma transação, setando a GUC `app.current_family_id`
 * (usada por RLS/policies). Usa `set_config(key, value, true)` para aceitar placeholders.
 */
export async function withFamily<T>(
  familyId: string,
  fn: (db: ScopedDb) => Promise<T>
): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    // seta o family_id no escopo da transação (GUC)
    await client.query("select set_config($1, $2, true)", [
      "app.current_family_id",
      familyId,
    ]);

    // drizzle "escopado" com o MESMO schema (habilita db.query.* também aqui)
    const scoped = drizzle(client, { schema: dbSchema }) as ScopedDb;

    const result = await fn(scoped);

    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}
