-- ============================================================================
-- Migration 003: Product Media Metadata, Order Items, Private Payment Proofs,
-- Payment Audit Logs, Private Storage Bucket, and Customer Isolation RLS
-- Non-destructive & idempotent (safe to re-run without overwriting prices/orders)
-- ============================================================================

-- 1. Extend public.products with image path, official Starlink source URL, and alt text
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS sku VARCHAR(64),
  ADD COLUMN IF NOT EXISTS image_path TEXT,
  ADD COLUMN IF NOT EXISTS official_source_url TEXT,
  ADD COLUMN IF NOT EXISTS image_alt TEXT,
  ADD COLUMN IF NOT EXISTS variant_label VARCHAR(120),
  ADD COLUMN IF NOT EXISTS cod_eligible BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS global_delivery_available BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS retired BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS metadata JSONB NOT NULL DEFAULT '{}'::jsonb;

-- Upsert all 10 active DSLink SKUs (preserves any existing production price/stock edits on conflict)
INSERT INTO public.products (
  id, sku, name, price, category, active, stock,
  image_path, official_source_url, image_alt, variant_label,
  cod_eligible, global_delivery_available, retired, metadata, updated_at
)
VALUES
  (
    'starlink-mini-kit',
    'DSL-SL-MINI-GLB',
    'Starlink Mini Global',
    21500,
    'purchase',
    TRUE,
    45,
    '/assets/catalog/starlink-mini-global-roam.jpg',
    'https://www.starlink.com/specifications?spec=5',
    'DSLink Starlink Mini Global portable kit with built-in Wi-Fi router and kickstand',
    'International Variant',
    TRUE,
    TRUE,
    FALSE,
    '{"surface":"light","artwork":"dslink_branded"}'::jsonb,
    NOW()
  ),
  (
    'starlink-standard-4x',
    'DSL-SL-STD4X-GLB',
    'Starlink Standard 4X Global',
    41500,
    'purchase',
    TRUE,
    30,
    '/assets/catalog/starlink-standard-4x-global.jpg',
    'https://www.starlink.com/specifications?spec=4',
    'DSLink Starlink Standard 4X Global Gen 3 Wi-Fi 6 hardware kit',
    'International Variant',
    TRUE,
    TRUE,
    FALSE,
    '{"surface":"light","artwork":"dslink_branded"}'::jsonb,
    NOW()
  ),
  (
    'starlink-standard-4x-bd-residential',
    'DSL-SL-STD4X-BD',
    'Starlink Standard 4X — Bangladesh Variant',
    25000,
    'purchase',
    TRUE,
    40,
    '/assets/catalog/starlink-standard-4x-bd-residential.png',
    'https://www.starlink.com/specifications?spec=4',
    'DSLink Starlink Standard 4X Bangladesh Variant Gen 3 Wi-Fi 6 kit',
    'Bangladesh Variant',
    TRUE,
    FALSE,
    FALSE,
    '{"surface":"light","artwork":"dslink_branded"}'::jsonb,
    NOW()
  ),
  (
    'starlink-rental-kit',
    'DSL-SL-STD4X-RENT',
    'Starlink Standard 4X Rental',
    3000,
    'rental',
    TRUE,
    50,
    '/assets/catalog/starlink-standard-4x-rental-kit.jpg',
    'https://www.starlink.com/specifications?spec=4',
    'DSLink Starlink Standard 4X Rental Kit Bangladesh activation offer',
    'One-time activation fee',
    FALSE,
    FALSE,
    FALSE,
    '{"surface":"light","artwork":"dslink_rental_branded","monthlyHardwareRentBdt":2800}'::jsonb,
    NOW()
  ),
  (
    'starlink-high-performance',
    'DSL-SL-FHP',
    'Starlink Flat High Performance Kit',
    145000,
    'purchase',
    TRUE,
    8,
    '/assets/catalog/starlink-high-performance.webp',
    'https://www.starlink.com/specifications?spec=3',
    'Starlink Flat High Performance enterprise satellite dish with wedge mount kit',
    'Enterprise Hardware Purchase',
    TRUE,
    TRUE,
    FALSE,
    '{"surface":"light","artwork":"official_starlink_hardware"}'::jsonb,
    NOW()
  ),
  (
    'router-mini',
    'DSL-ACC-RTR-MINI',
    'Router Mini | WiFi 5 Mesh Extender',
    9500,
    'accessory',
    TRUE,
    20,
    '/assets/catalog/router-mini.png',
    'https://www.starlink.com/specifications',
    'Starlink Router Mini compact Wi-Fi mesh extender on vertical stand',
    'Official Accessory',
    TRUE,
    TRUE,
    FALSE,
    '{"surface":"dark","artwork":"official_starlink_hardware"}'::jsonb,
    NOW()
  ),
  (
    'router-3',
    'DSL-ACC-RTR-GEN3',
    'Gen 3 Tri-Band Wi-Fi 6 Router',
    14500,
    'accessory',
    TRUE,
    15,
    '/assets/catalog/router-3.png',
    'https://www.starlink.com/specifications?spec=4',
    'Starlink Gen 3 Tri-Band Wi-Fi 6 Router with dual gigabit Ethernet ports',
    'Official Accessory',
    TRUE,
    TRUE,
    FALSE,
    '{"surface":"dark","artwork":"official_starlink_hardware"}'::jsonb,
    NOW()
  ),
  (
    'ethernet-adapter',
    'DSL-ACC-ETH-ADP',
    'Starlink Ethernet Adapter',
    5500,
    'accessory',
    TRUE,
    25,
    '/assets/catalog/ethernet-adapter.png',
    'https://www.starlink.com/specifications',
    'Starlink wired Gigabit RJ45 Ethernet Adapter accessory',
    'Official Accessory',
    TRUE,
    TRUE,
    FALSE,
    '{"surface":"dark","artwork":"official_starlink_hardware"}'::jsonb,
    NOW()
  ),
  (
    'cable-15m',
    'DSL-ACC-CBL-15M',
    'Starlink 15m Shielded Cable',
    6500,
    'accessory',
    TRUE,
    20,
    '/assets/catalog/cable-15m.png',
    'https://www.starlink.com/specifications?spec=4',
    'Starlink 15 meter weatherproof outdoor Gen 3 shielded replacement cable',
    'Official Accessory',
    TRUE,
    TRUE,
    FALSE,
    '{"surface":"dark","artwork":"official_starlink_hardware"}'::jsonb,
    NOW()
  ),
  (
    'cable-30m',
    'DSL-ACC-CBL-30M',
    'Starlink 30m Extended Cable',
    11500,
    'accessory',
    TRUE,
    15,
    '/assets/catalog/cable-30m.jpg',
    'https://www.starlink.com/specifications?spec=5',
    'Starlink 30 meter weatherproof outdoor extended cable',
    'Official Accessory',
    TRUE,
    TRUE,
    FALSE,
    '{"surface":"dark","artwork":"official_starlink_hardware","connectorNote":"Image depicts official Starlink 30m DC barrel cable (Mini). Verify connector variant if Gen 3 RJ45 45m cable is needed."}'::jsonb,
    NOW()
  )
ON CONFLICT (id) DO UPDATE
SET
  sku = EXCLUDED.sku,
  image_path = EXCLUDED.image_path,
  official_source_url = EXCLUDED.official_source_url,
  image_alt = EXCLUDED.image_alt,
  variant_label = EXCLUDED.variant_label,
  cod_eligible = EXCLUDED.cod_eligible,
  global_delivery_available = EXCLUDED.global_delivery_available,
  metadata = COALESCE(public.products.metadata, '{}'::jsonb) || EXCLUDED.metadata,
  updated_at = NOW();

-- 2. Add customer ownership columns to checkout_drafts & payment_requests
ALTER TABLE public.checkout_drafts
  ADD COLUMN IF NOT EXISTS customer_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS customer_email VARCHAR(255);

ALTER TABLE public.payment_requests
  ADD COLUMN IF NOT EXISTS customer_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS customer_email VARCHAR(255);

CREATE INDEX IF NOT EXISTS idx_payment_requests_customer_user_id ON public.payment_requests(customer_user_id);

-- 3. Normalized Order Items table (linked to public.orders)
CREATE TABLE IF NOT EXISTS public.order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id VARCHAR(100) NOT NULL REFERENCES public.orders(order_id) ON DELETE CASCADE,
  product_id VARCHAR(100) NOT NULL,
  sku VARCHAR(64),
  product_name VARCHAR(255) NOT NULL,
  variant_label VARCHAR(120),
  quantity INT NOT NULL DEFAULT 1 CHECK (quantity > 0),
  unit_price NUMERIC(12, 2) NOT NULL DEFAULT 0,
  line_total NUMERIC(12, 2) NOT NULL DEFAULT 0,
  currency VARCHAR(10) NOT NULL DEFAULT 'BDT',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (order_id, product_id)
);

CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON public.order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_order_items_product_id ON public.order_items(product_id);

-- 4. Payment Proofs table (metadata for files stored in private Storage bucket 'payment-proofs')
CREATE TABLE IF NOT EXISTS public.payment_proofs (
  id VARCHAR(120) PRIMARY KEY,
  payment_request_id VARCHAR(120),
  order_id VARCHAR(100),
  draft_id VARCHAR(100),
  customer_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  customer_email VARCHAR(255),
  storage_bucket VARCHAR(64) NOT NULL DEFAULT 'payment-proofs',
  storage_path TEXT NOT NULL,
  file_name VARCHAR(255) NOT NULL,
  mime_type VARCHAR(100) NOT NULL,
  file_size_bytes BIGINT NOT NULL DEFAULT 0,
  trx_id VARCHAR(120),
  payment_method VARCHAR(50),
  expected_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  currency VARCHAR(10) NOT NULL DEFAULT 'BDT',
  status VARCHAR(40) NOT NULL DEFAULT 'pending_verification'
    CHECK (status IN ('pending_verification', 'verified', 'rejected')),
  verified_by TEXT,
  verified_at TIMESTAMPTZ,
  rejection_reason TEXT,
  audit_history JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_payment_proofs_request_id ON public.payment_proofs(payment_request_id);
CREATE INDEX IF NOT EXISTS idx_payment_proofs_order_id ON public.payment_proofs(order_id);
CREATE INDEX IF NOT EXISTS idx_payment_proofs_customer_user_id ON public.payment_proofs(customer_user_id);
CREATE INDEX IF NOT EXISTS idx_payment_proofs_status ON public.payment_proofs(status);

-- 5. Payment Audit Logs table (append-only audit history for verification & provider callbacks)
CREATE TABLE IF NOT EXISTS public.payment_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_request_id VARCHAR(120),
  order_id VARCHAR(100),
  draft_id VARCHAR(100),
  event_type VARCHAR(64) NOT NULL,
  actor TEXT NOT NULL,
  previous_status VARCHAR(40),
  next_status VARCHAR(40),
  expected_amount NUMERIC(12, 2),
  verified_amount NUMERIC(12, 2),
  currency VARCHAR(10) DEFAULT 'BDT',
  payment_method VARCHAR(50),
  reference VARCHAR(160),
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_payment_audit_logs_request_id ON public.payment_audit_logs(payment_request_id);
CREATE INDEX IF NOT EXISTS idx_payment_audit_logs_order_id ON public.payment_audit_logs(order_id);
CREATE INDEX IF NOT EXISTS idx_payment_audit_logs_created_at ON public.payment_audit_logs(created_at DESC);

-- 6. Private Supabase Storage bucket for payment proofs (NOT public; short-lived signed URLs only)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'payment-proofs',
  'payment-proofs',
  FALSE,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
ON CONFLICT (id) DO UPDATE
SET
  public = FALSE,
  file_size_limit = 5242880,
  allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];

-- 7. Harden Row Level Security (strict customer isolation & private storage access)
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_proofs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_audit_logs ENABLE ROW LEVEL SECURITY;

-- Refine orders SELECT policy so empty customer_email never matches empty JWT email
DROP POLICY IF EXISTS "orders_select_owner_or_staff" ON public.orders;
CREATE POLICY "orders_select_owner_or_staff"
  ON public.orders
  FOR SELECT
  TO authenticated
  USING (
    customer_user_id = auth.uid()
    OR (
      NULLIF(TRIM(COALESCE(customer_email, '')), '') IS NOT NULL
      AND LOWER(TRIM(customer_email)) = LOWER(NULLIF(TRIM(COALESCE(auth.jwt() ->> 'email', '')), ''))
    )
    OR public.is_dslink_staff()
  );

-- Order Items: authenticated customer reads items of their own orders; staff reads all
DROP POLICY IF EXISTS "order_items_select_owner_or_staff" ON public.order_items;
CREATE POLICY "order_items_select_owner_or_staff"
  ON public.order_items
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.orders o
      WHERE o.order_id = order_items.order_id
        AND (
          o.customer_user_id = auth.uid()
          OR (
            NULLIF(TRIM(COALESCE(o.customer_email, '')), '') IS NOT NULL
            AND LOWER(TRIM(o.customer_email)) = LOWER(NULLIF(TRIM(COALESCE(auth.jwt() ->> 'email', '')), ''))
          )
          OR public.is_dslink_staff()
        )
    )
  );

-- Payment Requests: authenticated owner or staff only (guest access via unguessable token handled server-side)
DROP POLICY IF EXISTS "payment_requests_select_owner_or_staff" ON public.payment_requests;
CREATE POLICY "payment_requests_select_owner_or_staff"
  ON public.payment_requests
  FOR SELECT
  TO authenticated
  USING (
    customer_user_id = auth.uid()
    OR (
      NULLIF(TRIM(COALESCE(customer_email, '')), '') IS NOT NULL
      AND LOWER(TRIM(customer_email)) = LOWER(NULLIF(TRIM(COALESCE(auth.jwt() ->> 'email', '')), ''))
    )
    OR public.is_dslink_staff()
  );

-- Payment Proofs: strict isolation — only owner or verified staff can read metadata; zero anon read
DROP POLICY IF EXISTS "payment_proofs_select_owner_or_staff" ON public.payment_proofs;
CREATE POLICY "payment_proofs_select_owner_or_staff"
  ON public.payment_proofs
  FOR SELECT
  TO authenticated
  USING (
    customer_user_id = auth.uid()
    OR (
      NULLIF(TRIM(COALESCE(customer_email, '')), '') IS NOT NULL
      AND LOWER(TRIM(customer_email)) = LOWER(NULLIF(TRIM(COALESCE(auth.jwt() ->> 'email', '')), ''))
    )
    OR EXISTS (
      SELECT 1
      FROM public.orders o
      WHERE o.order_id = payment_proofs.order_id
        AND (
          o.customer_user_id = auth.uid()
          OR (
            NULLIF(TRIM(COALESCE(o.customer_email, '')), '') IS NOT NULL
            AND LOWER(TRIM(o.customer_email)) = LOWER(NULLIF(TRIM(COALESCE(auth.jwt() ->> 'email', '')), ''))
          )
        )
    )
    OR public.is_dslink_staff()
  );

-- Payment Audit Logs: staff reads all; authenticated customer reads logs tied to their own order
DROP POLICY IF EXISTS "payment_audit_logs_select_owner_or_staff" ON public.payment_audit_logs;
CREATE POLICY "payment_audit_logs_select_owner_or_staff"
  ON public.payment_audit_logs
  FOR SELECT
  TO authenticated
  USING (
    public.is_dslink_staff()
    OR EXISTS (
      SELECT 1
      FROM public.orders o
      WHERE o.order_id = payment_audit_logs.order_id
        AND (
          o.customer_user_id = auth.uid()
          OR (
            NULLIF(TRIM(COALESCE(o.customer_email, '')), '') IS NOT NULL
            AND LOWER(TRIM(o.customer_email)) = LOWER(NULLIF(TRIM(COALESCE(auth.jwt() ->> 'email', '')), ''))
          )
        )
    )
  );

-- Private Storage bucket RLS: NO public/anon reads; only verified staff or proof owner can read
DROP POLICY IF EXISTS "payment_proofs_storage_select_owner_or_staff" ON storage.objects;
CREATE POLICY "payment_proofs_storage_select_owner_or_staff"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'payment-proofs'
    AND (
      public.is_dslink_staff()
      OR EXISTS (
        SELECT 1
        FROM public.payment_proofs pp
        WHERE pp.storage_bucket = 'payment-proofs'
          AND pp.storage_path = storage.objects.name
          AND (
            pp.customer_user_id = auth.uid()
            OR (
              NULLIF(TRIM(COALESCE(pp.customer_email, '')), '') IS NOT NULL
              AND LOWER(TRIM(pp.customer_email)) = LOWER(NULLIF(TRIM(COALESCE(auth.jwt() ->> 'email', '')), ''))
            )
          )
      )
    )
  );
