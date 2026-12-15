-- Extend server-only PostgREST hardening to the 9 baseline Prisma tables
-- (User, Habit, HabitEntry, Subvariable, SubvariableEntry, Experiment,
-- HabitTemplate, AppSessionLog, UserEvent), disable default future grants
-- for `postgres` -> `anon`/`authenticated`, add missing Experiment -> Habit
-- cascading FK indexes, and drop 3 exact-duplicate non-unique indexes.

DO $$
DECLARE
  tbl TEXT;
  role_name TEXT;
  col_list TEXT;
  grantee TEXT;
  pol RECORD;
  remaining_server_tables TEXT[] := ARRAY[
    'User',
    'Habit',
    'HabitEntry',
    'Subvariable',
    'SubvariableEntry',
    'Experiment',
    'HabitTemplate',
    'AppSessionLog',
    'UserEvent'
  ];
BEGIN
  FOREACH tbl IN ARRAY remaining_server_tables LOOP
    IF to_regclass(format('public.%I', tbl)) IS NULL THEN
      CONTINUE;
    END IF;

    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', tbl);

    SELECT string_agg(quote_ident(attname), ', ' ORDER BY attnum)
      INTO col_list
      FROM pg_attribute
     WHERE attrelid = to_regclass(format('public.%I', tbl))
       AND attnum > 0
       AND NOT attisdropped;

    FOREACH role_name IN ARRAY ARRAY['PUBLIC', 'anon', 'authenticated'] LOOP
      IF role_name = 'PUBLIC' OR EXISTS (SELECT 1 FROM pg_roles WHERE rolname = role_name) THEN
        grantee := CASE WHEN role_name = 'PUBLIC' THEN 'PUBLIC' ELSE quote_ident(role_name) END;
        EXECUTE format('REVOKE ALL ON TABLE public.%I FROM %s', tbl, grantee);
        IF col_list IS NOT NULL THEN
          EXECUTE format('REVOKE ALL (%s) ON TABLE public.%I FROM %s', col_list, tbl, grantee);
        END IF;
      END IF;
    END LOOP;

    FOR pol IN
      SELECT policyname
        FROM pg_policies
       WHERE schemaname = 'public'
         AND tablename = tbl
    LOOP
      EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', pol.policyname, tbl);
    END LOOP;
  END LOOP;
END $$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'postgres') THEN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
      ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE ALL ON TABLES FROM anon;
      ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon;
      ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE ALL ON FUNCTIONS FROM anon;
    END IF;
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
      ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE ALL ON TABLES FROM authenticated;
      ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE ALL ON SEQUENCES FROM authenticated;
      ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE ALL ON FUNCTIONS FROM authenticated;
    END IF;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS "Experiment_dependentId_idx"
  ON public."Experiment" ("dependentId");

CREATE INDEX IF NOT EXISTS "Experiment_independentId_idx"
  ON public."Experiment" ("independentId");

DROP INDEX IF EXISTS public."User_email_idx";
DROP INDEX IF EXISTS public."Experiment_slug_idx";
DROP INDEX IF EXISTS public."Protocol_slug_idx";
