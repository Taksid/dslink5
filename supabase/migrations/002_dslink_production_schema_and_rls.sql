-- ============================================================================
-- Migration 002: DSLink Production Schema, Staff Roles, Knowledge Base FAQs & Strict RLS
-- Non-destructive & idempotent (safe to re-run on existing Supabase projects)
-- ============================================================================

-- 1. Extend public.orders for full server-validated checkout & idempotency
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS idempotency_key VARCHAR(128),
  ADD COLUMN IF NOT EXISTS invoice_number VARCHAR(64),
  ADD COLUMN IF NOT EXISTS order_access_token VARCHAR(128),
  ADD COLUMN IF NOT EXISTS country_code VARCHAR(10) DEFAULT 'BD',
  ADD COLUMN IF NOT EXISTS currency VARCHAR(10) DEFAULT 'BDT',
  ADD COLUMN IF NOT EXISTS payment_method VARCHAR(50) DEFAULT 'dslink_pay',
  ADD COLUMN IF NOT EXISTS payment_status VARCHAR(64) DEFAULT 'Pending',
  ADD COLUMN IF NOT EXISTS fulfillment_status VARCHAR(64) DEFAULT 'Pending',
  ADD COLUMN IF NOT EXISTS subtotal NUMERIC(12, 2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS shipping_fee NUMERIC(12, 2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS paid_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS remaining_balance NUMERIC(12, 2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS items JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS customer_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_idempotency_key_unique
  ON public.orders(idempotency_key)
  WHERE idempotency_key IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_orders_created_at ON public.orders(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_customer_user_id ON public.orders(customer_user_id);

-- 2. Checkout Drafts table (persists drafts across serverless invocations before payment completes)
CREATE TABLE IF NOT EXISTS public.checkout_drafts (
  draft_id VARCHAR(100) PRIMARY KEY,
  idempotency_key VARCHAR(128),
  invoice_number VARCHAR(64),
  status VARCHAR(40) NOT NULL DEFAULT 'draft',
  final_order_id VARCHAR(100),
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_checkout_drafts_idempotency ON public.checkout_drafts(idempotency_key);
CREATE INDEX IF NOT EXISTS idx_checkout_drafts_created_at ON public.checkout_drafts(created_at DESC);

-- 3. Payment Requests table (persists /pay/:token links across Vercel serverless cold starts)
CREATE TABLE IF NOT EXISTS public.payment_requests (
  id VARCHAR(120) PRIMARY KEY,
  token VARCHAR(128) UNIQUE NOT NULL,
  request_ref VARCHAR(100) NOT NULL,
  order_id VARCHAR(100),
  draft_id VARCHAR(100),
  idempotency_key VARCHAR(128),
  status VARCHAR(40) NOT NULL DEFAULT 'pending',
  currency VARCHAR(10) NOT NULL DEFAULT 'BDT',
  requested_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_payment_requests_token ON public.payment_requests(token);
CREATE INDEX IF NOT EXISTS idx_payment_requests_idempotency ON public.payment_requests(idempotency_key);
CREATE INDEX IF NOT EXISTS idx_payment_requests_order_id ON public.payment_requests(order_id);

-- 4. Staff & Agent Profiles table (server-controlled RBAC linked to auth.users)
CREATE TABLE IF NOT EXISTS public.staff_profiles (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'agent' CHECK (role IN ('admin', 'superadmin', 'agent', 'support_agent', 'retailer')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'invited')),
  created_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_staff_profiles_role_status ON public.staff_profiles(role, status);
CREATE INDEX IF NOT EXISTS idx_staff_profiles_email_lower ON public.staff_profiles(LOWER(email));

-- 5. Knowledge Base FAQs table (Bangla & English chat replies without external AI API)
CREATE TABLE IF NOT EXISTS public.knowledge_base_faqs (
  id TEXT PRIMARY KEY,
  category TEXT NOT NULL DEFAULT 'general',
  question_en TEXT NOT NULL,
  question_bn TEXT NOT NULL,
  answer_en TEXT NOT NULL,
  answer_bn TEXT NOT NULL,
  keywords TEXT[] NOT NULL DEFAULT '{}',
  published BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INT NOT NULL DEFAULT 100,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_kb_faqs_published_sort
  ON public.knowledge_base_faqs(published, sort_order);

-- Seed core published Bangla & English FAQs (non-destructive: preserves existing edits)
INSERT INTO public.knowledge_base_faqs (id, category, question_en, question_bn, answer_en, answer_bn, keywords, published, sort_order)
VALUES
  (
    'faq-kit-prices',
    'pricing',
    'What are the current Starlink kit prices at DSLink?',
    'DSLink-এ Starlink কিটের বর্তমান দাম কত?',
    'Current official DSLink hardware prices (one-time hardware cost; monthly Starlink subscription is billed separately):
• Starlink Mini Global (International Variant): ৳21,500
• Starlink Standard 4X Bangladesh Variant: ৳25,000
• Starlink Standard 4X Global (International Variant): ৳41,500
• Starlink Standard 4X Rental (Bangladesh Only): ৳3,000 initial activation fee + ৳2,800/month hardware rental.',
    'DSLink-এর বর্তমান অফিশিয়াল হার্ডওয়্যার মূল্য (এককালীন হার্ডওয়্যার মূল্য; মাসিক Starlink সাবস্ক্রিপশন আলাদা):
• Starlink Mini Global (ইন্টারন্যাশনাল ভ্যারিয়েন্ট): ৳21,500
• Starlink Standard 4X Bangladesh Variant: ৳25,000
• Starlink Standard 4X Global (ইন্টারন্যাশনাল ভ্যারিয়েন্ট): ৳41,500
• Starlink Standard 4X Rental (শুধুমাত্র বাংলাদেশ): ৳3,000 প্রাথমিক অ্যাক্টিভেশন ফি + ৳2,800/মাস হার্ডওয়্যার রেন্টাল।',
    ARRAY['price', 'pricing', 'cost', 'dam', 'koto', 'দাম', 'কত', 'mini', 'standard', '4x', 'kit', 'কিট'],
    TRUE,
    10
  ),
  (
    'faq-rental-plan',
    'rental',
    'How does the Starlink Standard 4X Rental work?',
    'Starlink Standard 4X রেন্টাল কীভাবে কাজ করে?',
    'Starlink Rental is available in Bangladesh only for Starlink Standard 4X:
• Initial Activation Fee: ৳3,000 (one-time)
• Hardware Rental: ৳2,800/month
• Monthly Starlink Residential subscription is billed separately (Residential Lite ৳4,200/month or Residential ৳6,000/month).
• Fixed residential location only (not for roaming) and prepaid via Bangla QR / bank (no COD on rentals).',
    'Starlink রেন্টাল শুধুমাত্র বাংলাদেশে Starlink Standard 4X কিটের জন্য প্রযোজ্য:
• প্রাথমিক অ্যাক্টিভেশন ফি: ৳3,000 (এককালীন)
• হার্ডওয়্যার রেন্টাল: ৳2,800/মাস
• মাসিক Starlink রেসিডেন্সিয়াল সাবস্ক্রিপশন আলাদা (Residential Lite ৳4,200/মাস অথবা Residential ৳6,000/মাস)।
• শুধুমাত্র নির্দিষ্ট আবাসিক ঠিকানায় ব্যবহারযোগ্য (রোমিং নয়) এবং Bangla QR বা ব্যাংক পেমেন্ট প্রযোজ্য (রেন্টালে COD নেই)।',
    ARRAY['rental', 'rent', 'vara', 'ভাড়া', 'রেন্টাল', '3000', '2800', 'activation'],
    TRUE,
    20
  ),
  (
    'faq-roaming-plans',
    'roaming',
    'What is the difference between Normal Roam Unlimited and Special Long-Term Roam Unlimited?',
    'Normal Roam Unlimited এবং Special Long-Term Roam Unlimited-এর মধ্যে পার্থক্য কী?',
    'DSLink supports two Roam Unlimited options on eligible International Variant kits (Mini Global ৳21,500 or Standard 4X Global ৳41,500):
• Normal Roam Unlimited: ৳12,000/month (may face location restrictions after ~30–60 days outside the registered country).
• Special Long-Term Roam Unlimited: ৳25,000/month for continuous long-term international roaming (12+ months), paid directly through your Starlink account, subject to Starlink coverage and policies.',
    'যোগ্য ইন্টারন্যাশনাল ভ্যারিয়েন্ট কিটে (Mini Global ৳21,500 বা Standard 4X Global ৳41,500) দুটি রোমিং অপশন রয়েছে:
• Normal Roam Unlimited: ৳12,000/মাস (নিবন্ধিত দেশের বাইরে ~৩০–৬০ দিন পর লোকেশন রেস্ট্রিকশন হতে পারে)।
• Special Long-Term Roam Unlimited: ৳25,000/মাস — দীর্ঘমেয়াদি নিরবচ্ছিন্ন আন্তর্জাতিক রোমিংয়ের (১২+ মাস) জন্য, সরাসরি আপনার Starlink অ্যাকাউন্ট থেকে পেমেন্টযোগ্য (Starlink কভারেজ ও নীতিমালা সাপেক্ষে)।',
    ARRAY['roam', 'roaming', 'global', 'international', 'abroad', 'রোম', 'রোমিং', 'বিদেশ', '12000', '25000'],
    TRUE,
    30
  ),
  (
    'faq-delivery-cod',
    'delivery',
    'How do shipping, delivery times, and Cash on Delivery (COD) work?',
    'ডেলিভারি চার্জ, সময় এবং ক্যাশ অন ডেলিভারি (COD) কীভাবে কাজ করে?',
    '• Inside Bangladesh: FREE delivery on hardware kit purchases via Steadfast Courier & Pathao Courier, with Cash on Delivery (COD) available for eligible hardware purchases (no COD on rentals).
• Worldwide Shipping: Flat ৳2,500 via DHL Express or FedEx (prepaid via Card / DSLink Pay). Worldwide shipping covers hardware delivery; Starlink activation depends on destination coverage and local rules.',
    '• বাংলাদেশের ভেতরে: হার্ডওয়্যার কিট ক্রয়ে Steadfast Courier ও Pathao Courier-এর মাধ্যমে ফ্রি ডেলিভারি এবং যোগ্য অর্ডারে ক্যাশ অন ডেলিভারি (COD) সুবিধা রয়েছে (রেন্টালে COD নেই)।
• বিশ্বব্যাপী ডেলিভারি: DHL Express বা FedEx-এ ৳2,500 শিপিং চার্জ (প্রিপেইড)।',
    ARRAY['delivery', 'shipping', 'cod', 'cash on delivery', 'courier', 'steadfast', 'pathao', 'dhl', 'fedex', 'ডেলিভারি', 'কুরিয়ার', 'শিপিং'],
    TRUE,
    40
  ),
  (
    'faq-payment-methods',
    'payment',
    'Which payment methods are accepted on DSLink Pay?',
    'DSLink Pay-তে কোন কোন পেমেন্ট মাধ্যম গ্রহণ করা হয়?',
    'DSLink Pay accepts Bangla QR (bKash, Nagad, Rocket, upay, and supported BD bank apps), City Bank / NPSB bank transfer, Cash on Delivery (for eligible BD purchase orders), and international Visa / Mastercard / Amex card checkout when enabled. Payments are marked confirmed only after backend verification.',
    'DSLink Pay-তে Bangla QR (bKash, Nagad, Rocket, upay এবং ব্যাংক অ্যাপ), City Bank / NPSB ব্যাংক ট্রান্সফার, যোগ্য বাংলাদেশি হার্ডওয়্যার অর্ডারে Cash on Delivery (COD), এবং অনুমোদিত ইন্টারন্যাশনাল কার্ড পেমেন্ট গ্রহণ করা হয়। ব্যাকএন্ড ভেরিফিকেশনের পরই পেমেন্ট কনফার্ম হয়।',
    ARRAY['payment', 'pay', 'bkash', 'nagad', 'rocket', 'upay', 'bangla qr', 'npsb', 'bank', 'card', 'stripe', 'পেমেন্ট', 'বিকাশ', 'নগদ', 'ব্যাংক'],
    TRUE,
    50
  ),
  (
    'faq-warranty-support',
    'warranty',
    'What warranty and technical support does DSLink provide?',
    'DSLink কী ধরনের ওয়ারেন্টি ও টেকনিক্যাল সাপোর্ট দেয়?',
    'All purchased Starlink kits from DSLink include hardware authenticity verification, setup guidance, and warranty claim support through our Warranty Portal (/warranty). You can also open a written support ticket anytime or reach our support team on WhatsApp (+880 1326-370218).',
    'DSLink থেকে ক্রয়কৃত প্রতিটি Starlink কিটে জেনুইন হার্ডওয়্যার ভেরিফিকেশন, সেটআপ গাইড এবং ওয়ারেন্টি পোর্টাল (/warranty)-এর মাধ্যমে সাপোর্ট দেওয়া হয়। যেকোনো সমস্যায় লিখিত সাপোর্ট টিকিট খুলুন অথবা WhatsApp (+880 1326-370218)-এ যোগাযোগ করুন।',
    ARRAY['warranty', 'guarantee', 'support', 'broken', 'replace', 'claim', 'ওয়ারেন্টি', 'সাপোর্ট', 'সমস্যা', 'রিপ্লেস'],
    TRUE,
    60
  )
ON CONFLICT (id) DO NOTHING;

-- 6. Strict Row Level Security (RLS) Helpers & Narrowly Scoped Policies
-- Note: Supabase service_role bypasses RLS automatically; never grant anon/authenticated USING (true) write policies!

CREATE OR REPLACE FUNCTION public.is_dslink_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.staff_profiles
    WHERE user_id = auth.uid()
      AND role IN ('admin', 'superadmin')
      AND status = 'active'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_dslink_staff()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.staff_profiles
    WHERE user_id = auth.uid()
      AND role IN ('admin', 'superadmin', 'agent', 'support_agent')
      AND status = 'active'
  );
$$;

ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.checkout_drafts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.knowledge_base_faqs ENABLE ROW LEVEL SECURITY;

-- Drop overly permissive policies from 001_initial_schema.sql
DROP POLICY IF EXISTS "Allow public order creation" ON public.orders;
DROP POLICY IF EXISTS "Allow public order read by order_id" ON public.orders;
DROP POLICY IF EXISTS "Allow service role full access on orders" ON public.orders;
DROP POLICY IF EXISTS "Allow public support ticket creation" ON public.support_tickets;
DROP POLICY IF EXISTS "Allow public support ticket read" ON public.support_tickets;
DROP POLICY IF EXISTS "Allow service role full access on support_tickets" ON public.support_tickets;
DROP POLICY IF EXISTS "Allow public product read" ON public.products;
DROP POLICY IF EXISTS "Allow service role full access on products" ON public.products;

-- Orders: authenticated owners can view their own orders; verified staff/admins can view all orders.
-- All order creation/updates go through the server API (service_role) so prices & totals are always server-calculated.
DROP POLICY IF EXISTS "orders_select_owner_or_staff" ON public.orders;
CREATE POLICY "orders_select_owner_or_staff"
  ON public.orders
  FOR SELECT
  TO authenticated
  USING (
    customer_user_id = auth.uid()
    OR LOWER(COALESCE(customer_email, '')) = LOWER(COALESCE(auth.jwt() ->> 'email', ''))
    OR public.is_dslink_staff()
  );

-- Staff Profiles: users can view their own profile; verified admins can view all staff profiles.
-- Role assignment/creation is strictly server-controlled via service_role API.
DROP POLICY IF EXISTS "staff_profiles_select_self_or_admin" ON public.staff_profiles;
CREATE POLICY "staff_profiles_select_self_or_admin"
  ON public.staff_profiles
  FOR SELECT
  TO authenticated
  USING (user_id = auth.uid() OR public.is_dslink_admin());

-- Products: public read of active catalog products only; writes via server service_role.
DROP POLICY IF EXISTS "products_public_read_active" ON public.products;
CREATE POLICY "products_public_read_active"
  ON public.products
  FOR SELECT
  TO anon, authenticated
  USING (active = TRUE OR public.is_dslink_admin());

-- Support Tickets: verified staff/admins can view tickets; creation via server API.
DROP POLICY IF EXISTS "support_tickets_staff_select" ON public.support_tickets;
CREATE POLICY "support_tickets_staff_select"
  ON public.support_tickets
  FOR SELECT
  TO authenticated
  USING (public.is_dslink_staff());

-- Knowledge Base FAQs: public read of published FAQs only; writes via server admin API.
DROP POLICY IF EXISTS "kb_faqs_public_read_published" ON public.knowledge_base_faqs;
CREATE POLICY "kb_faqs_public_read_published"
  ON public.knowledge_base_faqs
  FOR SELECT
  TO anon, authenticated
  USING (published = TRUE OR public.is_dslink_admin());
