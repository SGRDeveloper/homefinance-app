-- habilitar RLS
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE income_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE personal_incomes ENABLE ROW LEVEL SECURITY;
ALTER TABLE personal_expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE house_expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE house_expense_shares ENABLE ROW LEVEL SECURITY;
ALTER TABLE piggy_banks ENABLE ROW LEVEL SECURITY;
ALTER TABLE piggy_contributions ENABLE ROW LEVEL SECURITY;
ALTER TABLE investment_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE investment_moves ENABLE ROW LEVEL SECURITY;
ALTER TABLE settlements ENABLE ROW LEVEL SECURITY;
ALTER TABLE member_compensations ENABLE ROW LEVEL SECURITY;
ALTER TABLE attachments ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

-- política genérica por family_id
DO $$
DECLARE r RECORD;
BEGIN
  FOR r IN
    SELECT unnest(ARRAY[
      'categories','income_sources','personal_incomes','personal_expenses',
      'house_expenses','house_expense_shares',
      'piggy_banks','piggy_contributions',
      'investment_accounts','investment_moves',
      'settlements','member_compensations',
      'attachments','notifications'
    ]) AS tbl
  LOOP
    EXECUTE format($f$
      CREATE POLICY %I_by_family ON %I
      USING (family_id = current_setting('app.current_family_id', true)::uuid)
      WITH CHECK (family_id = current_setting('app.current_family_id', true)::uuid);
    $f$, r.tbl, r.tbl);
  END LOOP;
END $$;
