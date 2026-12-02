#!/usr/bin/env node
/**
 * Non-destructive, repeatable Firebase JSON Export -> Supabase Backfill & Verification Script.
 *
 * Preserves existing order_id values, customer links, line items, and payment history without
 * overwriting records that already exist in Supabase.
 *
 * Usage:
 *   SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node scripts/migrate-firebase-to-supabase.mjs --input ./firebase-export.json --dry-run
 *   SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node scripts/migrate-firebase-to-supabase.mjs --input ./firebase-export.json
 *
 * Expected input JSON shape (exported from Firestore collections):
 *   {
 *     "orders": [ { "orderId": "DSL-...", "customerName": "...", ... } ],
 *     "payment_requests": [ { "id": "...", "token": "...", "orderId": "...", ... } ],
 *     "support_tickets": [ { "ticketId": "TKT-...", ... } ]
 *   }
 */

import fs from 'node:fs';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';

function parseArgs(argv) {
  const args = { dryRun: false, input: '' };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--dry-run') args.dryRun = true;
    if (a === '--input' && argv[i + 1]) {
      args.input = argv[i + 1];
      i += 1;
    }
  }
  return args;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const supabaseUrl = String(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();
  const serviceKey = String(process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || '').trim();

  if (!supabaseUrl || !serviceKey) {
    console.error('Missing required server environment variables: SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.');
    process.exit(1);
  }

  const supabase = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });

  // Always print current Supabase record counts first so operators can inspect migration state
  const tables = ['products', 'orders', 'order_items', 'payment_requests', 'payment_proofs', 'support_tickets', 'staff_profiles'];
  console.log('--- Current Supabase Table Counts ---');
  for (const table of tables) {
    const { count, error } = await supabase.from(table).select('*', { count: 'exact', head: true });
    if (error) {
      console.log(`  ${table}: unavailable (${error.message})`);
    } else {
      console.log(`  ${table}: ${count ?? 0}`);
    }
  }

  if (!args.input) {
    console.log('\nNo --input JSON export supplied. Inspection complete.');
    console.log('To backfill missing records from a Firestore export without overwriting existing Supabase rows:');
    console.log('  node scripts/migrate-firebase-to-supabase.mjs --input ./firebase-export.json --dry-run');
    return;
  }

  const resolvedPath = path.resolve(args.input);
  if (!fs.existsSync(resolvedPath)) {
    console.error(`Input file not found: ${resolvedPath}`);
    process.exit(1);
  }

  const raw = JSON.parse(fs.readFileSync(resolvedPath, 'utf8'));
  const exportOrders = Array.isArray(raw.orders) ? raw.orders : [];
  const exportPayReqs = Array.isArray(raw.payment_requests) ? raw.payment_requests : [];
  const exportTickets = Array.isArray(raw.support_tickets) ? raw.support_tickets : [];

  console.log(`\n--- Firebase Export Summary (${args.dryRun ? 'DRY RUN' : 'APPLY'}) ---`);
  console.log(`  Orders in export: ${exportOrders.length}`);
  console.log(`  Payment requests in export: ${exportPayReqs.length}`);
  console.log(`  Support tickets in export: ${exportTickets.length}`);

  let ordersInserted = 0;
  let ordersSkipped = 0;
  for (const rec of exportOrders) {
    const orderId = String(rec.orderId || rec.order_id || rec.id || '').trim();
    if (!orderId) continue;
    const { data: existing } = await supabase.from('orders').select('order_id').eq('order_id', orderId).maybeSingle();
    if (existing) {
      ordersSkipped += 1;
      continue;
    }
    const row = {
      order_id: orderId,
      customer_name: String(rec.customerName || rec.fullName || rec.customer_name || '').slice(0, 255),
      customer_email: String(rec.customerEmail || rec.email || rec.customer_email || '').slice(0, 255) || null,
      customer_phone: String(rec.customerPhone || rec.phone || rec.customer_phone || '').slice(0, 50) || null,
      product_id: String(rec.productId || rec.product_id || '').slice(0, 100) || null,
      product_name: String(rec.productName || rec.product_name || '').slice(0, 255) || null,
      total_amount: Number(rec.totalAmount ?? rec.total_amount ?? 0) || 0,
      status: String(rec.status || 'Confirmed').slice(0, 50),
      payment_method: String(rec.paymentMethod || rec.payment_method || 'dslink_pay').slice(0, 50),
      payment_status: String(rec.paymentStatus || rec.payment_status || 'Pending').slice(0, 64),
      fulfillment_status: String(rec.fulfillmentStatus || rec.fulfillment_status || 'Pending').slice(0, 64),
      country_code: String(rec.countryCode || rec.country_code || 'BD').slice(0, 10),
      currency: String(rec.currency || 'BDT').slice(0, 10),
      subtotal: Number(rec.subtotal ?? 0) || 0,
      shipping_fee: Number(rec.shippingFee ?? rec.shipping_fee ?? 0) || 0,
      paid_amount: Number(rec.paidAmount ?? rec.paid_amount ?? 0) || 0,
      remaining_balance: Number(rec.remainingBalanceAmount ?? rec.remaining_balance ?? 0) || 0,
      items: Array.isArray(rec.items) ? rec.items : [],
      payload: rec,
      created_at: rec.createdAt || rec.created_at || new Date().toISOString(),
      updated_at: rec.updatedAt || rec.updated_at || new Date().toISOString(),
    };
    if (!args.dryRun) {
      const { error } = await supabase.from('orders').insert(row);
      if (error) {
        console.error(`  Failed inserting order ${orderId}: ${error.message}`);
        continue;
      }
      if (Array.isArray(rec.items) && rec.items.length > 0) {
        const itemRows = rec.items.map((it) => ({
          order_id: orderId,
          product_id: String(it.productId || it.id || 'unknown').slice(0, 100),
          sku: it.sku ? String(it.sku).slice(0, 64) : null,
          product_name: String(it.name || it.productName || 'Starlink Hardware').slice(0, 255),
          variant_label: it.variantLabel ? String(it.variantLabel).slice(0, 120) : null,
          quantity: Math.max(1, Number(it.quantity || 1)),
          unit_price: Number(it.unitPrice ?? it.price ?? 0) || 0,
          line_total: Number(it.lineTotal ?? ((Number(it.unitPrice ?? it.price ?? 0) || 0) * Math.max(1, Number(it.quantity || 1)))) || 0,
          currency: String(rec.currency || 'BDT').slice(0, 10),
        }));
        await supabase.from('order_items').upsert(itemRows, { onConflict: 'order_id,product_id' });
      }
    }
    ordersInserted += 1;
  }

  let payInserted = 0;
  let paySkipped = 0;
  for (const pr of exportPayReqs) {
    const id = String(pr.id || '').trim();
    const token = String(pr.token || '').trim();
    if (!id || !token) continue;
    const { data: existing } = await supabase.from('payment_requests').select('id').eq('id', id).maybeSingle();
    if (existing) {
      paySkipped += 1;
      continue;
    }
    if (!args.dryRun) {
      const { error } = await supabase.from('payment_requests').insert({
        id,
        token,
        request_ref: String(pr.requestRef || pr.orderId || id).slice(0, 100),
        order_id: pr.orderId ? String(pr.orderId).slice(0, 100) : null,
        draft_id: pr.draftId ? String(pr.draftId).slice(0, 100) : null,
        status: String(pr.status || 'pending').slice(0, 40),
        currency: String(pr.currency || 'BDT').slice(0, 10),
        requested_amount: Number(pr.requestedAmount ?? 0) || 0,
        payload: pr,
        created_at: pr.createdAt || new Date().toISOString(),
        updated_at: pr.updatedAt || new Date().toISOString(),
      });
      if (error) {
        console.error(`  Failed inserting payment request ${id}: ${error.message}`);
        continue;
      }
    }
    payInserted += 1;
  }

  let ticketsInserted = 0;
  let ticketsSkipped = 0;
  for (const tk of exportTickets) {
    const ticketId = String(tk.ticketId || tk.ticket_id || tk.id || '').trim();
    if (!ticketId) continue;
    const { data: existing } = await supabase.from('support_tickets').select('ticket_id').eq('ticket_id', ticketId).maybeSingle();
    if (existing) {
      ticketsSkipped += 1;
      continue;
    }
    if (!args.dryRun) {
      const { error } = await supabase.from('support_tickets').insert({
        ticket_id: ticketId,
        name: String(tk.name || tk.customerName || 'Customer').slice(0, 255),
        email: String(tk.email || tk.customerEmail || '').slice(0, 255) || null,
        phone: String(tk.phone || tk.customerPhone || '').slice(0, 50) || null,
        subject: String(tk.subject || 'Support Request'),
        message: String(tk.message || ''),
        status: String(tk.status || 'Open').slice(0, 50),
        created_at: tk.createdAt || new Date().toISOString(),
      });
      if (error) {
        console.error(`  Failed inserting ticket ${ticketId}: ${error.message}`);
        continue;
      }
    }
    ticketsInserted += 1;
  }

  console.log('\n--- Migration Result ---');
  console.log(`  Orders: ${ordersInserted} ${args.dryRun ? 'would insert' : 'inserted'}, ${ordersSkipped} already present (preserved)`);
  console.log(`  Payment requests: ${payInserted} ${args.dryRun ? 'would insert' : 'inserted'}, ${paySkipped} already present (preserved)`);
  console.log(`  Support tickets: ${ticketsInserted} ${args.dryRun ? 'would insert' : 'inserted'}, ${ticketsSkipped} already present (preserved)`);
}

main().catch((err) => {
  console.error('Migration script failed:', err?.message || err);
  process.exit(1);
});
