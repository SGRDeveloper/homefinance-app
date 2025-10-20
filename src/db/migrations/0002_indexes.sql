-- exemplos (ajuste para suas consultas reais)
CREATE INDEX IF NOT EXISTS hexp_family_cat_comp ON house_expenses (family_id, category_id, competency);
CREATE INDEX IF NOT EXISTS pexp_family_member_cat_comp ON personal_expenses (family_id, member_id, category_id, competency);
CREATE INDEX IF NOT EXISTS invm_family_time ON investment_moves (family_id, occurred_at DESC);
CREATE INDEX IF NOT EXISTS set_family_month ON settlements (family_id, month);
