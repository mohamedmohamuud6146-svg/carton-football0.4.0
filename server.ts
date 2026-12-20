import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

type Role = 'HOST' | 'GUEST';
type MatchMode = '11v11';
type WeatherMode = 'DAY' | 'SUNSET' | 'NIGHT' | 'RAIN' | 'SNOW';

interface RoomPlayer {
  id: string;
  sessionId: string;
  name: string;
  teamId: string;
  ready: boolean;
  role: Role;
  ws: WebSocket | null;
  disconnectedAt: number | null;
  lastSeen: number;
  msgWindowStart: number;
  msgCount: number;
}

interface RoomState {
  code: string;
  createdAt: number;
  updatedAt: number;
  status: 'LOBBY' | 'PLAYING';
  mode: MatchMode;
  weather: WeatherMode;
  stadiumId: string;
  matchMinutes: number;
  isPublic: boolean;
  host: RoomPlayer | null;
  guest: RoomPlayer | null;
}

const ALLOWED_EMOTES = new Set(['🔥', '👏', '😱', '⚽', '💪', '😂', 'GG', 'يلا!', 'جووول!', 'يا سلام!']);
const ROOM_CODE_RE = /^[A-Z0-9]{4,10}$/;
const TEAM_ID_RE = /^[a-z0-9_]{2,40}$/i;

const rooms = new Map<string, RoomState>();
const socketMeta = new WeakMap<WebSocket, { roomCode: string; playerId: string; role: Role }>();
const allSockets = new Set<WebSocket>();

// ==================== WIRELESS MOBILE GAMEPAD RELAY ====================
type PadSlot = 'P1' | 'P2';
interface PadMember {
  ws: WebSocket;
  name: string;
  connectedAt: number;
  lastSeen: number;
  msgWindowStart: number;
  msgCount: number;
}
interface PadRoomState {
  code: string;
  createdAt: number;
  updatedAt: number;
  hostWs: WebSocket;
  p1: PadMember | null;
  p2: PadMember | null;
}

const padRooms = new Map<string, PadRoomState>();
const padSocketMeta = new WeakMap<WebSocket, { code: string; role: 'HOST' | PadSlot }>();

function generatePadCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 4; i++) {
    code += chars[crypto.randomInt(0, chars.length)];
  }
  return padRooms.has(code) ? generatePadCode() : code;
}

function padCheckRateLimit(member: PadMember, maxPerSec: number): boolean {
  const now = Date.now();
  if (now - member.msgWindowStart >= 1000) {
    member.msgWindowStart = now;
    member.msgCount = 1;
    return true;
  }
  member.msgCount += 1;
  return member.msgCount <= maxPerSec;
}

function broadcastPadStatus(room: PadRoomState): void {
  const payload = {
    type: 'pad:status',
    code: room.code,
    p1: room.p1 ? { connected: true, name: room.p1.name } : null,
    p2: room.p2 ? { connected: true, name: room.p2.name } : null,
  };
  sendJson(room.hostWs, payload);
  if (room.p1) sendJson(room.p1.ws, payload);
  if (room.p2) sendJson(room.p2.ws, payload);
}

function removePadSocket(ws: WebSocket): void {
  const meta = padSocketMeta.get(ws);
  if (!meta) return;
  padSocketMeta.delete(ws);
  const room = padRooms.get(meta.code);
  if (!room) return;
  if (meta.role === 'HOST') {
    if (room.hostWs !== ws) return;
    if (room.p1) sendJson(room.p1.ws, { type: 'pad:host_closed' });
    if (room.p2) sendJson(room.p2.ws, { type: 'pad:host_closed' });
    padRooms.delete(meta.code);
    return;
  }
  if (meta.role === 'P1' && room.p1 && room.p1.ws === ws) {
    room.p1 = null;
    room.updatedAt = Date.now();
    broadcastPadStatus(room);
  } else if (meta.role === 'P2' && room.p2 && room.p2.ws === ws) {
    room.p2 = null;
    room.updatedAt = Date.now();
    broadcastPadStatus(room);
  }
}

const ROOM_DISCONNECT_GRACE_MS = 120_000;

// ==================== LIVE GAME CONTROL STORE (Confined JSON + Scrypt Auth) ====================
type Rarity = 'STANDARD' | 'ELITE' | 'EPIC' | 'LEGEND';

interface LiveGameSettings {
  coinMultiplier: number;
  gpMultiplier: number;
  defaultWeather: WeatherMode;
  gkSaveCap: number;
  bonusPackDiscountPct: number;
  announcementAr: string;
  announcementEn: string;
  maintenanceNotice: boolean;
}

interface LiveEventRecord {
  id: string;
  titleAr: string;
  titleEn: string;
  descAr: string;
  descEn: string;
  badgeAr: string;
  badgeEn: string;
  rewardCoins: number;
  rewardGp: number;
  accent: string;
  active: boolean;
  createdAt: number;
}

interface CustomPackRecord {
  id: string;
  kind: 'PLAYER' | 'COACH';
  name: string;
  nameAr: string;
  description: string;
  descriptionAr: string;
  cost: number;
  gpCost?: number;
  cardCount: number;
  odds: Record<Rarity, number>;
  accent: string;
  active: boolean;
  createdAt: number;
}

interface LiveGiftRecord {
  id: string;
  titleAr: string;
  titleEn: string;
  coins: number;
  gp: number;
  active: boolean;
  createdAt: number;
}

interface StoredLiveConfig {
  adminPasswordHash?: string; // scrypt "saltHex:hashHex" (never returned in API)
  settings: LiveGameSettings;
  events: LiveEventRecord[];
  customPacks: CustomPackRecord[];
  gifts: LiveGiftRecord[];
  updatedAt: number;
}

const DATA_DIR = path.resolve(__dirname, 'data');
const LIVE_CONFIG_PATH = path.resolve(DATA_DIR, 'live_config.json');
if (!LIVE_CONFIG_PATH.startsWith(DATA_DIR + path.sep)) {
  throw new Error('Invalid live config storage path');
}

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

function sanitizeText(raw: unknown, maxLen: number, fallback = ''): string {
  const cleaned = String(raw ?? '')
    .replace(/[\u0000-\u001f\u007f<>]/g, '')
    .trim()
    .slice(0, maxLen);
  return cleaned || fallback;
}

function sanitizeHex(raw: unknown, fallback = '#38bdf8'): string {
  const s = String(raw ?? '').trim();
  return HEX_COLOR_RE.test(s) ? s : fallback;
}

function normalizeOdds(raw: unknown): Record<Rarity, number> {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  let legend = Math.round(clampNum(obj.LEGEND, 0, 100, 10));
  let epic = Math.round(clampNum(obj.EPIC, 0, 100, 25));
  let elite = Math.round(clampNum(obj.ELITE, 0, 100, 35));
  let standard = Math.round(clampNum(obj.STANDARD, 0, 100, 30));
  const sum = legend + epic + elite + standard;
  if (sum <= 0) return { LEGEND: 10, EPIC: 25, ELITE: 35, STANDARD: 30 };
  if (sum !== 100) {
    const scale = 100 / sum;
    legend = Math.round(legend * scale);
    epic = Math.round(epic * scale);
    elite = Math.round(elite * scale);
    standard = Math.max(0, 100 - legend - epic - elite);
  }
  return { LEGEND: legend, EPIC: epic, ELITE: elite, STANDARD: standard };
}

function createDefaultLiveConfig(): StoredLiveConfig {
  const now = Date.now();
  return {
    settings: {
      coinMultiplier: 1,
      gpMultiplier: 1,
      defaultWeather: 'NIGHT',
      gkSaveCap: 0.72,
      bonusPackDiscountPct: 0,
      announcementAr: '',
      announcementEn: '',
      maintenanceNotice: false,
    },
    events: [
      {
        id: 'evt_weekend_stars',
        titleAr: 'مهرجان نجوم الأسبوع',
        titleEn: 'Weekend Stars Festival',
        descAr: 'العب واستلم مكافأة احتفالية فورية من كوينز وGP لتقوية فريقك!',
        descEn: 'Claim a live festival bonus of coins and GP to boost your squad!',
        badgeAr: 'حدث حيّ',
        badgeEn: 'LIVE',
        rewardCoins: 1000,
        rewardGp: 15000,
        accent: '#f59e0b',
        active: true,
        createdAt: now,
      },
      {
        id: 'evt_rain_cup',
        titleAr: 'تحدي ليلة المطر',
        titleEn: 'Rainy Night Challenge',
        descAr: 'احتفالاً بإضافة الطقس الواقعي — مكافأة خاصة لكل المدربين الآن!',
        descEn: 'Celebrating real 3D weather — special bonus for all managers!',
        badgeAr: 'جديد',
        badgeEn: 'NEW',
        rewardCoins: 650,
        rewardGp: 12000,
        accent: '#38bdf8',
        active: true,
        createdAt: now - 1000,
      },
    ],
    customPacks: [
      {
        id: 'cpack_event_flash',
        kind: 'PLAYER',
        name: 'Flash Event Pack',
        nameAr: 'باك الحدث السريع',
        description: 'Limited live event pack with boosted EPIC & LEGEND walkout odds.',
        descriptionAr: 'باك حدث محدود بنسب ظهور مرتفعة للأساطير والإيبك داخل الملعب.',
        cost: 750,
        cardCount: 3,
        odds: { LEGEND: 18, EPIC: 34, ELITE: 32, STANDARD: 16 },
        accent: '#10b981',
        active: true,
        createdAt: now,
      },
    ],
    gifts: [
      {
        id: 'gift_welcome_2027',
        titleAr: 'هدية الإدارة الترحيبية',
        titleEn: 'Admin Welcome Gift',
        coins: 500,
        gp: 10000,
        active: true,
        createdAt: now,
      },
    ],
    updatedAt: now,
  };
}

function loadLiveConfig(): StoredLiveConfig {
  try {
    if (fs.existsSync(LIVE_CONFIG_PATH)) {
      const raw = fs.readFileSync(LIVE_CONFIG_PATH, 'utf8');
      const parsed = JSON.parse(raw) as Partial<StoredLiveConfig>;
      const def = createDefaultLiveConfig();
      return {
        adminPasswordHash:
          typeof parsed.adminPasswordHash === 'string' && parsed.adminPasswordHash.includes(':')
            ? parsed.adminPasswordHash
            : undefined,
        settings: { ...def.settings, ...(parsed.settings ?? {}) },
        events: Array.isArray(parsed.events) ? parsed.events : def.events,
        customPacks: Array.isArray(parsed.customPacks) ? parsed.customPacks : def.customPacks,
        gifts: Array.isArray(parsed.gifts) ? parsed.gifts : def.gifts,
        updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
      };
    }
  } catch {
    // Fall back to defaults on corrupt JSON
  }
  return createDefaultLiveConfig();
}

let liveConfig: StoredLiveConfig = loadLiveConfig();

function saveLiveConfig(): void {
  liveConfig.updatedAt = Date.now();
  try {
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(LIVE_CONFIG_PATH, JSON.stringify(liveConfig, null, 2), 'utf8');
  } catch {
    // Ignore disk errors in read-only environments; in-memory state stays active
  }
}

function publicLiveConfig() {
  return {
    settings: liveConfig.settings,
    events: liveConfig.events.filter((e) => e.active),
    customPacks: liveConfig.customPacks.filter((p) => p.active),
    gifts: liveConfig.gifts.filter((g) => g.active),
    updatedAt: liveConfig.updatedAt,
  };
}

function broadcastAllClients(payload: Record<string, unknown>): void {
  const raw = JSON.stringify(payload);
  for (const sock of allSockets) {
    if (sock.readyState === WebSocket.OPEN) {
      try {
        sock.send(raw);
      } catch {
        // Ignore broken sockets
      }
    }
  }
}

function pushLiveConfigToAll(): void {
  broadcastAllClients({ type: 'live:config', config: publicLiveConfig() });
}

// Secure password hashing (scrypt) & in-memory Bearer sessions
const adminSessions = new Map<string, number>(); // token -> expiresAt
const loginAttempts = new Map<string, { count: number; resetAt: number }>();

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPasswordHash(password: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function verifyConstantTimeString(a: string, b: string): boolean {
  const ha = crypto.createHash('sha256').update(a).digest();
  const hb = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(ha, hb);
}

function createAdminToken(): string {
  const token = crypto.randomBytes(32).toString('hex');
  adminSessions.set(token, Date.now() + 1000 * 60 * 60 * 8); // 8h session
  return token;
}

function extractBearerToken(req: express.Request): string {
  const hdr = String(req.headers.authorization ?? '');
  if (!hdr.startsWith('Bearer ')) return '';
  return hdr.slice(7).trim();
}

function isTokenValid(token: string): boolean {
  if (!token) return false;
  const exp = adminSessions.get(token);
  if (!exp) return false;
  if (Date.now() > exp) {
    adminSessions.delete(token);
    return false;
  }
  return true;
}

function requireAdmin(req: express.Request, res: express.Response, next: express.NextFunction): void {
  const token = extractBearerToken(req);
  if (!isTokenValid(token)) {
    res.status(401).json({ ok: false, message: 'Unauthorized' });
    return;
  }
  next();
}

function checkLoginRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry || now > entry.resetAt) {
    loginAttempts.set(ip, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  entry.count++;
  return entry.count <= 10;
}

function normalizeDigits(input: string): string {
  // Convert Arabic-Indic (٠-٩) and Eastern Arabic-Indic (۰-۹) digits to ASCII
  return input
    .replace(/[\u0660-\u0669]/g, (c) => String(c.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (c) => String(c.charCodeAt(0) - 0x06f0));
}

function sanitizeCode(raw: unknown): string {
  let str = normalizeDigits(String(raw ?? '')).trim();
  // Automatically extract ?room=CODE if user pasted a full invite link
  const m = str.match(/[?&]room=([A-Za-z0-9]{4,10})/i);
  if (m) str = m[1];
  const cleaned = str
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 10);
  if (ROOM_CODE_RE.test(cleaned)) return cleaned;
  return '';
}

function sanitizeWeather(raw: unknown): WeatherMode {
  return raw === 'DAY' || raw === 'SUNSET' || raw === 'NIGHT' || raw === 'RAIN' || raw === 'SNOW'
    ? raw
    : 'NIGHT';
}

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 20; attempt++) {
    let code = '';
    const bytes = crypto.randomBytes(6);
    for (let i = 0; i < 6; i++) {
      code += chars[bytes[i] % chars.length];
    }
    if (!rooms.has(code)) return code;
  }
  return crypto.randomBytes(3).toString('hex').toUpperCase();
}

function sanitizeName(raw: unknown, fallback: string): string {
  const trimmed = String(raw ?? '')
    .replace(/[\u0000-\u001f\u007f<>]/g, '')
    .trim()
    .slice(0, 24);
  return trimmed || fallback;
}

function sanitizeTeamId(raw: unknown, fallback: string): string {
  const val = String(raw ?? '').trim();
  return TEAM_ID_RE.test(val) ? val : fallback;
}

function clampNum(raw: unknown, min: number, max: number, fallback = 0): number {
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function sendJson(ws: WebSocket | null | undefined, payload: Record<string, unknown>): void {
  if (!ws || ws.readyState !== WebSocket.OPEN) return;
  try {
    ws.send(JSON.stringify(payload));
  } catch {
    // Ignore write failures on closing sockets
  }
}

function serializeRoom(room: RoomState) {
  return {
    code: room.code,
    status: room.status,
    mode: room.mode,
    weather: room.weather,
    stadiumId: room.stadiumId,
    matchMinutes: room.matchMinutes,
    isPublic: room.isPublic,
    host: room.host
      ? {
          id: room.host.id,
          name: room.host.name,
          teamId: room.host.teamId,
          ready: room.host.ready,
          role: room.host.role,
        }
      : null,
    guest: room.guest
      ? {
          id: room.guest.id,
          name: room.guest.name,
          teamId: room.guest.teamId,
          ready: room.guest.ready,
          role: room.guest.role,
        }
      : null,
    updatedAt: room.updatedAt,
  };
}

function broadcastRoom(room: RoomState, type = 'room:update'): void {
  const data = { type, room: serializeRoom(room) };
  sendJson(room.host?.ws, data);
  sendJson(room.guest?.ws, data);
}

function removePlayerFromRoom(ws: WebSocket, explicitLeave = false): void {
  const meta = socketMeta.get(ws);
  if (!meta) return;
  socketMeta.delete(ws);
  const room = rooms.get(meta.roomCode);
  if (!room) return;

  const now = Date.now();
  if (room.host?.ws === ws) {
    if (explicitLeave) {
      room.host = null;
      room.status = 'LOBBY';
      sendJson(room.guest?.ws, { type: 'room:peer_left', role: 'HOST' });
    } else {
      room.host.ws = null;
      room.host.disconnectedAt = now;
    }
  } else if (room.guest?.ws === ws) {
    if (explicitLeave) {
      room.guest = null;
      room.status = 'LOBBY';
      sendJson(room.host?.ws, { type: 'room:peer_left', role: 'GUEST' });
    } else {
      room.guest.ws = null;
      room.guest.disconnectedAt = now;
    }
  }

  room.updatedAt = now;
  const hostGone = !room.host;
  const guestGone = !room.guest;
  if (explicitLeave && hostGone && guestGone) {
    rooms.delete(room.code);
  } else {
    broadcastRoom(room);
  }
}

function checkRateLimit(player: RoomPlayer, maxPerSec: number): boolean {
  const now = Date.now();
  if (now - player.msgWindowStart >= 1000) {
    player.msgWindowStart = now;
    player.msgCount = 0;
  }
  player.msgCount++;
  return player.msgCount <= maxPerSec;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', true);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rooms: rooms.size, clients: allSockets.size, uptime: Math.round(process.uptime()) });
  });

  // ==================== VODAFONE CASH TOP-UP DESK (Server-Verified Single-Use Code) ====================
  const VODAFONE_WALLET_NUMBER = '01229877018';
  const VODAFONE_ORDER_TTL_MS = 30 * 60 * 1000;
  const VODAFONE_ORDERS_PATH = path.resolve(DATA_DIR, 'vodafone_orders.json');
  if (!VODAFONE_ORDERS_PATH.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid vodafone orders path');
  }
  const EGYPT_PHONE_RE = /^01[0125]\d{8}$/;
  const VF_CODE_RE = /^VF-[A-Z0-9]{6}$/;

  interface VodafonePackage {
    id: string;
    egpPrice: number;
    coins: number;
    bonusGp: number;
    labelAr: string;
    labelEn: string;
  }

  const VODAFONE_PACKAGES: readonly VodafonePackage[] = [
    { id: 'vf_500', egpPrice: 35, coins: 500, bonusGp: 10000, labelAr: 'حزمة البداية', labelEn: 'Starter Pouch' },
    { id: 'vf_1500', egpPrice: 95, coins: 1500, bonusGp: 32000, labelAr: 'حزمة المحترفين', labelEn: 'Pro Bundle' },
    { id: 'vf_4000', egpPrice: 220, coins: 4000, bonusGp: 85000, labelAr: 'حزمة الأساطير', labelEn: 'Legends Vault' },
    { id: 'vf_10000', egpPrice: 490, coins: 10000, bonusGp: 220000, labelAr: 'حزمة الأبطال الكبرى', labelEn: 'Champions Chest' },
  ];

  interface StoredVodafoneOrder {
    orderId: string;
    bundleId: string;
    egpPrice: number;
    coins: number;
    bonusGp: number;
    senderPhoneMasked: string;
    transferRef: string;
    codeHash: string; // SHA-256 hex digest of confirmation code
    status: 'PENDING' | 'REDEEMED';
    createdAt: number;
    expiresAt: number;
    redeemedAt?: number;
  }

  const vfOrders = new Map<string, StoredVodafoneOrder>();
  const vfIpHits = new Map<string, { windowStart: number; count: number }>();

  const loadVfOrders = () => {
    try {
      if (!fs.existsSync(VODAFONE_ORDERS_PATH)) return;
      const raw = JSON.parse(fs.readFileSync(VODAFONE_ORDERS_PATH, 'utf8'));
      if (Array.isArray(raw)) {
        const now = Date.now();
        for (const row of raw) {
          if (row && typeof row.orderId === 'string' && typeof row.codeHash === 'string' && row.expiresAt > now - 86_400_000) {
            vfOrders.set(row.orderId, row as StoredVodafoneOrder);
          }
        }
      }
    } catch {
      // ignore corrupted orders file
    }
  };
  loadVfOrders();

  const saveVfOrders = () => {
    try {
      if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
      const list = Array.from(vfOrders.values()).slice(-200);
      const tmp = `${VODAFONE_ORDERS_PATH}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(list, null, 2), 'utf8');
      fs.renameSync(tmp, VODAFONE_ORDERS_PATH);
    } catch {
      // ignore disk write error
    }
  };

  const checkVfRateLimit = (ip: string, maxPerMin = 15): boolean => {
    const now = Date.now();
    const rec = vfIpHits.get(ip);
    if (!rec || now - rec.windowStart >= 60_000) {
      vfIpHits.set(ip, { windowStart: now, count: 1 });
      return true;
    }
    rec.count++;
    return rec.count <= maxPerMin;
  };

  const hashVfCode = (code: string): string =>
    crypto.createHash('sha256').update(code).digest('hex');

  const generateVfCode = (): string => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let out = '';
    for (let i = 0; i < 6; i++) out += chars[crypto.randomInt(0, chars.length)];
    return `VF-${out}`;
  };

  app.get('/api/topup/vodafone/packages', (_req, res) => {
    res.json({
      ok: true,
      walletNumber: VODAFONE_WALLET_NUMBER,
      packages: VODAFONE_PACKAGES,
    });
  });

  app.post('/api/topup/vodafone/create', (req, res) => {
    const ip = String(req.ip ?? req.socket.remoteAddress ?? 'unknown');
    if (!checkVfRateLimit(ip, 12)) {
      res.status(429).json({ ok: false, error: 'Too many requests. Please wait a minute.' });
      return;
    }
    const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const bundleId = sanitizeText(body.bundleId, 32);
    const senderPhone = String(body.senderPhone ?? '').replace(/\D/g, '').slice(0, 11);
    const transferRef = sanitizeText(body.transferRef, 40, '');

    const pkg = VODAFONE_PACKAGES.find((p) => p.id === bundleId);
    if (!pkg) {
      res.status(400).json({ ok: false, error: 'Invalid recharge package.' });
      return;
    }
    if (!EGYPT_PHONE_RE.test(senderPhone)) {
      res.status(400).json({ ok: false, error: 'Invalid Egyptian Vodafone Cash number (11 digits starting with 01).' });
      return;
    }

    const orderId = `VFO_${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
    const code = generateVfCode();
    const now = Date.now();
    const order: StoredVodafoneOrder = {
      orderId,
      bundleId: pkg.id,
      egpPrice: pkg.egpPrice,
      coins: pkg.coins,
      bonusGp: pkg.bonusGp,
      senderPhoneMasked: `${senderPhone.slice(0, 3)}****${senderPhone.slice(-3)}`,
      transferRef,
      codeHash: hashVfCode(code),
      status: 'PENDING',
      createdAt: now,
      expiresAt: now + VODAFONE_ORDER_TTL_MS,
    };
    vfOrders.set(orderId, order);
    saveVfOrders();

    res.json({
      ok: true,
      orderId,
      walletNumber: VODAFONE_WALLET_NUMBER,
      egpPrice: pkg.egpPrice,
      coins: pkg.coins,
      bonusGp: pkg.bonusGp,
      confirmationCode: code,
      expiresAt: order.expiresAt,
    });
  });

  app.post('/api/topup/vodafone/verify', (req, res) => {
    const ip = String(req.ip ?? req.socket.remoteAddress ?? 'unknown');
    if (!checkVfRateLimit(ip, 18)) {
      res.status(429).json({ ok: false, error: 'Too many verification attempts. Please wait a minute.' });
      return;
    }
    const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const orderId = sanitizeText(body.orderId, 40).toUpperCase();
    const code = sanitizeText(body.code, 16).toUpperCase();

    if (!orderId || !VF_CODE_RE.test(code)) {
      res.status(400).json({ ok: false, error: 'Invalid order ID or confirmation code format (VF-XXXXXX).' });
      return;
    }
    const order = vfOrders.get(orderId);
    if (!order) {
      res.status(404).json({ ok: false, error: 'Top-up order not found.' });
      return;
    }
    if (order.status === 'REDEEMED') {
      res.status(409).json({ ok: false, error: 'This confirmation code has already been redeemed.' });
      return;
    }
    if (Date.now() > order.expiresAt) {
      res.status(410).json({ ok: false, error: 'This confirmation code has expired. Create a new order.' });
      return;
    }

    const expectedBuf = Buffer.from(order.codeHash, 'hex');
    const actualBuf = Buffer.from(hashVfCode(code), 'hex');
    if (expectedBuf.length !== actualBuf.length || !crypto.timingSafeEqual(expectedBuf, actualBuf)) {
      res.status(401).json({ ok: false, error: 'Incorrect confirmation code.' });
      return;
    }

    order.status = 'REDEEMED';
    order.redeemedAt = Date.now();
    saveVfOrders();

    res.json({
      ok: true,
      orderId: order.orderId,
      bundleId: order.bundleId,
      coins: order.coins,
      bonusGp: order.bonusGp,
      egpPrice: order.egpPrice,
    });
  });

  // ==================== REAL PAYMENT GATEWAY ADAPTER (Paymob Egypt / Stripe Cards) ====================
  const hasPaymobKeys = () =>
    Boolean(
      (process.env.PAYMOB_API_KEY ?? '').trim() &&
        (process.env.PAYMOB_INTEGRATION_ID ?? '').trim() &&
        (process.env.PAYMOB_IFRAME_ID ?? '').trim(),
    );
  const hasStripeKeys = () => Boolean((process.env.STRIPE_SECRET_KEY ?? '').trim());

  app.get('/api/payments/methods', (_req, res) => {
    res.json({
      ok: true,
      methods: [
        {
          id: 'vodafone_cash',
          live: true,
          configured: true,
          walletNumber: VODAFONE_WALLET_NUMBER,
          labelAr: 'فودافون كاش',
          labelEn: 'Vodafone Cash',
        },
        {
          id: 'paymob',
          live: hasPaymobKeys(),
          configured: hasPaymobKeys(),
          labelAr: 'بطاقات / محافظ مصر (Paymob)',
          labelEn: 'Cards / Wallets (Paymob)',
        },
        {
          id: 'stripe',
          live: hasStripeKeys(),
          configured: hasStripeKeys(),
          labelAr: 'بطاقة بنكية عالمية (Stripe)',
          labelEn: 'Global Card (Stripe)',
        },
      ],
    });
  });

  app.post('/api/payments/paymob/create', async (req, res) => {
    const ip = String(req.ip ?? req.socket.remoteAddress ?? 'unknown');
    if (!checkVfRateLimit(ip, 10)) {
      res.status(429).json({ ok: false, error: 'Too many payment requests.' });
      return;
    }
    if (!hasPaymobKeys()) {
      res.status(503).json({
        ok: false,
        configured: false,
        error: 'Paymob merchant API keys are not configured on the server yet.',
      });
      return;
    }
    const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const bundleId = sanitizeText(body.bundleId, 32);
    const pkg = VODAFONE_PACKAGES.find((p) => p.id === bundleId);
    if (!pkg) {
      res.status(400).json({ ok: false, error: 'Invalid package.' });
      return;
    }
    try {
      const apiKey = (process.env.PAYMOB_API_KEY ?? '').trim();
      const integrationId = Number((process.env.PAYMOB_INTEGRATION_ID ?? '').trim());
      const iframeId = sanitizeText(process.env.PAYMOB_IFRAME_ID ?? '', 32);
      const authRes = await fetch('https://accept.paymob.com/api/auth/tokens', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ api_key: apiKey }),
      });
      const authData = (await authRes.json()) as { token?: string };
      if (!authRes.ok || !authData.token) {
        res.status(502).json({ ok: false, error: 'Paymob authentication failed.' });
        return;
      }
      const orderRes = await fetch('https://accept.paymob.com/api/ecommerce/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          auth_token: authData.token,
          delivery_needed: 'false',
          amount_cents: String(pkg.egpPrice * 100),
          currency: 'EGP',
          merchant_order_id: `PP_${pkg.id}_${Date.now()}`,
          items: [],
        }),
      });
      const orderData = (await orderRes.json()) as { id?: number };
      if (!orderRes.ok || !orderData.id) {
        res.status(502).json({ ok: false, error: 'Paymob order creation failed.' });
        return;
      }
      const keyRes = await fetch('https://accept.paymob.com/api/acceptance/payment_keys', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          auth_token: authData.token,
          amount_cents: String(pkg.egpPrice * 100),
          expiration: 3600,
          order_id: orderData.id,
          billing_data: {
            email: sanitizeText(body.email, 80, 'player@propitch.local'),
            first_name: sanitizeText(body.name, 40, 'Player'),
            last_name: 'Club',
            phone_number: String(body.phone ?? '01000000000').replace(/\D/g, '').slice(0, 15) || '01000000000',
            apartment: 'NA',
            floor: 'NA',
            street: 'NA',
            building: 'NA',
            shipping_method: 'NA',
            postal_code: 'NA',
            city: 'Cairo',
            country: 'EG',
            state: 'NA',
          },
          currency: 'EGP',
          integration_id: integrationId,
        }),
      });
      const keyData = (await keyRes.json()) as { token?: string };
      if (!keyRes.ok || !keyData.token) {
        res.status(502).json({ ok: false, error: 'Paymob payment key generation failed.' });
        return;
      }
      res.json({
        ok: true,
        checkoutUrl: `https://accept.paymob.com/api/acceptance/iframes/${encodeURIComponent(iframeId)}?payment_token=${encodeURIComponent(keyData.token)}`,
        orderId: String(orderData.id),
      });
    } catch {
      res.status(502).json({ ok: false, error: 'Failed to contact Paymob gateway.' });
    }
  });

  app.post('/api/payments/stripe/create', async (req, res) => {
    const ip = String(req.ip ?? req.socket.remoteAddress ?? 'unknown');
    if (!checkVfRateLimit(ip, 10)) {
      res.status(429).json({ ok: false, error: 'Too many payment requests.' });
      return;
    }
    if (!hasStripeKeys()) {
      res.status(503).json({
        ok: false,
        configured: false,
        error: 'Stripe secret key is not configured on the server yet.',
      });
      return;
    }
    const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const bundleId = sanitizeText(body.bundleId, 32);
    const pkg = VODAFONE_PACKAGES.find((p) => p.id === bundleId);
    if (!pkg) {
      res.status(400).json({ ok: false, error: 'Invalid package.' });
      return;
    }
    try {
      const secret = (process.env.STRIPE_SECRET_KEY ?? '').trim();
      const baseUrl = ((process.env.APP_BASE_URL ?? '').trim() || `https://${req.get('host')}`).replace(/\/+$/, '');
      const params = new URLSearchParams({
        mode: 'payment',
        success_url: `${baseUrl}/?payment=success&bundle=${encodeURIComponent(pkg.id)}`,
        cancel_url: `${baseUrl}/?payment=cancelled`,
        'line_items[0][price_data][currency]': 'egp',
        'line_items[0][price_data][unit_amount]': String(pkg.egpPrice * 100),
        'line_items[0][price_data][product_data][name]': `${pkg.coins} Coins + ${pkg.bonusGp} GP`,
        'line_items[0][quantity]': '1',
        'metadata[bundleId]': pkg.id,
      });
      const stRes = await fetch('https://api.stripe.com/v1/checkout/sessions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${secret}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: params.toString(),
      });
      const stData = (await stRes.json()) as { id?: string; url?: string };
      if (!stRes.ok || !stData.url) {
        res.status(502).json({ ok: false, error: 'Stripe checkout creation failed.' });
        return;
      }
      res.json({ ok: true, checkoutUrl: stData.url, sessionId: stData.id });
    } catch {
      res.status(502).json({ ok: false, error: 'Failed to contact Stripe gateway.' });
    }
  });

  // Admin-protected Vodafone Cash orders review endpoint (never exposes codeHash!)
  app.get('/api/admin/vodafone/orders', (req, res) => {
    if (!isTokenValid(extractBearerToken(req))) {
      res.status(401).json({ ok: false, error: 'Admin sign-in required' });
      return;
    }
    const orders = Array.from(vfOrders.values())
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, 100)
      .map(({ codeHash: _omit, ...safe }) => safe);
    res.json({ ok: true, walletNumber: VODAFONE_WALLET_NUMBER, orders });
  });

  // Public live config for game clients
  app.get('/api/live-config', (_req, res) => {
    res.json({ ok: true, config: publicLiveConfig() });
  });

  // Admin auth status & one-time setup / login
  app.get('/api/admin/status', (req, res) => {
    const envPass = (process.env.ADMIN_PASSCODE ?? '').trim();
    const configured = Boolean(envPass || liveConfig.adminPasswordHash);
    const authenticated = isTokenValid(extractBearerToken(req));
    res.json({ ok: true, configured, envLocked: Boolean(envPass), authenticated });
  });

  app.post('/api/admin/setup', (req, res) => {
    const envPass = (process.env.ADMIN_PASSCODE ?? '').trim();
    if (envPass || liveConfig.adminPasswordHash) {
      res.status(409).json({ ok: false, message: 'Admin password already configured' });
      return;
    }
    const password = String(req.body?.password ?? '');
    if (password.length < 4 || password.length > 64) {
      res.status(400).json({ ok: false, message: 'Password must be 4-64 characters' });
      return;
    }
    liveConfig.adminPasswordHash = hashPassword(password);
    saveLiveConfig();
    const token = createAdminToken();
    res.json({ ok: true, token });
  });

  app.post('/api/admin/login', (req, res) => {
    const ip = req.ip || 'unknown';
    if (!checkLoginRateLimit(ip)) {
      res.status(429).json({ ok: false, message: 'Too many attempts, please wait' });
      return;
    }
    const password = String(req.body?.password ?? '');
    const envPass = (process.env.ADMIN_PASSCODE ?? '').trim();
    let valid = false;
    if (envPass) {
      valid = verifyConstantTimeString(password, envPass);
    } else if (liveConfig.adminPasswordHash) {
      valid = verifyPasswordHash(password, liveConfig.adminPasswordHash);
    } else {
      res.status(409).json({ ok: false, message: 'Admin setup required first' });
      return;
    }
    if (!valid) {
      res.status(401).json({ ok: false, message: 'Invalid password' });
      return;
    }
    const token = createAdminToken();
    res.json({ ok: true, token });
  });

  app.post('/api/admin/logout', (req, res) => {
    const token = extractBearerToken(req);
    if (token) adminSessions.delete(token);
    res.json({ ok: true });
  });

  // Protected Admin Routes
  app.get('/api/admin/config', requireAdmin, (_req, res) => {
    res.json({
      ok: true,
      config: {
        settings: liveConfig.settings,
        events: liveConfig.events,
        customPacks: liveConfig.customPacks,
        gifts: liveConfig.gifts,
        updatedAt: liveConfig.updatedAt,
      },
      stats: {
        connectedClients: allSockets.size,
        activeRooms: rooms.size,
        uptimeSec: Math.round(process.uptime()),
      },
    });
  });

  app.put('/api/admin/settings', requireAdmin, (req, res) => {
    const b = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    liveConfig.settings = {
      coinMultiplier: Number(clampNum(b.coinMultiplier, 0.5, 5, liveConfig.settings.coinMultiplier).toFixed(2)),
      gpMultiplier: Number(clampNum(b.gpMultiplier, 0.5, 5, liveConfig.settings.gpMultiplier).toFixed(2)),
      defaultWeather: b.defaultWeather !== undefined ? sanitizeWeather(b.defaultWeather) : liveConfig.settings.defaultWeather,
      gkSaveCap: Number(clampNum(b.gkSaveCap, 0.3, 0.9, liveConfig.settings.gkSaveCap).toFixed(2)),
      bonusPackDiscountPct: Math.round(clampNum(b.bonusPackDiscountPct, 0, 60, liveConfig.settings.bonusPackDiscountPct)),
      announcementAr: b.announcementAr !== undefined ? sanitizeText(b.announcementAr, 160, '') : liveConfig.settings.announcementAr,
      announcementEn: b.announcementEn !== undefined ? sanitizeText(b.announcementEn, 160, '') : liveConfig.settings.announcementEn,
      maintenanceNotice: b.maintenanceNotice !== undefined ? Boolean(b.maintenanceNotice) : liveConfig.settings.maintenanceNotice,
    };
    saveLiveConfig();
    pushLiveConfigToAll();
    res.json({ ok: true, settings: liveConfig.settings });
  });

  app.post('/api/admin/events', requireAdmin, (req, res) => {
    const b = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const titleAr = sanitizeText(b.titleAr, 60);
    const titleEn = sanitizeText(b.titleEn, 60, titleAr);
    if (!titleAr && !titleEn) {
      res.status(400).json({ ok: false, message: 'Event title is required' });
      return;
    }
    const ev: LiveEventRecord = {
      id: `evt_${crypto.randomBytes(5).toString('hex')}`,
      titleAr: titleAr || titleEn,
      titleEn: titleEn || titleAr,
      descAr: sanitizeText(b.descAr, 180, titleAr || titleEn),
      descEn: sanitizeText(b.descEn, 180, titleEn || titleAr),
      badgeAr: sanitizeText(b.badgeAr, 16, 'حدث'),
      badgeEn: sanitizeText(b.badgeEn, 16, 'EVENT'),
      rewardCoins: Math.round(clampNum(b.rewardCoins, 0, 50000, 500)),
      rewardGp: Math.round(clampNum(b.rewardGp, 0, 500000, 5000)),
      accent: sanitizeHex(b.accent, '#f59e0b'),
      active: b.active !== false,
      createdAt: Date.now(),
    };
    liveConfig.events.unshift(ev);
    liveConfig.events = liveConfig.events.slice(0, 40);
    saveLiveConfig();
    pushLiveConfigToAll();
    res.json({ ok: true, event: ev });
  });

  app.put('/api/admin/events/:id', requireAdmin, (req, res) => {
    const ev = liveConfig.events.find((e) => e.id === req.params.id);
    if (!ev) {
      res.status(404).json({ ok: false, message: 'Event not found' });
      return;
    }
    const b = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    if (b.titleAr !== undefined) ev.titleAr = sanitizeText(b.titleAr, 60, ev.titleAr);
    if (b.titleEn !== undefined) ev.titleEn = sanitizeText(b.titleEn, 60, ev.titleEn);
    if (b.descAr !== undefined) ev.descAr = sanitizeText(b.descAr, 180, ev.descAr);
    if (b.descEn !== undefined) ev.descEn = sanitizeText(b.descEn, 180, ev.descEn);
    if (b.badgeAr !== undefined) ev.badgeAr = sanitizeText(b.badgeAr, 16, ev.badgeAr);
    if (b.badgeEn !== undefined) ev.badgeEn = sanitizeText(b.badgeEn, 16, ev.badgeEn);
    if (b.rewardCoins !== undefined) ev.rewardCoins = Math.round(clampNum(b.rewardCoins, 0, 50000, ev.rewardCoins));
    if (b.rewardGp !== undefined) ev.rewardGp = Math.round(clampNum(b.rewardGp, 0, 500000, ev.rewardGp));
    if (b.accent !== undefined) ev.accent = sanitizeHex(b.accent, ev.accent);
    if (b.active !== undefined) ev.active = Boolean(b.active);
    saveLiveConfig();
    pushLiveConfigToAll();
    res.json({ ok: true, event: ev });
  });

  app.delete('/api/admin/events/:id', requireAdmin, (req, res) => {
    const before = liveConfig.events.length;
    liveConfig.events = liveConfig.events.filter((e) => e.id !== req.params.id);
    if (liveConfig.events.length === before) {
      res.status(404).json({ ok: false, message: 'Event not found' });
      return;
    }
    saveLiveConfig();
    pushLiveConfigToAll();
    res.json({ ok: true });
  });

  app.post('/api/admin/packs', requireAdmin, (req, res) => {
    const b = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const nameAr = sanitizeText(b.nameAr, 60);
    const name = sanitizeText(b.name, 60, nameAr);
    if (!nameAr && !name) {
      res.status(400).json({ ok: false, message: 'Pack name is required' });
      return;
    }
    const useGp = Boolean(b.useGp) || (typeof b.gpCost === 'number' && b.gpCost > 0);
    const pack: CustomPackRecord = {
      id: `cpack_${crypto.randomBytes(5).toString('hex')}`,
      kind: b.kind === 'COACH' ? 'COACH' : 'PLAYER',
      name: name || nameAr,
      nameAr: nameAr || name,
      description: sanitizeText(b.description, 180, name || nameAr),
      descriptionAr: sanitizeText(b.descriptionAr, 180, nameAr || name),
      cost: useGp ? 0 : Math.round(clampNum(b.cost, 50, 50000, 600)),
      gpCost: useGp ? Math.round(clampNum(b.gpCost ?? b.cost, 500, 500000, 15000)) : undefined,
      cardCount: Math.round(clampNum(b.cardCount, 1, 5, 3)),
      odds: normalizeOdds(b.odds),
      accent: sanitizeHex(b.accent, '#38bdf8'),
      active: b.active !== false,
      createdAt: Date.now(),
    };
    liveConfig.customPacks.unshift(pack);
    liveConfig.customPacks = liveConfig.customPacks.slice(0, 30);
    saveLiveConfig();
    pushLiveConfigToAll();
    res.json({ ok: true, pack });
  });

  app.put('/api/admin/packs/:id', requireAdmin, (req, res) => {
    const pk = liveConfig.customPacks.find((p) => p.id === req.params.id);
    if (!pk) {
      res.status(404).json({ ok: false, message: 'Pack not found' });
      return;
    }
    const b = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    if (b.name !== undefined) pk.name = sanitizeText(b.name, 60, pk.name);
    if (b.nameAr !== undefined) pk.nameAr = sanitizeText(b.nameAr, 60, pk.nameAr);
    if (b.description !== undefined) pk.description = sanitizeText(b.description, 180, pk.description);
    if (b.descriptionAr !== undefined) pk.descriptionAr = sanitizeText(b.descriptionAr, 180, pk.descriptionAr);
    if (b.kind === 'PLAYER' || b.kind === 'COACH') pk.kind = b.kind;
    if (b.cardCount !== undefined) pk.cardCount = Math.round(clampNum(b.cardCount, 1, 5, pk.cardCount));
    if (b.odds !== undefined) pk.odds = normalizeOdds(b.odds);
    if (b.accent !== undefined) pk.accent = sanitizeHex(b.accent, pk.accent);
    if (b.active !== undefined) pk.active = Boolean(b.active);
    if (b.cost !== undefined) pk.cost = Math.round(clampNum(b.cost, 0, 50000, pk.cost));
    if (b.gpCost !== undefined) {
      const gpVal = Math.round(clampNum(b.gpCost, 0, 500000, 0));
      pk.gpCost = gpVal > 0 ? gpVal : undefined;
    }
    saveLiveConfig();
    pushLiveConfigToAll();
    res.json({ ok: true, pack: pk });
  });

  app.delete('/api/admin/packs/:id', requireAdmin, (req, res) => {
    const before = liveConfig.customPacks.length;
    liveConfig.customPacks = liveConfig.customPacks.filter((p) => p.id !== req.params.id);
    if (liveConfig.customPacks.length === before) {
      res.status(404).json({ ok: false, message: 'Pack not found' });
      return;
    }
    saveLiveConfig();
    pushLiveConfigToAll();
    res.json({ ok: true });
  });

  app.post('/api/admin/gifts', requireAdmin, (req, res) => {
    const b = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const titleAr = sanitizeText(b.titleAr, 60, 'هدية من الإدارة');
    const titleEn = sanitizeText(b.titleEn, 60, 'Admin Gift Drop');
    const gift: LiveGiftRecord = {
      id: `gift_${crypto.randomBytes(5).toString('hex')}`,
      titleAr,
      titleEn,
      coins: Math.round(clampNum(b.coins, 0, 50000, 500)),
      gp: Math.round(clampNum(b.gp, 0, 500000, 10000)),
      active: true,
      createdAt: Date.now(),
    };
    liveConfig.gifts.unshift(gift);
    liveConfig.gifts = liveConfig.gifts.slice(0, 25);
    saveLiveConfig();
    pushLiveConfigToAll();
    res.json({ ok: true, gift });
  });

  app.delete('/api/admin/gifts/:id', requireAdmin, (req, res) => {
    const before = liveConfig.gifts.length;
    liveConfig.gifts = liveConfig.gifts.filter((g) => g.id !== req.params.id);
    if (liveConfig.gifts.length === before) {
      res.status(404).json({ ok: false, message: 'Gift not found' });
      return;
    }
    saveLiveConfig();
    pushLiveConfigToAll();
    res.json({ ok: true });
  });

  app.post('/api/admin/broadcast', requireAdmin, (req, res) => {
    const b = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const messageAr = sanitizeText(b.messageAr, 160);
    const messageEn = sanitizeText(b.messageEn, 160, messageAr);
    if (!messageAr && !messageEn) {
      res.status(400).json({ ok: false, message: 'Message is required' });
      return;
    }
    const payload = {
      type: 'live:broadcast',
      id: crypto.randomUUID(),
      messageAr: messageAr || messageEn,
      messageEn: messageEn || messageAr,
      accent: sanitizeHex(b.accent, '#38bdf8'),
      ts: Date.now(),
    };
    broadcastAllClients(payload);
    res.json({ ok: true, sentTo: allSockets.size });
  });

  app.get('/api/rooms', (_req, res) => {
    const now = Date.now();
    const open = Array.from(rooms.values())
      .filter((r) => {
        if (!r.isPublic || r.status !== 'LOBBY' || !r.host || r.guest) return false;
        if (r.host.disconnectedAt && now - r.host.disconnectedAt > ROOM_DISCONNECT_GRACE_MS) return false;
        return true;
      })
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .slice(0, 20)
      .map((r) => ({
        code: r.code,
        hostName: r.host?.name ?? 'Host',
        hostTeamId: r.host?.teamId ?? 'team_real_madrid',
        mode: r.mode,
        weather: r.weather,
        stadiumId: r.stadiumId,
        createdAt: r.createdAt,
      }));
    res.json({ rooms: open });
  });

  app.get('/api/rooms/:code', (req, res) => {
    const code = sanitizeCode(req.params.code);
    const room = code ? rooms.get(code) : undefined;
    if (!room || !room.host) {
      res.status(404).json({ ok: false, code: 'NOT_FOUND', message: 'Room not found' });
      return;
    }
    res.json({ ok: true, room: serializeRoom(room) });
  });

  app.get('/api/pad-rooms/:code', (req, res) => {
    const code = sanitizeCode(req.params.code);
    const room = code ? padRooms.get(code) : undefined;
    if (!room) {
      res.status(404).json({ ok: false, message: 'Pad room not found' });
      return;
    }
    res.json({
      ok: true,
      code: room.code,
      p1Connected: Boolean(room.p1),
      p2Connected: Boolean(room.p2),
    });
  });

  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(__dirname, 'dist');
  const useStaticProd = isProd && fs.existsSync(distDir);

  const server = http.createServer(app);
  const wss = new WebSocketServer({
    server,
    path: '/ws',
    maxPayload: 32 * 1024,
  });

  wss.on('connection', (ws: WebSocket) => {
    allSockets.add(ws);
    sendJson(ws, { type: 'server:hello', ts: Date.now() });
    sendJson(ws, { type: 'live:config', config: publicLiveConfig() });

    ws.on('message', (rawBuf) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(rawBuf));
      } catch {
        return;
      }
      if (!msg || typeof msg.type !== 'string') return;

      const msgType = msg.type;

      // Live latency ping/pong
      if (msgType === 'match:ping') {
        sendJson(ws, { type: 'match:pong', t: clampNum(msg.t, 0, Number.MAX_SAFE_INTEGER, Date.now()) });
        return;
      }

      // ==================== WIRELESS MOBILE GAMEPAD HANDLERS ====================
      if (msgType === 'pad:ping') {
        sendJson(ws, { type: 'pad:pong', t: clampNum(msg.t, 0, Number.MAX_SAFE_INTEGER, Date.now()) });
        return;
      }

      if (msgType === 'pad:create_host') {
        removePadSocket(ws);
        const requested = sanitizeCode(msg.code);
        const existing = requested ? padRooms.get(requested) : undefined;
        const canReclaim = Boolean(existing && existing.hostWs.readyState !== WebSocket.OPEN);
        let code: string;
        if (requested && (!existing || canReclaim)) {
          code = requested;
        } else {
          code = generatePadCode();
        }
        const now = Date.now();
        const padRoom: PadRoomState = {
          code,
          createdAt: canReclaim && existing ? existing.createdAt : now,
          updatedAt: now,
          hostWs: ws,
          p1: canReclaim && existing ? existing.p1 : null,
          p2: canReclaim && existing ? existing.p2 : null,
        };
        padRooms.set(code, padRoom);
        padSocketMeta.set(ws, { code, role: 'HOST' });
        sendJson(ws, { type: 'pad:created', code });
        broadcastPadStatus(padRoom);
        return;
      }

      if (msgType === 'pad:join') {
        removePadSocket(ws);
        const code = sanitizeCode(msg.code);
        const padRoom = code ? padRooms.get(code) : undefined;
        if (!code || !padRoom) {
          sendJson(ws, { type: 'pad:error', code: 'NOT_FOUND', message: 'كود الغرفة غير موجود أو انتهى' });
          return;
        }
        const reqSlot = msg.slot === 'P1' || msg.slot === 'P2' ? msg.slot : null;
        let chosenSlot: PadSlot | null = null;
        if (reqSlot === 'P1' && (!padRoom.p1 || padRoom.p1.ws.readyState !== WebSocket.OPEN)) {
          chosenSlot = 'P1';
        } else if (reqSlot === 'P2' && (!padRoom.p2 || padRoom.p2.ws.readyState !== WebSocket.OPEN)) {
          chosenSlot = 'P2';
        } else if (!padRoom.p1 || padRoom.p1.ws.readyState !== WebSocket.OPEN) {
          chosenSlot = 'P1';
        } else if (!padRoom.p2 || padRoom.p2.ws.readyState !== WebSocket.OPEN) {
          chosenSlot = 'P2';
        }
        if (!chosenSlot) {
          sendJson(ws, { type: 'pad:error', code: 'ROOM_FULL', message: 'الدراعات ممتلئة (P1 و P2 متصلان بالفعل)' });
          return;
        }
        const now = Date.now();
        const member: PadMember = {
          ws,
          name: sanitizeName(msg.name, chosenSlot === 'P1' ? 'دراع 1' : 'دراع 2'),
          connectedAt: now,
          lastSeen: now,
          msgWindowStart: now,
          msgCount: 0,
        };
        if (chosenSlot === 'P1') padRoom.p1 = member;
        else padRoom.p2 = member;
        padRoom.updatedAt = now;
        padSocketMeta.set(ws, { code, role: chosenSlot });
        sendJson(ws, { type: 'pad:joined', code, slot: chosenSlot, name: member.name });
        broadcastPadStatus(padRoom);
        return;
      }

      if (msgType === 'pad:input') {
        const pMeta = padSocketMeta.get(ws);
        if (!pMeta || pMeta.role === 'HOST') return;
        const padRoom = padRooms.get(pMeta.code);
        if (!padRoom || padRoom.hostWs.readyState !== WebSocket.OPEN) return;
        const member = pMeta.role === 'P1' ? padRoom.p1 : padRoom.p2;
        if (!member || member.ws !== ws) return;
        if (!padCheckRateLimit(member, 240)) return;
        member.lastSeen = Date.now();
        padRoom.updatedAt = member.lastSeen;
        const raw = (msg.payload && typeof msg.payload === 'object' ? msg.payload : {}) as Record<string, unknown>;
        const sanitized = {
          mx: clampNum(raw.mx, -1, 1, 0),
          mz: clampNum(raw.mz, -1, 1, 0),
          sprint: Boolean(raw.sprint),
          pass: Boolean(raw.pass),
          shoot: Boolean(raw.shoot),
          through: Boolean(raw.through),
          cross: Boolean(raw.cross),
          finesse: Boolean(raw.finesse),
          chip: Boolean(raw.chip),
          driven: Boolean(raw.driven),
          stunning: Boolean(raw.stunning),
          blitz: Boolean(raw.blitz),
          doubleTouch: Boolean(raw.doubleTouch),
          powerShot: Boolean(raw.powerShot),
          skill: Boolean(raw.skill),
          slide: Boolean(raw.slide),
          switchP: Boolean(raw.switchP),
          pause: Boolean(raw.pause),
        };
        sendJson(padRoom.hostWs, { type: 'pad:input', slot: pMeta.role, payload: sanitized });
        return;
      }

      if (msgType === 'pad:leave') {
        removePadSocket(ws);
        return;
      }

      if (msgType === 'room:create') {
        removePlayerFromRoom(ws, true);
        const requestedCode = sanitizeCode(msg.code);
        const code = requestedCode && !rooms.has(requestedCode) ? requestedCode : generateRoomCode();
        const mode: MatchMode = '11v11';
        const weather = sanitizeWeather(msg.weather);
        const sessionId = typeof msg.sessionId === 'string' && msg.sessionId.length >= 6 ? msg.sessionId.slice(0, 64) : crypto.randomUUID();
        const player: RoomPlayer = {
          id: crypto.randomUUID(),
          sessionId,
          name: sanitizeName(msg.playerName, 'المضيف'),
          teamId: sanitizeTeamId(msg.teamId, 'team_real_madrid'),
          ready: true,
          role: 'HOST',
          ws,
          disconnectedAt: null,
          lastSeen: Date.now(),
          msgWindowStart: Date.now(),
          msgCount: 0,
        };
        const room: RoomState = {
          code,
          createdAt: Date.now(),
          updatedAt: Date.now(),
          status: 'LOBBY',
          mode,
          weather,
          stadiumId: sanitizeTeamId(msg.stadiumId, 'bernabeu'),
          matchMinutes: Math.round(clampNum(msg.matchMinutes, 2, 10, 3)),
          isPublic: msg.isPublic !== false,
          host: player,
          guest: null,
        };
        rooms.set(code, room);
        socketMeta.set(ws, { roomCode: code, playerId: player.id, role: 'HOST' });
        sendJson(ws, { type: 'room:joined', role: 'HOST', playerId: player.id, room: serializeRoom(room) });
        return;
      }

      if (msgType === 'room:join') {
        removePlayerFromRoom(ws, true);
        const code = sanitizeCode(msg.code);
        const room = code ? rooms.get(code) : undefined;
        const sessionId = typeof msg.sessionId === 'string' && msg.sessionId.length >= 6 ? msg.sessionId.slice(0, 64) : crypto.randomUUID();
        if (!code) {
          sendJson(ws, { type: 'room:error', code: 'INVALID_CODE', message: 'Invalid room code format' });
          return;
        }
        if (!room || !room.host) {
          sendJson(ws, { type: 'room:error', code: 'NOT_FOUND', message: 'Room not found' });
          return;
        }

        // Seamless host reconnect reclaim!
        if (room.host.sessionId === sessionId) {
          room.host.ws = ws;
          room.host.disconnectedAt = null;
          room.host.lastSeen = Date.now();
          room.updatedAt = Date.now();
          socketMeta.set(ws, { roomCode: code, playerId: room.host.id, role: 'HOST' });
          sendJson(ws, { type: 'room:joined', role: 'HOST', playerId: room.host.id, room: serializeRoom(room) });
          broadcastRoom(room);
          return;
        }

        // Seamless guest reconnect reclaim or drop stale disconnected guest
        const guestStale =
          room.guest &&
          room.guest.disconnectedAt !== null &&
          Date.now() - room.guest.disconnectedAt > 10_000;
        if (room.guest && room.guest.sessionId === sessionId) {
          room.guest.ws = ws;
          room.guest.disconnectedAt = null;
          room.guest.lastSeen = Date.now();
          room.updatedAt = Date.now();
          socketMeta.set(ws, { roomCode: code, playerId: room.guest.id, role: 'GUEST' });
          sendJson(ws, { type: 'room:joined', role: 'GUEST', playerId: room.guest.id, room: serializeRoom(room) });
          broadcastRoom(room);
          return;
        }
        if (room.guest && room.guest.ws !== ws && !guestStale) {
          sendJson(ws, { type: 'room:error', code: 'ROOM_FULL', message: 'Room is full' });
          return;
        }
        const player: RoomPlayer = {
          id: crypto.randomUUID(),
          sessionId,
          name: sanitizeName(msg.playerName, 'الضيف'),
          teamId: sanitizeTeamId(msg.teamId, 'team_barcelona'),
          ready: true,
          role: 'GUEST',
          ws,
          disconnectedAt: null,
          lastSeen: Date.now(),
          msgWindowStart: Date.now(),
          msgCount: 0,
        };
        room.guest = player;
        room.updatedAt = Date.now();
        socketMeta.set(ws, { roomCode: code, playerId: player.id, role: 'GUEST' });
        sendJson(ws, { type: 'room:joined', role: 'GUEST', playerId: player.id, room: serializeRoom(room) });
        broadcastRoom(room);
        return;
      }

      if (msgType === 'room:rejoin') {
        const code = sanitizeCode(msg.code);
        const sessionId = typeof msg.sessionId === 'string' ? msg.sessionId.slice(0, 64) : '';
        const room = code ? rooms.get(code) : undefined;
        if (!room || !sessionId) return;
        if (room.host && room.host.sessionId === sessionId) {
          room.host.ws = ws;
          room.host.disconnectedAt = null;
          room.host.lastSeen = Date.now();
          socketMeta.set(ws, { roomCode: code, playerId: room.host.id, role: 'HOST' });
          sendJson(ws, { type: 'room:joined', role: 'HOST', playerId: room.host.id, room: serializeRoom(room) });
          broadcastRoom(room);
          return;
        }
        if (room.guest && room.guest.sessionId === sessionId) {
          room.guest.ws = ws;
          room.guest.disconnectedAt = null;
          room.guest.lastSeen = Date.now();
          socketMeta.set(ws, { roomCode: code, playerId: room.guest.id, role: 'GUEST' });
          sendJson(ws, { type: 'room:joined', role: 'GUEST', playerId: room.guest.id, room: serializeRoom(room) });
          broadcastRoom(room);
          return;
        }
        return;
      }

      if (msgType === 'room:leave') {
        removePlayerFromRoom(ws, true);
        return;
      }

      const meta = socketMeta.get(ws);
      if (!meta) return;
      const room = rooms.get(meta.roomCode);
      if (!room) return;
      const actor = meta.role === 'HOST' ? room.host : room.guest;
      if (!actor || actor.ws !== ws) return;
      actor.lastSeen = Date.now();

      if (msgType === 'room:team_update') {
        if (!checkRateLimit(actor, 20)) return;
        actor.teamId = sanitizeTeamId(msg.teamId, actor.teamId);
        if (typeof msg.playerName === 'string') {
          actor.name = sanitizeName(msg.playerName, actor.name);
        }
        if (meta.role === 'HOST') {
          room.mode = '11v11';
          if (msg.weather === 'DAY' || msg.weather === 'SUNSET' || msg.weather === 'NIGHT' || msg.weather === 'RAIN' || msg.weather === 'SNOW') {
            room.weather = msg.weather;
          }
          if (typeof msg.stadiumId === 'string') room.stadiumId = sanitizeTeamId(msg.stadiumId, room.stadiumId);
          if (msg.matchMinutes !== undefined) {
            room.matchMinutes = Math.round(clampNum(msg.matchMinutes, 2, 10, room.matchMinutes));
          }
          if (typeof msg.isPublic === 'boolean') room.isPublic = msg.isPublic;
        }
        room.updatedAt = Date.now();
        broadcastRoom(room);
        return;
      }

      if (msgType === 'room:ready') {
        if (!checkRateLimit(actor, 20)) return;
        actor.ready = Boolean(msg.ready);
        room.updatedAt = Date.now();
        broadcastRoom(room);
        return;
      }

      if (msgType === 'room:start') {
        if (meta.role !== 'HOST') return;
        if (!room.guest) {
          sendJson(ws, { type: 'room:error', code: 'NO_GUEST', message: 'Waiting for opponent to join' });
          return;
        }
        room.status = 'PLAYING';
        room.updatedAt = Date.now();
        broadcastRoom(room, 'room:match_start');
        return;
      }

      if (msgType === 'match:input') {
        // Guest streams live controls to Host
        if (meta.role !== 'GUEST' || !room.host) return;
        if (!checkRateLimit(actor, 90)) return;
        const raw = (msg.payload && typeof msg.payload === 'object' ? msg.payload : {}) as Record<string, unknown>;
        const sanitized = {
          mx: clampNum(raw.mx, -1, 1, 0),
          mz: clampNum(raw.mz, -1, 1, 0),
          sprint: Boolean(raw.sprint),
          pass: Boolean(raw.pass),
          shoot: Boolean(raw.shoot),
          through: Boolean(raw.through),
          cross: Boolean(raw.cross),
          finesse: Boolean(raw.finesse),
          chip: Boolean(raw.chip),
          driven: Boolean(raw.driven),
          stunning: Boolean(raw.stunning),
          skill: Boolean(raw.skill),
          slide: Boolean(raw.slide),
          switchP: Boolean(raw.switchP),
          shotElev: clampNum(raw.shotElev, -1, 1, 0),
          shotCurve: clampNum(raw.shotCurve, -1, 1, 0),
        };
        sendJson(room.host.ws, { type: 'match:input', payload: sanitized });
        return;
      }

      if (msgType === 'match:state') {
        // Host streams authoritative simulation snapshot to Guest
        if (meta.role !== 'HOST' || !room.guest) return;
        if (!checkRateLimit(actor, 45)) return;
        sendJson(room.guest.ws, { type: 'match:state', payload: msg.payload });
        return;
      }

      if (msgType === 'match:emote') {
        if (!checkRateLimit(actor, 5)) return;
        const emote = String(msg.emote ?? '').trim();
        if (!ALLOWED_EMOTES.has(emote)) return;
        const payload = {
          type: 'match:emote',
          fromRole: meta.role,
          fromName: actor.name,
          emote,
          id: crypto.randomUUID(),
        };
        sendJson(room.host?.ws, payload);
        sendJson(room.guest?.ws, payload);
        return;
      }

      if (msgType === 'match:rematch') {
        if (!checkRateLimit(actor, 5)) return;
        if (meta.role === 'HOST') {
          room.status = 'PLAYING';
          broadcastRoom(room, 'room:match_start');
        } else {
          sendJson(room.host?.ws, { type: 'match:rematch_request', fromName: actor.name });
        }
        return;
      }
    });

    ws.on('close', () => {
      allSockets.delete(ws);
      removePlayerFromRoom(ws, false);
      removePadSocket(ws);
    });

    ws.on('error', () => {
      allSockets.delete(ws);
      removePlayerFromRoom(ws, false);
      removePadSocket(ws);
    });
  });

  // Periodic stale room cleanup (respects 120s reconnect grace period)
  const cleanupTimer = setInterval(() => {
    const now = Date.now();
    for (const [code, room] of rooms.entries()) {
      const hostExpired =
        !room.host ||
        ((!room.host.ws || room.host.ws.readyState !== WebSocket.OPEN) &&
          room.host.disconnectedAt !== null &&
          now - room.host.disconnectedAt > ROOM_DISCONNECT_GRACE_MS);
      const guestExpired =
        !room.guest ||
        ((!room.guest.ws || room.guest.ws.readyState !== WebSocket.OPEN) &&
          room.guest.disconnectedAt !== null &&
          now - room.guest.disconnectedAt > ROOM_DISCONNECT_GRACE_MS);
      if ((hostExpired && guestExpired) || now - room.updatedAt > 1000 * 60 * 60) {
        rooms.delete(code);
      }
    }
    for (const [code, padRoom] of padRooms.entries()) {
      if (padRoom.hostWs.readyState !== WebSocket.OPEN || now - padRoom.updatedAt > 1000 * 60 * 60) {
        padRooms.delete(code);
      }
    }
  }, 30_000);
  cleanupTimer.unref();

  if (useStaticProd) {
    app.use(express.static(distDir));
    app.use((req, res, next) => {
      if (req.path.startsWith('/api') || req.path.startsWith('/ws')) return next();
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const port = Number(process.env.PORT) || 3000;
  server.listen(port, '0.0.0.0', () => {
    console.log(`[Pro Pitch Server] listening on http://0.0.0.0:${port} (ws: /ws, prod: ${useStaticProd})`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
