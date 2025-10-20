-- Tabelas mãe já existem; criamos partições de outubro/2025 como exemplo:
CREATE TABLE IF NOT EXISTS personal_incomes_2025_10 PARTITION OF personal_incomes
  FOR VALUES FROM ('2025-10-01') TO ('2025-11-01');

CREATE INDEX IF NOT EXISTS pii_family_member_comp_2025_10
  ON personal_incomes_2025_10 (family_id, member_id, competency);

CREATE TABLE IF NOT EXISTS personal_expenses_2025_10 PARTITION OF personal_expenses
  FOR VALUES FROM ('2025-10-01') TO ('2025-11-01');

CREATE INDEX IF NOT EXISTS pexp_family_member_comp_2025_10
  ON personal_expenses_2025_10 (family_id, member_id, competency);

CREATE TABLE IF NOT EXISTS house_expenses_2025_10 PARTITION OF house_expenses
  FOR VALUES FROM ('2025-10-01') TO ('2025-11-01');

CREATE INDEX IF NOT EXISTS hexp_family_comp_2025_10
  ON house_expenses_2025_10 (family_id, competency);
