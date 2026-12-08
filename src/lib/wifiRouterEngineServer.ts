import crypto from 'crypto';
import net from 'net';
import tls from 'tls';
import type { RouterAuthMode, RouterVendor } from './wifiBillingTypes';

/**
 * Server-side Encrypted Credential Vault + Real MikroTik RouterOS & OpenWrt Integration Engine.
 * Never returns plaintext router credentials or gateway secrets to the browser.
 * Never fakes router success when the actual TCP/TLS/API command fails.
 */

let fallbackVaultKey: Buffer | null = null;

function getVaultKey(): Buffer {
  const raw =
    process.env.WIFIBILL_ENCRYPTION_KEY ||
    process.env.SESSION_SECRET ||
    process.env.RETAILER_SESSION_SECRET ||
    '';
  if (raw.trim().length >= 16) {
    return crypto.createHash('sha256').update(raw.trim()).digest();
  }
  if (!fallbackVaultKey) {
    fallbackVaultKey = crypto.randomBytes(32);
  }
  return fallbackVaultKey;
}

export function encryptVaultSecret(plaintext: string): string {
  const clean = String(plaintext || '');
  if (!clean) return '';
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getVaultKey(), iv);
  const encrypted = Buffer.concat([cipher.update(clean, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1:${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}

export function decryptVaultSecret(ciphertext: string): string {
  const raw = String(ciphertext || '');
  if (!raw) return '';
  if (!raw.startsWith('v1:')) return '';
  const parts = raw.split(':');
  if (parts.length !== 4) return '';
  try {
    const iv = Buffer.from(parts[1], 'hex');
    const tag = Buffer.from(parts[2], 'hex');
    const data = Buffer.from(parts[3], 'hex');
    const decipher = crypto.createDecipheriv('aes-256-gcm', getVaultKey(), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
  } catch {
    return '';
  }
}

export function isBlockedRouterTargetHost(rawHost: string): { blocked: boolean; reason?: string } {
  const host = String(rawHost || '').trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!host) return { blocked: true, reason: 'Router host IP or domain is required.' };
  if (host.includes('/') || host.includes('@') || /\s/.test(host)) {
    return { blocked: true, reason: 'Invalid router hostname or IP format.' };
  }
  const bare = host.includes(':') ? host.split(':')[0] : host;
  if (
    bare === 'localhost' ||
    bare === '127.0.0.1' ||
    bare === '0.0.0.0' ||
    bare === '::1' ||
    bare === '169.254.169.254' ||
    bare.startsWith('169.254.') ||
    bare.endsWith('.internal') ||
    bare === 'metadata.google.internal'
  ) {
    return {
      blocked: true,
      reason: `Host ${bare} is restricted (loopback and cloud metadata addresses are blocked).`,
    };
  }
  return { blocked: false };
}

function encodeRouterOsLength(len: number): Buffer {
  if (len < 0x80) return Buffer.from([len]);
  if (len < 0x4000) {
    const val = len | 0x8000;
    return Buffer.from([(val >> 8) & 0xff, val & 0xff]);
  }
  if (len < 0x200000) {
    const val = len | 0xc00000;
    return Buffer.from([(val >> 16) & 0xff, (val >> 8) & 0xff, val & 0xff]);
  }
  if (len < 0x10000000) {
    const val = len | 0xe0000000;
    return Buffer.from([(val >> 24) & 0xff, (val >> 16) & 0xff, (val >> 8) & 0xff, val & 0xff]);
  }
  return Buffer.from([0xf0, (len >> 24) & 0xff, (len >> 16) & 0xff, (len >> 8) & 0xff, len & 0xff]);
}

function encodeRouterOsSentence(words: string[]): Buffer {
  const chunks: Buffer[] = [];
  for (const w of words) {
    const buf = Buffer.from(w, 'utf8');
    chunks.push(encodeRouterOsLength(buf.length), buf);
  }
  chunks.push(Buffer.from([0x00]));
  return Buffer.concat(chunks);
}

function decodeRouterOsLength(buf: Buffer, offset: number): { length: number; bytesRead: number } | null {
  if (offset >= buf.length) return null;
  const b0 = buf[offset];
  if ((b0 & 0x80) === 0x00) {
    return { length: b0, bytesRead: 1 };
  }
  if ((b0 & 0xc0) === 0x80) {
    if (offset + 1 >= buf.length) return null;
    return { length: ((b0 & ~0xc0) << 8) + buf[offset + 1], bytesRead: 2 };
  }
  if ((b0 & 0xe0) === 0xc0) {
    if (offset + 2 >= buf.length) return null;
    return { length: ((b0 & ~0xe0) << 16) + (buf[offset + 1] << 8) + buf[offset + 2], bytesRead: 3 };
  }
  if ((b0 & 0xf0) === 0xe0) {
    if (offset + 3 >= buf.length) return null;
    return {
      length: ((b0 & ~0xf0) << 24) + (buf[offset + 1] << 16) + (buf[offset + 2] << 8) + buf[offset + 3],
      bytesRead: 4,
    };
  }
  if ((b0 & 0xf8) === 0xf0) {
    if (offset + 4 >= buf.length) return null;
    return {
      length: (buf[offset + 1] << 24) + (buf[offset + 2] << 16) + (buf[offset + 3] << 8) + buf[offset + 4],
      bytesRead: 5,
    };
  }
  return null;
}

interface RouterOsSentence {
  type: string;
  attrs: Record<string, string>;
}

function parseRouterOsSentences(buf: Buffer): { sentences: RouterOsSentence[]; consumed: number } {
  const sentences: RouterOsSentence[] = [];
  let offset = 0;
  let currentWords: string[] = [];
  let lastSentenceEnd = 0;

  while (offset < buf.length) {
    const lenInfo = decodeRouterOsLength(buf, offset);
    if (!lenInfo) break;
    if (lenInfo.length === 0) {
      offset += lenInfo.bytesRead;
      if (currentWords.length > 0) {
        const type = currentWords[0];
        const attrs: Record<string, string> = {};
        for (const w of currentWords.slice(1)) {
          if (w.startsWith('=')) {
            const eqIdx = w.indexOf('=', 1);
            if (eqIdx > 0) {
              attrs[w.slice(1, eqIdx)] = w.slice(eqIdx + 1);
            }
          }
        }
        sentences.push({ type, attrs });
        currentWords = [];
      }
      lastSentenceEnd = offset;
      continue;
    }
    if (offset + lenInfo.bytesRead + lenInfo.length > buf.length) break;
    const wordStart = offset + lenInfo.bytesRead;
    const word = buf.subarray(wordStart, wordStart + lenInfo.length).toString('utf8');
    currentWords.push(word);
    offset = wordStart + lenInfo.length;
  }

  return { sentences, consumed: lastSentenceEnd };
}

export interface RouterExecutionResult {
  ok: boolean;
  reachable: boolean;
  authenticated: boolean;
  vendor: RouterVendor;
  identity?: string | null;
  version?: string | null;
  activeSessionsCount?: number;
  cpuLoadPercent?: number | null;
  activeSessions?: Array<{ user: string; address: string; macAddress: string; uptime: string; bytesIn: number; bytesOut: number }>;
  error?: string;
  diagnostics: string[];
}

export async function executeMikrotikCommands(opts: {
  host: string;
  port: number;
  useTls: boolean;
  username: string;
  password: string;
  commands: string[][];
  timeoutMs?: number;
}): Promise<{ ok: boolean; replies: RouterOsSentence[][]; error?: string; stage: 'connect' | 'auth' | 'command' | 'done' }> {
  const safety = isBlockedRouterTargetHost(opts.host);
  if (safety.blocked) {
    return { ok: false, replies: [], error: safety.reason, stage: 'connect' };
  }

  const timeoutMs = opts.timeoutMs ?? 5500;
  return new Promise((resolve) => {
    let settled = false;
    let buffer = Buffer.alloc(0);
    let currentReplyBatch: RouterOsSentence[] = [];
    let pendingResolver: ((batch: RouterOsSentence[]) => void) | null = null;
    let socket: net.Socket | tls.TLSSocket;

    const finish = (res: { ok: boolean; replies: RouterOsSentence[][]; error?: string; stage: 'connect' | 'auth' | 'command' | 'done' }) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try {
        socket?.destroy();
      } catch {
        // ignore socket close failure
      }
      resolve(res);
    };

    const timer = setTimeout(() => {
      finish({
        ok: false,
        replies: [],
        stage: 'connect',
        error: `Connection timed out after ${timeoutMs}ms reaching MikroTik API at ${opts.host}:${opts.port}. Verify public IP/DDNS, port forwarding (${opts.port}), and RouterOS IP > Services.`,
      });
    }, timeoutMs);

    const sendCommand = (words: string[]): Promise<RouterOsSentence[]> => {
      return new Promise((resCmd) => {
        currentReplyBatch = [];
        pendingResolver = resCmd;
        socket.write(encodeRouterOsSentence(words));
      });
    };

    const handleData = (chunk: Buffer) => {
      buffer = Buffer.concat([buffer, chunk]);
      const parsed = parseRouterOsSentences(buffer);
      if (parsed.consumed > 0) {
        buffer = buffer.subarray(parsed.consumed);
      }
      for (const s of parsed.sentences) {
        currentReplyBatch.push(s);
        if (s.type === '!done' || s.type === '!fatal') {
          const batch = currentReplyBatch;
          currentReplyBatch = [];
          const fn = pendingResolver;
          pendingResolver = null;
          fn?.(batch);
        }
      }
    };

    const onConnected = async () => {
      try {
        // RouterOS 6.43+ standard plaintext challenge-free API login (falls back to legacy MD5 if =ret challenge returned)
        let loginRes = await sendCommand(['/login', `=name=${opts.username}`, `=password=${opts.password}`]);
        const doneReply = loginRes.find((s) => s.type === '!done');
        const trapReply = loginRes.find((s) => s.type === '!trap' || s.type === '!fatal');

        if (trapReply) {
          return finish({
            ok: false,
            replies: [],
            stage: 'auth',
            error: `MikroTik authentication rejected: ${trapReply.attrs.message || 'Invalid username or password.'}`,
          });
        }

        if (doneReply?.attrs?.ret) {
          // Legacy RouterOS < 6.43 MD5 challenge response
          const challengeBytes = Buffer.from(doneReply.attrs.ret, 'hex');
          const md5 = crypto
            .createHash('md5')
            .update(Buffer.concat([Buffer.from([0]), Buffer.from(opts.password, 'utf8'), challengeBytes]))
            .digest('hex');
          loginRes = await sendCommand(['/login', `=name=${opts.username}`, `=response=00${md5}`]);
          const legacyTrap = loginRes.find((s) => s.type === '!trap' || s.type === '!fatal');
          if (legacyTrap) {
            return finish({
              ok: false,
              replies: [],
              stage: 'auth',
              error: `MikroTik legacy auth failed: ${legacyTrap.attrs.message || 'Authentication rejected.'}`,
            });
          }
        }

        const allReplies: RouterOsSentence[][] = [];
        for (const cmd of opts.commands) {
          const cmdReply = await sendCommand(cmd);
          const cmdTrap = cmdReply.find((s) => s.type === '!trap' || s.type === '!fatal');
          if (cmdTrap) {
            return finish({
              ok: false,
              replies: allReplies,
              stage: 'command',
              error: `RouterOS command ${cmd[0]} failed: ${cmdTrap.attrs.message || 'Command rejected'}`,
            });
          }
          allReplies.push(cmdReply);
        }

        try {
          socket.write(encodeRouterOsSentence(['/quit']));
        } catch {
          // ignore
        }

        finish({ ok: true, replies: allReplies, stage: 'done' });
      } catch (err: any) {
        finish({
          ok: false,
          replies: [],
          stage: 'command',
          error: err?.message || 'MikroTik protocol error',
        });
      }
    };

    try {
      socket = opts.useTls
        ? tls.connect({ host: opts.host, port: opts.port, rejectUnauthorized: false }, onConnected)
        : net.createConnection({ host: opts.host, port: opts.port }, onConnected);

      socket.on('data', handleData);
      socket.on('error', (err: any) => {
        finish({
          ok: false,
          replies: [],
          stage: 'connect',
          error: `Unable to reach MikroTik at ${opts.host}:${opts.port} (${err?.code || err?.message || 'Connection failed'}).`,
        });
      });
    } catch (err: any) {
      finish({
        ok: false,
        replies: [],
        stage: 'connect',
        error: err?.message || 'Failed to open socket to MikroTik router.',
      });
    }
  });
}

export async function testRouterConnectionReal(opts: {
  vendor: RouterVendor;
  host: string;
  apiPort: number;
  useTls: boolean;
  username: string;
  password: string;
}): Promise<RouterExecutionResult> {
  const safety = isBlockedRouterTargetHost(opts.host);
  if (safety.blocked) {
    return {
      ok: false,
      reachable: false,
      authenticated: false,
      vendor: opts.vendor,
      error: safety.reason,
      diagnostics: [safety.reason || 'Blocked host'],
    };
  }

  if (opts.vendor === 'mikrotik') {
    const res = await executeMikrotikCommands({
      host: opts.host,
      port: opts.apiPort || (opts.useTls ? 8729 : 8728),
      useTls: opts.useTls,
      username: opts.username,
      password: opts.password,
      commands: [
        ['/system/identity/print'],
        ['/system/resource/print'],
        ['/ip/hotspot/active/print'],
      ],
    });

    if (!res.ok) {
      return {
        ok: false,
        reachable: res.stage !== 'connect',
        authenticated: res.stage === 'command' || res.stage === 'done',
        vendor: 'mikrotik',
        error: res.error,
        diagnostics: [res.error || 'MikroTik connection failed'],
      };
    }

    const identity = res.replies[0]?.find((s) => s.type === '!re')?.attrs?.name || null;
    const resource = res.replies[1]?.find((s) => s.type === '!re')?.attrs || {};
    const activeRows = (res.replies[2] || [])
      .filter((s) => s.type === '!re')
      .map((s) => ({
        user: s.attrs.user || '',
        address: s.attrs.address || '',
        macAddress: s.attrs['mac-address'] || '',
        uptime: s.attrs.uptime || '0s',
        bytesIn: Number(s.attrs['bytes-in'] || 0),
        bytesOut: Number(s.attrs['bytes-out'] || 0),
      }));

    return {
      ok: true,
      reachable: true,
      authenticated: true,
      vendor: 'mikrotik',
      identity,
      version: resource.version || null,
      cpuLoadPercent: resource['cpu-load'] ? Number(resource['cpu-load']) : null,
      activeSessionsCount: activeRows.length,
      activeSessions: activeRows,
      diagnostics: [
        `Connected via RouterOS API (${opts.useTls ? 'API-SSL' : 'TCP'} port ${opts.apiPort})`,
        `Identity: ${identity || 'MikroTik'} · RouterOS ${resource.version || 'verified'}`,
        `Live active Hotspot sessions: ${activeRows.length}`,
      ],
    };
  }

  // OpenWrt JSON-RPC ubus live probe (/ubus on HTTP/HTTPS)
  const port = opts.apiPort || (opts.useTls ? 443 : 80);
  const scheme = opts.useTls || port === 443 ? 'https' : 'http';
  const ubusUrl = `${scheme}://${opts.host}:${port}/ubus`;
  try {
    const controller = new AbortController();
    const t = setTimeout(() => controller.abort(), 5000);
    const resp = await fetch(ubusUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'call',
        params: [
          '00000000000000000000000000000000',
          'session',
          'login',
          { username: opts.username, password: opts.password },
        ],
      }),
      signal: controller.signal,
    });
    clearTimeout(t);

    const payload: any = await resp.json().catch(() => null);
    if (!resp.ok || !payload) {
      return {
        ok: false,
        reachable: true,
        authenticated: false,
        vendor: 'openwrt',
        error: `OpenWrt ubus RPC returned HTTP ${resp.status} at ${ubusUrl}. Ensure uhttpd-mod-ubus and rpcd-mod-rpcsys are enabled.`,
        diagnostics: [`HTTP ${resp.status} from ${ubusUrl}`],
      };
    }

    const ubusStatus = payload?.result?.[0];
    const ubusSessionId = payload?.result?.[1]?.ubus_rpc_session;
    if (ubusStatus !== 0 || !ubusSessionId) {
      return {
        ok: false,
        reachable: true,
        authenticated: false,
        vendor: 'openwrt',
        error: `OpenWrt ubus login denied (code ${ubusStatus ?? 'unknown'}). Check rpcd ACLs and ubus credentials.`,
        diagnostics: [`ubus login code: ${ubusStatus}`],
      };
    }

    // Fetch system info via ubus
    const sysRes = await fetch(ubusUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 2,
        method: 'call',
        params: [ubusSessionId, 'system', 'board', {}],
      }),
    }).then((r) => r.json()).catch(() => null);

    const board = sysRes?.result?.[1] || {};
    return {
      ok: true,
      reachable: true,
      authenticated: true,
      vendor: 'openwrt',
      identity: board.hostname || 'OpenWrt-AP',
      version: board.release?.description || board.release?.version || 'OpenWrt',
      activeSessionsCount: 0,
      diagnostics: [
        `Connected to OpenWrt ubus JSON-RPC at ${ubusUrl}`,
        `Board: ${board.model || board.hostname || 'OpenWrt'} · ${board.release?.description || ''}`,
      ],
    };
  } catch (err: any) {
    return {
      ok: false,
      reachable: false,
      authenticated: false,
      vendor: 'openwrt',
      error: `Cannot reach OpenWrt ubus RPC at ${ubusUrl} (${err?.cause?.code || err?.message || 'Connection refused/timeout'}). Use WireGuard/port-forwarding or download the OpenNDS FAS provisioning script below.`,
      diagnostics: [`Unreachable: ${ubusUrl}`],
    };
  }
}

export async function provisionVoucherOnRouterReal(opts: {
  vendor: RouterVendor;
  host: string;
  apiPort: number;
  useTls: boolean;
  username: string;
  password: string;
  voucherCode: string;
  profileName: string;
  durationMinutes: number;
  downloadMbps: number;
  uploadMbps: number;
  deviceLimit: number;
  macAddress?: string;
}): Promise<{ synced: boolean; error?: string }> {
  if (opts.vendor !== 'mikrotik') {
    // OpenWrt OpenNDS uses FAS dynamic verification against DSLink API
    return { synced: false, error: 'OpenWrt uses OpenNDS FAS real-time token verification at portal login.' };
  }
  const uptimeLimit = `${Math.max(1, Math.round(opts.durationMinutes))}m`;
  const rateLimit = `${Math.max(1, opts.uploadMbps)}M/${Math.max(1, opts.downloadMbps)}M`;

  const commands: string[][] = [
    [
      '/ip/hotspot/user/profile/add',
      `=name=${opts.profileName}`,
      `=rate-limit=${rateLimit}`,
      `=shared-users=${Math.max(1, opts.deviceLimit)}`,
    ],
    [
      '/ip/hotspot/user/add',
      `=name=${opts.voucherCode}`,
      `=password=${opts.voucherCode}`,
      `=profile=${opts.profileName}`,
      `=limit-uptime=${uptimeLimit}`,
      ...(opts.macAddress ? [`=mac-address=${opts.macAddress}`] : []),
    ],
  ];

  // Try creating user (if profile already exists, retry user add alone)
  let res = await executeMikrotikCommands({
    host: opts.host,
    port: opts.apiPort,
    useTls: opts.useTls,
    username: opts.username,
    password: opts.password,
    commands: [commands[0]],
  });

  // Ignore "already have item with this name" for profile, execute user add
  res = await executeMikrotikCommands({
    host: opts.host,
    port: opts.apiPort,
    useTls: opts.useTls,
    username: opts.username,
    password: opts.password,
    commands: [commands[1]],
  });

  if (!res.ok) {
    return { synced: false, error: res.error || 'Failed to sync voucher to MikroTik.' };
  }
  return { synced: true };
}

export async function disconnectHotspotUserReal(opts: {
  vendor: RouterVendor;
  host: string;
  apiPort: number;
  useTls: boolean;
  username: string;
  password: string;
  targetUsername: string;
}): Promise<{ disconnected: boolean; error?: string }> {
  if (opts.vendor !== 'mikrotik') {
    return { disconnected: false, error: 'OpenWrt active disconnect requires ubus/ndsctl on reachable router IP.' };
  }
  const findRes = await executeMikrotikCommands({
    host: opts.host,
    port: opts.apiPort,
    useTls: opts.useTls,
    username: opts.username,
    password: opts.password,
    commands: [['/ip/hotspot/active/print', `?user=${opts.targetUsername}`]],
  });
  if (!findRes.ok) {
    return { disconnected: false, error: findRes.error };
  }
  const ids = (findRes.replies[0] || [])
    .filter((s) => s.type === '!re' && s.attrs['.id'])
    .map((s) => s.attrs['.id']);

  if (ids.length === 0) {
    return { disconnected: true };
  }

  const removeCommands: string[][] = ids.map((id) => ['/ip/hotspot/active/remove', `=.id=${id}`]);
  const remRes = await executeMikrotikCommands({
    host: opts.host,
    port: opts.apiPort,
    useTls: opts.useTls,
    username: opts.username,
    password: opts.password,
    commands: removeCommands,
  });

  return remRes.ok
    ? { disconnected: true }
    : { disconnected: false, error: remRes.error };
}

export function generateRouterInstallScript(params: {
  vendor: RouterVendor;
  authMode: RouterAuthMode;
  merchantSubdomain: string;
  portalUrl: string;
  hotspotInterface: string;
  hotspotServerName: string;
  hotspotPoolRange: string;
  dnsName: string;
  apiPort: number;
  apiUsername: string;
  radiusHost: string;
  packages: Array<{ profileName: string; uploadMbps: number; downloadMbps: number; deviceLimit: number }>;
}): { installScript: string; rollbackScript: string; fileName: string } {
  if (params.vendor === 'mikrotik') {
    const profileLines = params.packages
      .map(
        (p) =>
          `/ip hotspot user profile add name="${p.profileName}" rate-limit="${p.uploadMbps}M/${p.downloadMbps}M" shared-users=${p.deviceLimit} status-autorefresh=1m`
      )
      .join('\n');

    const radiusSection =
      params.authMode === 'radius'
        ? `\n# Enable RADIUS Accounting & Auth\n/radius add service=hotspot address=${params.radiusHost} secret="<YOUR_RADIUS_SECRET>" timeout=2s\n/ip hotspot profile set [find name=dslink-hsprof] use-radius=yes`
        : '';

    const installScript = `# ============================================================
# DSLink WiFi Billing — MikroTik RouterOS Provisioning Script
# Merchant Portal: ${params.portalUrl}
# ============================================================
/ip service set api disabled=no port=${params.apiPort}
/ip pool add name=dslink-pool ranges=${params.hotspotPoolRange}
/ip hotspot profile add name=dslink-hsprof hotspot-address=10.5.50.1 dns-name="${params.dnsName}" login-by=http-chap,http-pap
/ip hotspot add name="${params.hotspotServerName}" interface=${params.hotspotInterface} address-pool=dslink-pool profile=dslink-hsprof disabled=no
/ip hotspot walled-garden add dst-host=devsparksoft.com.bd action=allow
/ip hotspot walled-garden add dst-host=*.wifibill.devsparksoft.com.bd action=allow
/ip hotspot walled-garden ip add dst-host=devsparksoft.com.bd action=accept
${profileLines}${radiusSection}
# Hotspot login.html redirect snippet (upload to hotspot/login.html on router):
# <meta http-equiv="refresh" content="0; url=${params.portalUrl}?mac=$(mac)&ip=$(ip)&link-login=$(link-login-only)" />
`;

    const rollbackScript = `# DSLink WiFi Billing — MikroTik Rollback Script
/ip hotspot remove [find name="${params.hotspotServerName}"]
/ip hotspot profile remove [find name=dslink-hsprof]
/ip pool remove [find name=dslink-pool]
/ip hotspot walled-garden remove [find dst-host=devsparksoft.com.bd]
`;

    return {
      installScript,
      rollbackScript,
      fileName: `dslink-mikrotik-${params.merchantSubdomain}.rsc`,
    };
  }

  // OpenWrt + OpenNDS script
  const installScript = `#!/bin/sh
# ============================================================
# DSLink WiFi Billing — OpenWrt + OpenNDS FAS Setup Script
# Merchant Portal: ${params.portalUrl}
# ============================================================
cp /etc/config/opennds /etc/config/opennds.dslink.bak 2>/dev/null || true
opkg update && opkg install opennds uhttpd-mod-ubus

uci set opennds.@opennds[0].enabled='1'
uci set opennds.@opennds[0].gatewayinterface='${params.hotspotInterface || 'br-lan'}'
uci set opennds.@opennds[0].fasport='443'
uci set opennds.@opennds[0].fas_secure_enabled='3'
uci set opennds.@opennds[0].faskey='<MERCHANT_FAS_KEY>'
uci set opennds.@opennds[0].fasremotefqdn='devsparksoft.com.bd'
uci set opennds.@opennds[0].faspath='/wifibill/portal/${params.merchantSubdomain}'
uci add_list opennds.@opennds[0].walledgarden_fqdn_list='devsparksoft.com.bd'
uci commit opennds
/etc/init.d/opennds restart
echo "OpenNDS connected to ${params.portalUrl}"
`;

  const rollbackScript = `#!/bin/sh
# DSLink WiFi Billing — OpenWrt Rollback Script
if [ -f /etc/config/opennds.dslink.bak ]; then
  cp /etc/config/opennds.dslink.bak /etc/config/opennds
  uci commit opennds
  /etc/init.d/opennds restart
fi
`;

  return {
    installScript,
    rollbackScript,
    fileName: `dslink-openwrt-${params.merchantSubdomain}.sh`,
  };
}

export function verifyOpenNdsFasSignature(opts: {
  hid: string;
  fasKey: string;
  clientToken?: string;
}): { expectedAuthHash: string; faskeyConfigured: boolean } {
  const cleanKey = String(opts.fasKey || '').trim();
  const hash = crypto
    .createHash('sha256')
    .update(`${String(opts.hid || '').trim()}${cleanKey}`)
    .digest('hex');
  return {
    expectedAuthHash: hash,
    faskeyConfigured: cleanKey.length > 0,
  };
}
