-- Supabase-only access policies for database/postgres_schema.sql.
-- Run immediately after the portable PostgreSQL schema. The core schema does
-- not call auth.uid(), so it can also be reused unchanged on AWS PostgreSQL.

BEGIN;

CREATE OR REPLACE FUNCTION public.is_org_member(target_organization_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.organization_members AS member
    WHERE member.organization_id = target_organization_id
      AND member.user_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.has_org_role(
  target_organization_id uuid,
  allowed_roles text[]
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.organization_members AS member
    WHERE member.organization_id = target_organization_id
      AND member.user_id = auth.uid()
      AND member.member_role = ANY (allowed_roles)
  );
$$;

CREATE OR REPLACE FUNCTION public.add_organization_creator_as_owner()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  INSERT INTO public.organization_members (organization_id, user_id, member_role)
  VALUES (NEW.id, NEW.created_by, 'owner');
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS organizations_add_creator_as_owner ON public.organizations;
CREATE TRIGGER organizations_add_creator_as_owner
  AFTER INSERT ON public.organizations
  FOR EACH ROW EXECUTE FUNCTION public.add_organization_creator_as_owner();

ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
CREATE POLICY organizations_member_read
  ON public.organizations FOR SELECT
  USING (public.is_org_member(id));
CREATE POLICY organizations_user_create
  ON public.organizations FOR INSERT
  WITH CHECK (created_by = (SELECT auth.uid()));
CREATE POLICY organizations_admin_update
  ON public.organizations FOR UPDATE
  USING (public.has_org_role(id, ARRAY['owner', 'admin']))
  WITH CHECK (public.has_org_role(id, ARRAY['owner', 'admin']));
CREATE POLICY organizations_admin_delete
  ON public.organizations FOR DELETE
  USING (public.has_org_role(id, ARRAY['owner']));

ALTER TABLE public.organization_members ENABLE ROW LEVEL SECURITY;
CREATE POLICY organization_members_member_read
  ON public.organization_members FOR SELECT
  USING (
    user_id = (SELECT auth.uid())
    OR public.has_org_role(organization_id, ARRAY['owner', 'admin'])
  );
-- Membership invitations/role changes are intentionally restricted to a
-- trusted server function or service-role operation, not direct client writes.

DO $$
DECLARE
  table_name text;
  tenant_tables text[] := ARRAY[
    'company_settings',
    'company_terms',
    'payment_milestone_templates',
    'custom_quality_tiers',
    'custom_finish_rates',
    'promotions',
    'rate_card_rates',
    'clients',
    'projects',
    'project_rooms',
    'project_room_items',
    'project_room_item_addons',
    'shopping_carts',
    'shopping_cart_items',
    'quotation_scopes',
    'false_ceiling_scope_details',
    'woodwork_scope_extras',
    'scope_rooms',
    'scope_groups',
    'scope_line_items',
    'scope_addon_lines',
    'payment_milestones',
    'project_terms',
    'project_assets'
  ];
BEGIN
  FOREACH table_name IN ARRAY tenant_tables LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', table_name);
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR SELECT USING (public.is_org_member(organization_id))',
      table_name || '_member_read',
      table_name
    );
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR INSERT WITH CHECK (public.has_org_role(organization_id, ARRAY[''owner'', ''admin'', ''editor'']))',
      table_name || '_editor_insert',
      table_name
    );
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR UPDATE USING (public.has_org_role(organization_id, ARRAY[''owner'', ''admin'', ''editor''])) WITH CHECK (public.has_org_role(organization_id, ARRAY[''owner'', ''admin'', ''editor'']))',
      table_name || '_editor_update',
      table_name
    );
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR DELETE USING (public.has_org_role(organization_id, ARRAY[''owner'', ''admin'']))',
      table_name || '_admin_delete',
      table_name
    );
    EXECUTE format(
      'GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.%I TO authenticated',
      table_name
    );
  END LOOP;
END;
$$;

ALTER TABLE public.audit_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY audit_events_member_read
  ON public.audit_events FOR SELECT
  USING (public.is_org_member(organization_id));

DO $$
DECLARE
  table_name text;
  shared_catalog_tables text[] := ARRAY[
    'product_categories',
    'products',
    'product_tier_rates',
    'product_addons',
    'product_addon_categories'
  ];
BEGIN
  FOREACH table_name IN ARRAY shared_catalog_tables LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', table_name);
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR SELECT USING (true)',
      table_name || '_public_read',
      table_name
    );
    EXECUTE format(
      'GRANT SELECT ON TABLE public.%I TO anon, authenticated',
      table_name
    );
  END LOOP;
END;
$$;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.organizations TO authenticated;
GRANT SELECT ON TABLE public.organization_members TO authenticated;
GRANT SELECT ON TABLE public.audit_events TO authenticated;

COMMIT;
