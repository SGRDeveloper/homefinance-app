import 'dotenv/config';
import { defineConfig } from 'drizzle-kit';

function required(name: string) {
  const v = process.env[name];
  if (!v || v.trim() === '') throw new Error(`Env ${name} não definida`);
  return v;
}

const host = required('PGHOST');
const port = Number(required('PGPORT'));
const user = required('PGUSER');
const password = required('PGPASSWORD');
const database = required('PGDATABASE');
const ssl = String(process.env.PGSSL ?? 'false').toLowerCase() === 'true';

export default defineConfig({
  schema: './src/db/schema/**/*.ts',
  out: './src/db/migrations',
  dialect: 'postgresql',
  dbCredentials: {
    host,
    port,
    user,
    password,
    database,
    ssl,
  },
  strict: true,
  verbose: true,
});