// tests/setup.ts
import { config } from 'dotenv';
config({ path: '.env.test', override: true });

const isOk =
  (process.env.DATABASE_URL && process.env.DATABASE_URL.includes('_test')) ||
  (process.env.PGDATABASE && process.env.PGDATABASE.endsWith('_test'));

if (!isOk) {
  throw new Error('Banco de testes deve apontar para *_test (via DATABASE_URL ou PGDATABASE)');
}
