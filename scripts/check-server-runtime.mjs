// Run after `npm run build`. No live orders, payments, or AI calls are made.
// Match serverless Node's disabled synchronous require(ESM) support.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import http from 'node:http';

process.env.VERCEL = '1';
process.env.NODE_ENV = 'production';
// This check must not use application credentials or contact external services.
globalThis.fetch = async () => {
  throw new Error('External network calls are disabled in the runtime smoke check');
};
const require = createRequire(import.meta.url);
const { default: app, serverReady } = require('../api/_server.cjs');
await serverReady;

// PDFKit 0.21 requires ESM-only fontkit even from its CJS entrypoint. Exercise
// the compatible PDF dependency graph and bundled font data, not just imports.
const PDFDocument = require('pdfkit');
const pdf = new PDFDocument();
const chunks = [];
pdf.on('data', chunk => chunks.push(chunk));
const finished = new Promise((resolve, reject) => {
  pdf.on('end', resolve);
  pdf.on('error', reject);
});
pdf.text('DSLink runtime check');
pdf.end();
await finished;
assert.ok(Buffer.concat(chunks).subarray(0, 5).equals(Buffer.from('%PDF-')));
console.log('PASS PDF generation');

const server = http.createServer(app);
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
function request(route, body) {
  return new Promise((resolve, reject) => {
    const req = http.request({
      hostname: '127.0.0.1', port: server.address().port, path: route,
      method: body ? 'POST' : 'GET',
      headers: body ? { 'Content-Type': 'application/json' } : {},
    }, res => {
      let data = '';
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => {
        try { resolve({ status: res.statusCode, body: JSON.parse(data) }); }
        catch (err) { reject(err); }
      });
    });
    req.on('error', reject);
    req.setTimeout(10000, () => req.destroy(new Error('Smoke request timed out')));
    req.end(body ? JSON.stringify(body) : undefined);
  });
}
try {
  for (const route of ['/api/health', '/api/pricing', '/api/payments/config']) {
    const response = await request(route);
    assert.equal(response.status, 200, route);
    assert.notEqual(response.body.code, 'SERVER_INITIALIZATION_ERROR', route);
    console.log('PASS', route);
  }
  const chat = await request('/api/ai/chat', { message: 'Hi', language: 'en' });
  assert.equal(chat.status, 200);
  assert.equal(chat.body.success, true);
  assert.ok(chat.body.reply);
  console.log('PASS AI greeting');
} finally {
  await new Promise(resolve => server.close(resolve));
}
