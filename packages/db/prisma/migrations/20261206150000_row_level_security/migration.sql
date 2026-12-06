-- Row-level security, the second wall behind the application's own checks (ADR 4, P0-11).
--
-- The application runs every tenant query inside a transaction that sets the tenant and switches
-- to the role amplify_app (see packages/db/src/tenant.ts):
--
--   SELECT set_config('app.org_id', '<organisation id>', true),
--          set_config('app.user_id', '<user id>', true);
--   SET LOCAL ROLE amplify_app;
--
-- amplify_app cannot bypass row-level security, and every table forces it, so a query that did
-- not set a tenant sees no rows and cannot write any. Superusers and the migration role still
-- bypass it; they are only used for migrations, the seed and system jobs.
--
-- Every new table needs: ENABLE and FORCE ROW LEVEL SECURITY, policies for amplify_app, and grants.
-- A test in packages/db fails if a table is missing any of them.

-- The application role. NOLOGIN: it is only reached through SET ROLE.
DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'amplify_app') THEN
    CREATE ROLE amplify_app NOLOGIN NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE NOINHERIT;
  END IF;
END
$$;

-- The role that connects (and runs this migration) must be able to switch to amplify_app.
DO $$
BEGIN
  EXECUTE format('GRANT amplify_app TO %I', current_user);
END
$$;

GRANT USAGE ON SCHEMA public TO amplify_app;
GRANT USAGE ON TYPE "organization_kind", "role", "locale", "actor_type" TO amplify_app;

-- The tenant of the current transaction. Empty or missing settings read as NULL, and a comparison
-- with NULL is never true, so no tenant means no rows.
CREATE FUNCTION app_org_id() RETURNS uuid
LANGUAGE sql STABLE PARALLEL SAFE AS $$
  SELECT NULLIF(current_setting('app.org_id', true), '')::uuid
$$;

CREATE FUNCTION app_user_id() RETURNS uuid
LANGUAGE sql STABLE PARALLEL SAFE AS $$
  SELECT NULLIF(current_setting('app.user_id', true), '')::uuid
$$;

GRANT EXECUTE ON FUNCTION app_org_id(), app_user_id() TO amplify_app;

-- Membership lookups for the policies below. SECURITY DEFINER so they read memberships without
-- going through its own policy, which would otherwise recurse. They answer only about the
-- current user, so they reveal nothing about other tenants.
CREATE FUNCTION app_user_org_ids() RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT org_id FROM memberships WHERE user_id = app_user_id()
$$;

CREATE FUNCTION app_org_user_ids() RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT user_id FROM memberships WHERE org_id = app_org_id()
$$;

REVOKE ALL ON FUNCTION app_user_org_ids(), app_org_user_ids() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_user_org_ids(), app_org_user_ids() TO amplify_app;

-- organizations: the current organisation, plus (to read) any organisation the user belongs to,
-- so the organisation switcher works. Creating an organisation is a system action.
ALTER TABLE "organizations" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "organizations" FORCE ROW LEVEL SECURITY;
GRANT SELECT, UPDATE ON "organizations" TO amplify_app;
CREATE POLICY "organizations_select" ON "organizations" FOR SELECT TO amplify_app
  USING (id = app_org_id() OR id IN (SELECT app_user_org_ids()));
CREATE POLICY "organizations_update" ON "organizations" FOR UPDATE TO amplify_app
  USING (id = app_org_id()) WITH CHECK (id = app_org_id());

-- users: yourself, and the members of the current organisation. Users are created at sign-up by
-- the system.
ALTER TABLE "users" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "users" FORCE ROW LEVEL SECURITY;
GRANT SELECT, UPDATE ON "users" TO amplify_app;
CREATE POLICY "users_select" ON "users" FOR SELECT TO amplify_app
  USING (id = app_user_id() OR id IN (SELECT app_org_user_ids()));
CREATE POLICY "users_update_self" ON "users" FOR UPDATE TO amplify_app
  USING (id = app_user_id()) WITH CHECK (id = app_user_id());

-- memberships: the current organisation's, plus (to read) your own in other organisations.
ALTER TABLE "memberships" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "memberships" FORCE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON "memberships" TO amplify_app;
CREATE POLICY "memberships_select" ON "memberships" FOR SELECT TO amplify_app
  USING (org_id = app_org_id() OR user_id = app_user_id());
CREATE POLICY "memberships_write" ON "memberships" FOR ALL TO amplify_app
  USING (org_id = app_org_id()) WITH CHECK (org_id = app_org_id());

-- brands: the current organisation's only.
ALTER TABLE "brands" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "brands" FORCE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON "brands" TO amplify_app;
CREATE POLICY "brands_tenant" ON "brands" FOR ALL TO amplify_app
  USING (org_id = app_org_id()) WITH CHECK (org_id = app_org_id());

-- audit_events: read and append within the current organisation. Events with no organisation
-- are written by the system. Update and delete are not granted (and a trigger refuses them).
ALTER TABLE "audit_events" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "audit_events" FORCE ROW LEVEL SECURITY;
GRANT SELECT, INSERT ON "audit_events" TO amplify_app;
CREATE POLICY "audit_events_select" ON "audit_events" FOR SELECT TO amplify_app
  USING (org_id = app_org_id());
CREATE POLICY "audit_events_insert" ON "audit_events" FOR INSERT TO amplify_app
  WITH CHECK (org_id = app_org_id());
