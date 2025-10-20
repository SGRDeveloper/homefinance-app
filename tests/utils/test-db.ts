import { Pool } from "pg";

export const testPool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

export async function truncateAll() {
  // Truncate em cascata (tabelas principais do domínio)
  const sql = `
  TRUNCATE TABLE
    house_expense_shares,
    house_expenses,
    personal_expenses,
    personal_incomes,
    income_sources,
    sharing_rules,
    categories,
    family_members,
    families,
    users
  RESTART IDENTITY CASCADE;
  `;
  await testPool.query(sql);
}

export async function closePool() {
  await testPool.end();
}
