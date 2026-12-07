-- ==============================================================================
-- Migration 004: DSLink WhatsApp Web Worker, Encrypted Sessions, Conversations & Messages
-- ==============================================================================
-- Security:
--   - RLS is strictly enabled on all WhatsApp operational tables.
--   - Encrypted session credentials are accessible ONLY by the server-side
--     Supabase service_role key (zero anonymous or client access).
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.whatsapp_web_sessions (
  account_number text PRIMARY KEY,
  connection_status text NOT NULL DEFAULT 'disconnected',
  linked_phone_display text,
  device_label text,
  paired_by_owner text,
  paired_at timestamptz,
  encrypted_session_blob text,
  encryption_iv text,
  encryption_auth_tag text,
  active_worker_id text,
  worker_lock_expires_at timestamptz,
  outbound_paused boolean NOT NULL DEFAULT true,
  disconnect_reason text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.whatsapp_web_sessions ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.whatsapp_conversations (
  conversation_id text PRIMARY KEY,
  customer_phone text NOT NULL,
  customer_name text NOT NULL DEFAULT 'WhatsApp Customer',
  preferred_language text NOT NULL DEFAULT 'bn',
  active_agent_role text NOT NULL DEFAULT 'customer_support',
  ai_paused boolean NOT NULL DEFAULT false,
  paused_by_staff text,
  paused_reason text,
  linked_draft_ref text,
  linked_order_id text,
  linked_ticket_id text,
  last_activity_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_whatsapp_conversations_phone
  ON public.whatsapp_conversations(customer_phone);

ALTER TABLE public.whatsapp_conversations ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.whatsapp_messages (
  stable_message_id text PRIMARY KEY,
  provider_message_id text UNIQUE,
  conversation_id text NOT NULL,
  direction text NOT NULL CHECK (direction IN ('inbound', 'outbound')),
  sender_type text NOT NULL CHECK (sender_type IN ('customer', 'ai_agent', 'staff', 'system')),
  agent_role text,
  recipient_phone text NOT NULL,
  sender_phone text NOT NULL,
  message_text text NOT NULL,
  language text NOT NULL DEFAULT 'bn',
  delivery_status text NOT NULL DEFAULT 'queued',
  attempts integer NOT NULL DEFAULT 0,
  last_error text,
  reconciled_after_timeout boolean NOT NULL DEFAULT false,
  reference_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_whatsapp_messages_conversation
  ON public.whatsapp_messages(conversation_id, created_at DESC);

ALTER TABLE public.whatsapp_messages ENABLE ROW LEVEL SECURITY;
