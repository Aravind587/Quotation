-- InteriorQuote platform-neutral PostgreSQL schema.
-- Compatible with Supabase PostgreSQL and AWS RDS/Aurora PostgreSQL 13+.
-- Apply database/supabase_rls.sql immediately after this file when using Supabase.
-- User IDs are UUIDs supplied by the selected identity provider; there is no
-- foreign key to Supabase's auth schema so the core schema remains portable.

BEGIN;

CREATE TABLE organizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE organization_members (
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  member_role text NOT NULL DEFAULT 'editor'
    CHECK (member_role IN ('owner', 'admin', 'editor', 'viewer')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organization_id, user_id)
);

CREATE TABLE company_settings (
  organization_id uuid PRIMARY KEY REFERENCES organizations(id) ON DELETE CASCADE,
  company_name text NOT NULL,
  company_tagline text NOT NULL DEFAULT '',
  company_address text NOT NULL DEFAULT '',
  company_phone text NOT NULL DEFAULT '',
  company_email text NOT NULL DEFAULT '',
  company_website text NOT NULL DEFAULT '',
  company_gstin text NOT NULL DEFAULT '',
  bank_name text,
  account_number text,
  ifsc_code text,
  bank_branch text,
  currency_symbol text NOT NULL DEFAULT '',
  currency_code char(3) NOT NULL DEFAULT 'INR',
  gst_percent numeric(6,3) NOT NULL DEFAULT 18 CHECK (gst_percent >= 0),
  wastage_percent numeric(6,3) CHECK (wastage_percent >= 0),
  rounding_step numeric(14,2) CHECK (rounding_step >= 0),
  installation_charge numeric(14,2) NOT NULL DEFAULT 0 CHECK (installation_charge >= 0),
  transport_charge numeric(14,2) NOT NULL DEFAULT 0 CHECK (transport_charge >= 0),
  quotation_validity_days integer NOT NULL DEFAULT 30 CHECK (quotation_validity_days > 0),
  watermark_text text NOT NULL DEFAULT '',
  company_logo_key text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE company_terms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  sort_order integer NOT NULL,
  term_text text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, sort_order)
);

CREATE TABLE payment_milestone_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  sort_order integer NOT NULL,
  label text NOT NULL,
  percentage numeric(6,3) CHECK (percentage BETWEEN 0 AND 100),
  default_amount numeric(14,2) NOT NULL DEFAULT 0 CHECK (default_amount >= 0),
  notes text NOT NULL DEFAULT '',
  is_token boolean NOT NULL DEFAULT false,
  UNIQUE (organization_id, sort_order)
);

CREATE TABLE custom_quality_tiers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, name)
);

CREATE TABLE custom_finish_rates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  quality_name text NOT NULL,
  finish_name text NOT NULL,
  rate numeric(14,2) NOT NULL CHECK (rate >= 0),
  UNIQUE (organization_id, quality_name, finish_name)
);

-- Shared, versioned reference catalog. Product images are object-storage keys,
-- not binary data or base64 payloads in PostgreSQL.
CREATE TABLE product_categories (
  id text PRIMARY KEY,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  icon text NOT NULL DEFAULT '',
  image_key text,
  gradient text NOT NULL DEFAULT '',
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true
);

CREATE TABLE products (
  id text PRIMARY KEY,
  category_id text NOT NULL REFERENCES product_categories(id) ON DELETE RESTRICT,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  image_keys text[] NOT NULL DEFAULT '{}',
  unit_type text NOT NULL CHECK (unit_type IN ('per_sqft', 'per_rft', 'per_unit')),
  requires_dimensions boolean NOT NULL DEFAULT true,
  dimension_type text NOT NULL
    CHECK (dimension_type IN ('length_width', 'length_height', 'running_feet', 'none')),
  default_length numeric(10,3) NOT NULL DEFAULT 0,
  default_width numeric(10,3) NOT NULL DEFAULT 0,
  dimension_labels jsonb NOT NULL DEFAULT '{}'::jsonb,
  tags text[] NOT NULL DEFAULT '{}',
  preset_sizes jsonb NOT NULL DEFAULT '[]'::jsonb,
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE product_tier_rates (
  product_id text NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  tier_name text NOT NULL,
  rate_per_unit numeric(14,2) NOT NULL CHECK (rate_per_unit >= 0),
  material_spec text NOT NULL DEFAULT '',
  PRIMARY KEY (product_id, tier_name)
);

CREATE TABLE product_addons (
  id text PRIMARY KEY,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  price_type text NOT NULL DEFAULT 'flat' CHECK (price_type = 'flat'),
  price numeric(14,2) NOT NULL CHECK (price >= 0),
  is_active boolean NOT NULL DEFAULT true
);

CREATE TABLE product_addon_categories (
  addon_id text NOT NULL REFERENCES product_addons(id) ON DELETE CASCADE,
  category_id text NOT NULL REFERENCES product_categories(id) ON DELETE CASCADE,
  PRIMARY KEY (addon_id, category_id)
);

CREATE TABLE promotions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  code text NOT NULL,
  description text NOT NULL DEFAULT '',
  discount_type text NOT NULL CHECK (discount_type IN ('percent', 'flat')),
  discount_value numeric(14,2) NOT NULL CHECK (discount_value >= 0),
  minimum_order_value numeric(14,2) NOT NULL DEFAULT 0 CHECK (minimum_order_value >= 0),
  active boolean NOT NULL DEFAULT true,
  starts_at timestamptz,
  ends_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX promotions_org_code_ci_idx
  ON promotions (organization_id, upper(code));

-- Stores editable organization-specific rates for manual works, ceiling,
-- finish schedules, and overrides to the shared product catalog.
CREATE TABLE rate_card_rates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  rate_key text NOT NULL,
  scope_type text NOT NULL
    CHECK (scope_type IN ('FALSE_CEILING', 'MANUAL_WORKS', 'WOODWORK', 'CATALOG')),
  product_id text REFERENCES products(id) ON DELETE SET NULL,
  quality_name text NOT NULL DEFAULT '',
  finish_name text NOT NULL DEFAULT '',
  unit_type text NOT NULL DEFAULT '',
  rate numeric(14,2) NOT NULL CHECK (rate >= 0),
  material_spec text NOT NULL DEFAULT '',
  active boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, rate_key, quality_name, finish_name)
);

CREATE TABLE clients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name text NOT NULL,
  phone text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  address text NOT NULL DEFAULT '',
  city text NOT NULL DEFAULT '',
  designer_name text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, organization_id)
);

-- A Project is the app's current project/quotation aggregate. client_snapshot
-- keeps the issued quotation's customer details stable if the client record changes.
CREATE TABLE projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  client_id uuid,
  legacy_id text,
  name text NOT NULL,
  tier text NOT NULL DEFAULT 'Standard',
  status text NOT NULL DEFAULT 'Draft' CHECK (status IN ('Draft', 'Sent', 'Approved')),
  property_type text NOT NULL DEFAULT '',
  carpet_area numeric(12,3) CHECK (carpet_area >= 0),
  quotation_number text,
  version_suffix text,
  valid_until date,
  pdf_theme text NOT NULL DEFAULT 'STANDARD',
  active_scope text NOT NULL DEFAULT 'FALSE_CEILING'
    CHECK (active_scope IN ('FALSE_CEILING', 'MANUAL_WORKS', 'MODULAR', 'ACCESSORIES', 'APPLIANCES', 'OTHERS', 'SUMMARY')),
  client_snapshot jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  archived_at timestamptz,
  UNIQUE (id, organization_id),
  UNIQUE (organization_id, legacy_id),
  UNIQUE (organization_id, quotation_number, version_suffix),
  FOREIGN KEY (client_id, organization_id)
    REFERENCES clients(id, organization_id) ON DELETE RESTRICT
);

CREATE TABLE project_rooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  project_id uuid NOT NULL,
  legacy_id text,
  name text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  length_ft numeric(10,3),
  width_ft numeric(10,3),
  led_rope_length_ft numeric(10,3),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, organization_id),
  UNIQUE (project_id, legacy_id),
  FOREIGN KEY (project_id, organization_id)
    REFERENCES projects(id, organization_id) ON DELETE CASCADE
);

CREATE TABLE project_room_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  room_id uuid NOT NULL,
  legacy_id text,
  product_id text REFERENCES products(id) ON DELETE SET NULL,
  product_snapshot jsonb NOT NULL DEFAULT '{}'::jsonb,
  tier_name text NOT NULL DEFAULT 'Standard',
  length_ft numeric(10,3) NOT NULL DEFAULT 0,
  width_ft numeric(10,3) NOT NULL DEFAULT 0,
  quantity numeric(12,3) NOT NULL DEFAULT 1 CHECK (quantity >= 0),
  custom_price numeric(14,2) CHECK (custom_price >= 0),
  auto_added boolean NOT NULL DEFAULT false,
  custom_name text,
  custom_unit_type text CHECK (custom_unit_type IN ('per_sqft', 'per_rft', 'per_unit')),
  custom_spec text,
  sort_order integer NOT NULL DEFAULT 0,
  FOREIGN KEY (room_id, organization_id)
    REFERENCES project_rooms(id, organization_id) ON DELETE CASCADE,
  UNIQUE (id, organization_id),
  UNIQUE (room_id, legacy_id)
);

CREATE TABLE project_room_item_addons (
  organization_id uuid NOT NULL,
  room_item_id uuid NOT NULL,
  addon_id text NOT NULL REFERENCES product_addons(id) ON DELETE RESTRICT,
  addon_snapshot jsonb NOT NULL DEFAULT '{}'::jsonb,
  PRIMARY KEY (room_item_id, addon_id),
  FOREIGN KEY (room_item_id, organization_id)
    REFERENCES project_room_items(id, organization_id) ON DELETE CASCADE
);

-- Optional persisted cart for the legacy CartService flow; current project-based
-- quotations use projects and quotation_scopes instead.
CREATE TABLE shopping_carts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  owner_user_id uuid,
  customer_snapshot jsonb NOT NULL DEFAULT '{}'::jsonb,
  promo_code text NOT NULL DEFAULT '',
  promo_result jsonb,
  manual_discount_percent numeric(6,3) NOT NULL DEFAULT 0 CHECK (manual_discount_percent >= 0),
  installation_charge numeric(14,2) NOT NULL DEFAULT 0 CHECK (installation_charge >= 0),
  transport_charge numeric(14,2) NOT NULL DEFAULT 0 CHECK (transport_charge >= 0),
  quotation_number text,
  quotation_date timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, organization_id)
);

CREATE TABLE shopping_cart_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  cart_id uuid NOT NULL,
  legacy_id text,
  product_id text REFERENCES products(id) ON DELETE SET NULL,
  product_snapshot jsonb NOT NULL DEFAULT '{}'::jsonb,
  tier_snapshot jsonb NOT NULL DEFAULT '{}'::jsonb,
  dimensions jsonb NOT NULL DEFAULT '{}'::jsonb,
  quantity numeric(12,3) NOT NULL DEFAULT 1 CHECK (quantity >= 0),
  selected_addons jsonb NOT NULL DEFAULT '[]'::jsonb,
  room_label text NOT NULL DEFAULT '',
  sort_order integer NOT NULL DEFAULT 0,
  FOREIGN KEY (cart_id, organization_id)
    REFERENCES shopping_carts(id, organization_id) ON DELETE CASCADE,
  UNIQUE (cart_id, legacy_id)
);

CREATE TABLE quotation_scopes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  project_id uuid NOT NULL,
  scope_type text NOT NULL
    CHECK (scope_type IN ('FALSE_CEILING', 'MANUAL_WORKS', 'WOODWORK', 'ACCESSORIES', 'APPLIANCES', 'OTHERS')),
  enabled boolean NOT NULL DEFAULT true,
  quality_tier text,
  sort_order integer NOT NULL DEFAULT 0,
  discount_percent numeric(6,3) NOT NULL DEFAULT 0 CHECK (discount_percent >= 0),
  gst_percent numeric(6,3) NOT NULL DEFAULT 0 CHECK (gst_percent >= 0),
  subtotal_standard numeric(14,2) NOT NULL DEFAULT 0,
  subtotal_discounted numeric(14,2) NOT NULL DEFAULT 0,
  extras_total numeric(14,2) NOT NULL DEFAULT 0,
  total_standard numeric(14,2) NOT NULL DEFAULT 0,
  total_discounted numeric(14,2) NOT NULL DEFAULT 0,
  gst_standard numeric(14,2) NOT NULL DEFAULT 0,
  gst_discounted numeric(14,2) NOT NULL DEFAULT 0,
  grand_total_standard numeric(14,2) NOT NULL DEFAULT 0,
  grand_total numeric(14,2) NOT NULL DEFAULT 0,
  savings_total numeric(14,2) NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, organization_id),
  UNIQUE (id, organization_id, scope_type),
  UNIQUE (project_id, scope_type),
  FOREIGN KEY (project_id, organization_id)
    REFERENCES projects(id, organization_id) ON DELETE CASCADE
);

CREATE TABLE false_ceiling_scope_details (
  scope_id uuid PRIMARY KEY,
  organization_id uuid NOT NULL,
  scope_type text NOT NULL DEFAULT 'FALSE_CEILING' CHECK (scope_type = 'FALSE_CEILING'),
  rate_per_sft numeric(14,2) NOT NULL DEFAULT 0,
  electrician_charges numeric(14,2) NOT NULL DEFAULT 0,
  profile_light_points numeric(12,3) NOT NULL DEFAULT 0,
  profile_light_rate numeric(14,2) NOT NULL DEFAULT 0,
  electrical_material_rate numeric(14,2) NOT NULL DEFAULT 0,
  painting_rate numeric(14,2) NOT NULL DEFAULT 0,
  wooden_ceiling_sft numeric(12,3) NOT NULL DEFAULT 0,
  wooden_ceiling_rate numeric(14,2) NOT NULL DEFAULT 0,
  wallpaper_sft numeric(12,3) NOT NULL DEFAULT 0,
  wallpaper_rate numeric(14,2) NOT NULL DEFAULT 0,
  floor_protection numeric(14,2) NOT NULL DEFAULT 0,
  transportation numeric(14,2) NOT NULL DEFAULT 0,
  total_billable_sft numeric(12,3) NOT NULL DEFAULT 0,
  total_billable_rft numeric(12,3) NOT NULL DEFAULT 0,
  rooms_total_standard numeric(14,2) NOT NULL DEFAULT 0,
  rooms_total_discounted numeric(14,2) NOT NULL DEFAULT 0,
  rooms_total numeric(14,2) NOT NULL DEFAULT 0,
  profile_light_total numeric(14,2) NOT NULL DEFAULT 0,
  electrical_material_total numeric(14,2) NOT NULL DEFAULT 0,
  ceiling_painting_total numeric(14,2) NOT NULL DEFAULT 0,
  wooden_ceiling_total numeric(14,2) NOT NULL DEFAULT 0,
  wallpaper_total numeric(14,2) NOT NULL DEFAULT 0,
  subtotal numeric(14,2) NOT NULL DEFAULT 0,
  gst_amount_standard numeric(14,2) NOT NULL DEFAULT 0,
  gst_amount numeric(14,2) NOT NULL DEFAULT 0,
  version text NOT NULL DEFAULT 'v1' CHECK (version IN ('v1', 'v2')),
  extended_addons_seeded boolean NOT NULL DEFAULT false,
  FOREIGN KEY (scope_id, organization_id, scope_type)
    REFERENCES quotation_scopes(id, organization_id, scope_type) ON DELETE CASCADE
);

CREATE TABLE woodwork_scope_extras (
  scope_id uuid PRIMARY KEY,
  organization_id uuid NOT NULL,
  scope_type text NOT NULL CHECK (scope_type IN ('MANUAL_WORKS', 'WOODWORK')),
  design_charges numeric(14,2) NOT NULL DEFAULT 0,
  countertop_granite text NOT NULL DEFAULT '',
  hettich_hinges_rate numeric(14,2) NOT NULL DEFAULT 0,
  hettich_hinges_total numeric(14,2) NOT NULL DEFAULT 0,
  hettich_hinges_locked boolean NOT NULL DEFAULT false,
  hettich_hinges_area numeric(12,3) NOT NULL DEFAULT 0,
  salice_hinges_rate numeric(14,2) NOT NULL DEFAULT 0,
  salice_hinges_area numeric(12,3) NOT NULL DEFAULT 0,
  salice_hinges_total numeric(14,2) NOT NULL DEFAULT 0,
  packing numeric(14,2) NOT NULL DEFAULT 0,
  transport numeric(14,2) NOT NULL DEFAULT 0,
  cleaning numeric(14,2) NOT NULL DEFAULT 0,
  accessories_total numeric(14,2) NOT NULL DEFAULT 0,
  handles_quantity numeric(12,3) NOT NULL DEFAULT 0,
  handles_rate numeric(14,2) NOT NULL DEFAULT 0,
  stiffeners_quantity numeric(12,3) NOT NULL DEFAULT 0,
  stiffeners_rate numeric(14,2) NOT NULL DEFAULT 0,
  lower_electrical numeric(14,2) NOT NULL DEFAULT 0,
  profile_lights_rft numeric(12,3) NOT NULL DEFAULT 0,
  profile_lights_rate numeric(14,2) NOT NULL DEFAULT 0,
  indirect_profile_lights_rft numeric(12,3) NOT NULL DEFAULT 0,
  indirect_profile_lights_rate numeric(14,2) NOT NULL DEFAULT 0,
  indirect_profile_lights_seeded boolean NOT NULL DEFAULT false,
  FOREIGN KEY (scope_id, organization_id, scope_type)
    REFERENCES quotation_scopes(id, organization_id, scope_type) ON DELETE CASCADE
);

CREATE TABLE scope_rooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  scope_id uuid NOT NULL,
  legacy_id text,
  room_name text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  length_ft numeric(10,3),
  width_ft numeric(10,3),
  gross_area_sft numeric(12,3),
  wastage_percent numeric(6,3),
  billable_sft numeric(12,3),
  rft_length numeric(10,3),
  rft_width numeric(10,3),
  rft numeric(12,3),
  total_rft numeric(12,3),
  manual_adjustment_sft numeric(12,3),
  adjustment_reason text,
  description text,
  rate numeric(14,2),
  total numeric(14,2),
  subtotal_standard numeric(14,2) NOT NULL DEFAULT 0,
  subtotal_discounted numeric(14,2) NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, scope_id, organization_id),
  UNIQUE (scope_id, legacy_id),
  FOREIGN KEY (scope_id, organization_id)
    REFERENCES quotation_scopes(id, organization_id) ON DELETE CASCADE
);

CREATE TABLE scope_groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  scope_id uuid NOT NULL,
  scope_room_id uuid NOT NULL,
  legacy_id text,
  name text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  discount_percent numeric(6,3) NOT NULL DEFAULT 0 CHECK (discount_percent >= 0),
  subtotal_standard numeric(14,2) NOT NULL DEFAULT 0,
  subtotal_discounted numeric(14,2) NOT NULL DEFAULT 0,
  FOREIGN KEY (scope_room_id, scope_id, organization_id)
    REFERENCES scope_rooms(id, scope_id, organization_id) ON DELETE CASCADE,
  UNIQUE (id, scope_id, organization_id),
  UNIQUE (scope_room_id, legacy_id)
);

CREATE TABLE scope_line_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  scope_id uuid NOT NULL,
  scope_room_id uuid,
  scope_group_id uuid,
  legacy_id text,
  source_kind text NOT NULL DEFAULT 'work'
    CHECK (source_kind IN ('work', 'catalog', 'custom')),
  product_id text REFERENCES products(id) ON DELETE SET NULL,
  product_snapshot jsonb NOT NULL DEFAULT '{}'::jsonb,
  item_name text NOT NULL,
  description text NOT NULL DEFAULT '',
  quality_tier text,
  finish text NOT NULL DEFAULT '',
  brand text,
  model text,
  width_ft numeric(10,3),
  height_ft numeric(10,3),
  deduction_sft numeric(12,3) NOT NULL DEFAULT 0,
  area numeric(12,3) NOT NULL DEFAULT 0,
  quantity numeric(12,3) NOT NULL DEFAULT 1,
  unit_type text CHECK (unit_type IN ('sft', 'rft', 'nos', 'set', 'per_sqft', 'per_rft', 'per_unit', 'flat')),
  base_rate numeric(14,2) NOT NULL DEFAULT 0,
  net_rate numeric(14,2) NOT NULL DEFAULT 0,
  rate_override numeric(14,2),
  rate numeric(14,2) NOT NULL DEFAULT 0,
  standard_price numeric(14,2) NOT NULL DEFAULT 0,
  discounted_price numeric(14,2) NOT NULL DEFAULT 0,
  total numeric(14,2) NOT NULL DEFAULT 0,
  hinges boolean NOT NULL DEFAULT false,
  hinge_brand text CHECK (hinge_brand IN ('Hettich', 'Salice')),
  remarks text,
  custom_spec text,
  image_key text,
  sort_order integer NOT NULL DEFAULT 0,
  FOREIGN KEY (scope_id, organization_id)
    REFERENCES quotation_scopes(id, organization_id) ON DELETE CASCADE,
  FOREIGN KEY (scope_room_id, scope_id, organization_id)
    REFERENCES scope_rooms(id, scope_id, organization_id) ON DELETE CASCADE,
  FOREIGN KEY (scope_group_id, scope_id, organization_id)
    REFERENCES scope_groups(id, scope_id, organization_id) ON DELETE CASCADE,
  UNIQUE (id, organization_id)
);

CREATE TABLE scope_addon_lines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  scope_id uuid NOT NULL,
  legacy_id text,
  addon_kind text,
  label text NOT NULL,
  quantity numeric(12,3) NOT NULL DEFAULT 0,
  quantity_overridden boolean NOT NULL DEFAULT false,
  length_ft numeric(10,3) NOT NULL DEFAULT 0,
  width_ft numeric(10,3),
  rft numeric(12,3) NOT NULL DEFAULT 0,
  rate numeric(14,2) NOT NULL DEFAULT 0,
  total numeric(14,2) NOT NULL DEFAULT 0,
  thickness text,
  note text,
  requires_measurement boolean NOT NULL DEFAULT false,
  sort_order integer NOT NULL DEFAULT 0,
  FOREIGN KEY (scope_id, organization_id)
    REFERENCES quotation_scopes(id, organization_id) ON DELETE CASCADE,
  UNIQUE (scope_id, legacy_id)
);

CREATE TABLE payment_milestones (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  project_id uuid NOT NULL,
  legacy_id text,
  sort_order integer NOT NULL DEFAULT 0,
  label text NOT NULL,
  percentage numeric(6,3) CHECK (percentage BETWEEN 0 AND 100),
  amount numeric(14,2) NOT NULL DEFAULT 0 CHECK (amount >= 0),
  notes text NOT NULL DEFAULT '',
  is_token boolean NOT NULL DEFAULT false,
  FOREIGN KEY (project_id, organization_id)
    REFERENCES projects(id, organization_id) ON DELETE CASCADE,
  UNIQUE (project_id, legacy_id)
);

CREATE TABLE project_terms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  project_id uuid NOT NULL,
  sort_order integer NOT NULL,
  term_text text NOT NULL,
  FOREIGN KEY (project_id, organization_id)
    REFERENCES projects(id, organization_id) ON DELETE CASCADE,
  UNIQUE (project_id, sort_order)
);

CREATE TABLE project_assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  project_id uuid,
  asset_type text NOT NULL CHECK (asset_type IN ('quotation_pdf', 'image', 'attachment', 'logo')),
  storage_bucket text NOT NULL,
  object_key text NOT NULL,
  file_name text NOT NULL,
  content_type text NOT NULL DEFAULT 'application/octet-stream',
  file_size_bytes bigint CHECK (file_size_bytes >= 0),
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (project_id, organization_id)
    REFERENCES projects(id, organization_id) ON DELETE CASCADE,
  UNIQUE (organization_id, storage_bucket, object_key)
);

CREATE TABLE audit_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  actor_user_id uuid,
  entity_type text NOT NULL,
  entity_id uuid,
  action text NOT NULL,
  before_data jsonb,
  after_data jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX projects_org_created_idx ON projects (organization_id, created_at DESC);
CREATE INDEX projects_org_client_idx ON projects (organization_id, client_id);
CREATE INDEX project_rooms_project_idx ON project_rooms (project_id, sort_order);
CREATE INDEX project_room_items_room_idx ON project_room_items (room_id, sort_order);
CREATE INDEX quotation_scopes_project_idx ON quotation_scopes (project_id, sort_order);
CREATE INDEX scope_rooms_scope_idx ON scope_rooms (scope_id, sort_order);
CREATE INDEX scope_groups_room_idx ON scope_groups (scope_room_id, sort_order);
CREATE INDEX scope_line_items_scope_idx ON scope_line_items (scope_id, sort_order);
CREATE INDEX scope_addon_lines_scope_idx ON scope_addon_lines (scope_id, sort_order);
CREATE INDEX payment_milestones_project_idx ON payment_milestones (project_id, sort_order);
CREATE INDEX assets_project_idx ON project_assets (project_id, created_at DESC);
CREATE INDEX audit_events_org_created_idx ON audit_events (organization_id, created_at DESC);

CREATE FUNCTION set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER organizations_set_updated_at
  BEFORE UPDATE ON organizations
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER company_settings_set_updated_at
  BEFORE UPDATE ON company_settings
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER products_set_updated_at
  BEFORE UPDATE ON products
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER rate_card_rates_set_updated_at
  BEFORE UPDATE ON rate_card_rates
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER clients_set_updated_at
  BEFORE UPDATE ON clients
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER projects_set_updated_at
  BEFORE UPDATE ON projects
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER shopping_carts_set_updated_at
  BEFORE UPDATE ON shopping_carts
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER quotation_scopes_set_updated_at
  BEFORE UPDATE ON quotation_scopes
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

COMMIT;
