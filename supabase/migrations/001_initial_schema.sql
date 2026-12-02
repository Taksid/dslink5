-- Supabase initial migration for DSLink / DevSparkSoft
-- Tables: orders, products, support_tickets, subscriber_invoices, audit_logs

CREATE TABLE IF NOT EXISTS public.orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id VARCHAR(100) UNIQUE NOT NULL,
  customer_name VARCHAR(255),
  customer_email VARCHAR(255),
  customer_phone VARCHAR(50),
  product_id VARCHAR(100),
  product_name VARCHAR(255),
  total_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  status VARCHAR(50) NOT NULL DEFAULT 'pending',
  payload JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_orders_order_id ON public.orders(order_id);
CREATE INDEX IF NOT EXISTS idx_orders_customer_email ON public.orders(customer_email);

CREATE TABLE IF NOT EXISTS public.products (
  id VARCHAR(100) PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  price NUMERIC(12, 2) NOT NULL DEFAULT 0,
  category VARCHAR(50),
  active BOOLEAN DEFAULT TRUE,
  stock INT DEFAULT 10,
  payload JSONB DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.support_tickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id VARCHAR(50) UNIQUE NOT NULL,
  name VARCHAR(255),
  email VARCHAR(255),
  phone VARCHAR(50),
  subject TEXT,
  message TEXT,
  status VARCHAR(50) DEFAULT 'Open',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_support_tickets_ticket_id ON public.support_tickets(ticket_id);

-- Enable Row Level Security (RLS)
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;

-- Allow public inserts for orders and support tickets, read/write for service role / admin
CREATE POLICY "Allow public order creation" ON public.orders FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow public order read by order_id" ON public.orders FOR SELECT USING (true);
CREATE POLICY "Allow service role full access on orders" ON public.orders USING (true) WITH CHECK (true);

CREATE POLICY "Allow public support ticket creation" ON public.support_tickets FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow public support ticket read" ON public.support_tickets FOR SELECT USING (true);
CREATE POLICY "Allow service role full access on support_tickets" ON public.support_tickets USING (true) WITH CHECK (true);

CREATE POLICY "Allow public product read" ON public.products FOR SELECT USING (true);
CREATE POLICY "Allow service role full access on products" ON public.products USING (true) WITH CHECK (true);
