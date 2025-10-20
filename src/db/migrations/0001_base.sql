-- extensões
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS citext;
CREATE EXTENSION IF NOT EXISTS pg_stat_statements;

-- enums
DO $$ BEGIN
  CREATE TYPE scope_enum AS ENUM ('PERSONAL','HOUSE');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE rate_method_enum AS ENUM ('PERCENT','FIXED','PRO_RATA_INCOME');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE settlement_status_enum AS ENUM ('OPEN','CLOSED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE invest_move_enum AS ENUM ('DEPOSIT','WITHDRAW','YIELD');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- schemas de auditoria
CREATE SCHEMA IF NOT EXISTS audit;

-- variável de sessão para RLS
DO $$ BEGIN
  PERFORM set_config('app.current_family_id','00000000-0000-0000-0000-000000000000', true);
EXCEPTION WHEN OTHERS THEN NULL; END $$;
