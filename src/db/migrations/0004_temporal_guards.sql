CREATE OR REPLACE FUNCTION guard.reject_closed_month_changes() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE v_month date; v_family uuid;
BEGIN
  IF TG_OP = 'DELETE' THEN
    v_month := date_trunc('month', OLD.competency)::date;
    v_family := OLD.family_id;
  ELSE
    v_month := date_trunc('month', NEW.competency)::date;
    v_family := NEW.family_id;
  END IF;

  IF EXISTS (
    SELECT 1 FROM settlements s
     WHERE s.family_id = v_family AND s.month = v_month AND s.status = 'CLOSED'
  ) THEN
    RAISE EXCEPTION 'Month % is closed for family %', v_month, v_family;
  END IF;
  RETURN COALESCE(NEW, OLD);
END $$;

-- aplicar nas tabelas por competência
CREATE TRIGGER guard_personal_expenses
BEFORE INSERT OR UPDATE OR DELETE ON personal_expenses
FOR EACH ROW EXECUTE FUNCTION guard.reject_closed_month_changes();

CREATE TRIGGER guard_personal_incomes
BEFORE INSERT OR UPDATE OR DELETE ON personal_incomes
FOR EACH ROW EXECUTE FUNCTION guard.reject_closed_month_changes();

CREATE TRIGGER guard_house_expenses
BEFORE INSERT OR UPDATE OR DELETE ON house_expenses
FOR EACH ROW EXECUTE FUNCTION guard.reject_closed_month_changes();
