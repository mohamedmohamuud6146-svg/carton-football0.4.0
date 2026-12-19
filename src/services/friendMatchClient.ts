import type { MatchMode, OnlineEmoteEvent, OnlineRoomInfo, RemoteGuestInput, WeatherMode } from '../types/game';

export interface PublicRoomSummary {
  code: string;
  hostName: string;
  hostTeamId: string;
  mode: MatchMode;
  weather: WeatherMode;
  stadiumId: string;
  createdAt: number;
}

type ListenerMap = {
  connected: (connected: boolean) => void;
  roomJoined: (role: 'HOST' | 'GUEST', playerId: string, room: OnlineRoomInfo) => void;
  roomUpdate: (room: OnlineRoomInfo) => void;
  roomMatchStart: (room: OnlineRoomInfo) => void;
  roomError: (code: string, message: string) => void;
  peerLeft: (role: 'HOST' | 'GUEST') => void;
  guestInput: (payload: RemoteGuestInput) => void;
  hostState: (payload: Record<string, unknown>) => void;
  emote: (ev: OnlineEmoteEvent) => void;
  rematchRequest: (fromName: string) => void;
  ping: (ms: number) => void;
};

class FriendMatchClient {
  private ws: WebSocket | null = null;
  private listeners: { [K in keyof ListenerMap]: Set<ListenerMap[K]> } = {
    connected: new Set(),
    roomJoined: new Set(),
    roomUpdate: new Set(),
    roomMatchStart: new Set(),
    roomError: new Set(),
    peerLeft: new Set(),
    guestInput: new Set(),
    hostState: new Set(),
    emote: new Set(),
    rematchRequest: new Set(),
    ping: new Set(),
  };
  private pendingQueue: Array<Record<string, unknown>> = [];
  private pingTimer: number | null = null;
  private reconnectTimer: number | null = null;
  private reconnectAttempts = 0;
  private shouldReconnect = false;
  private isConnected = false;
  private currentRole: 'HOST' | 'GUEST' | null = null;
  private currentRoom: OnlineRoomInfo | null = null;
  private lastPingMs = 0;
  private sessionId = (() => {
    if (typeof window === 'undefined') return 'srv_session';
    try {
      const k = 'propitch_fm_session';
      let v = sessionStorage.getItem(k);
      if (!v) {
        v = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
        sessionStorage.setItem(k, v);
      }
      return v;
    } catch {
      return `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    }
  })();

  public normalizeRoomCode(raw: string): string {
    let str = String(raw ?? '')
      .replace(/[\u0660-\u0669]/g, (c) => String(c.charCodeAt(0) - 0x0660))
      .replace(/[\u06F0-\u06F9]/g, (c) => String(c.charCodeAt(0) - 0x06f0))
      .trim();
    const m = str.match(/[?&]room=([A-Za-z0-9]{4,10})/i);
    if (m) str = m[1];
    return str.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10);
  }

  public getRole(): 'HOST' | 'GUEST' | null {
    return this.currentRole;
  }

  public getRoom(): OnlineRoomInfo | null {
    return this.currentRoom;
  }

  public getPingMs(): number {
    return this.lastPingMs;
  }

  public isOpen(): boolean {
    return this.isConnected && Boolean(this.ws && this.ws.readyState === WebSocket.OPEN);
  }

  public on<K extends keyof ListenerMap>(event: K, cb: ListenerMap[K]): () => void {
    this.listeners[event].add(cb);
    return () => {
      this.listeners[event].delete(cb);
    };
  }

  private emit<K extends keyof ListenerMap>(event: K, ...args: Parameters<ListenerMap[K]>): void {
    for (const cb of this.listeners[event]) {
      try {
        (cb as (...a: Parameters<ListenerMap[K]>) => void)(...args);
      } catch {
        // Ignore listener errors so other listeners continue firing
      }
    }
  }

  public connect(): void {
    this.shouldReconnect = true;
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }
    if (typeof window === 'undefined') return;
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${proto}//${window.location.host}/ws`;
    let socket: WebSocket;
    try {
      socket = new WebSocket(url);
    } catch {
      this.scheduleReconnect();
      return;
    }
    this.ws = socket;

    socket.onopen = () => {
      this.isConnected = true;
      this.reconnectAttempts = 0;
      this.emit('connected', true);
      if (this.currentRoom?.code) {
        this.rawSend({ type: 'room:rejoin', code: this.currentRoom.code, sessionId: this.sessionId });
      }
      while (this.pendingQueue.length > 0) {
        const next = this.pendingQueue.shift();
        if (next) this.rawSend(next);
      }
      this.startPingLoop();
    };

    socket.onmessage = (ev) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(ev.data));
      } catch {
        return;
      }
      const type = String(msg.type ?? '');
      if (type === 'match:pong') {
        const sent = Number(msg.t);
        if (Number.isFinite(sent) && sent > 0) {
          this.lastPingMs = Math.max(1, Math.round(performance.now() - sent));
          this.emit('ping', this.lastPingMs);
        }
        return;
      }
      if (type === 'room:joined') {
        const role = msg.role === 'HOST' ? 'HOST' : 'GUEST';
        const room = msg.room as OnlineRoomInfo;
        this.currentRole = role;
        this.currentRoom = room;
        this.emit('roomJoined', role, String(msg.playerId ?? ''), room);
        return;
      }
      if (type === 'room:update') {
        const room = msg.room as OnlineRoomInfo;
        this.currentRoom = room;
        this.emit('roomUpdate', room);
        return;
      }
      if (type === 'room:match_start') {
        const room = msg.room as OnlineRoomInfo;
        this.currentRoom = room;
        this.emit('roomMatchStart', room);
        return;
      }
      if (type === 'room:error') {
        this.emit('roomError', String(msg.code ?? 'ERROR'), String(msg.message ?? 'Error'));
        return;
      }
      if (type === 'room:peer_left') {
        this.emit('peerLeft', msg.role === 'HOST' ? 'HOST' : 'GUEST');
        return;
      }
      if (type === 'match:input' && msg.payload) {
        this.emit('guestInput', msg.payload as RemoteGuestInput);
        return;
      }
      if (type === 'match:state' && msg.payload) {
        this.emit('hostState', msg.payload as Record<string, unknown>);
        return;
      }
      if (type === 'match:emote') {
        this.emit('emote', {
          id: String(msg.id ?? Math.random()),
          fromRole: msg.fromRole === 'HOST' ? 'HOST' : 'GUEST',
          fromName: String(msg.fromName ?? ''),
          emote: String(msg.emote ?? ''),
        });
        return;
      }
      if (type === 'match:rematch_request') {
        this.emit('rematchRequest', String(msg.fromName ?? ''));
      }
    };

    socket.onclose = () => {
      this.isConnected = false;
      this.stopPingLoop();
      this.emit('connected', false);
      if (this.shouldReconnect) {
        this.scheduleReconnect();
      }
    };

    socket.onerror = () => {
      // onclose will trigger reconnection
    };
  }

  private scheduleReconnect(): void {
    if (this.reconnectTimer !== null) return;
    const delay = Math.min(5000, 600 * Math.pow(1.6, this.reconnectAttempts));
    this.reconnectAttempts++;
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      if (this.shouldReconnect) this.connect();
    }, delay);
  }

  private startPingLoop(): void {
    this.stopPingLoop();
    this.rawSend({ type: 'match:ping', t: performance.now() });
    this.pingTimer = window.setInterval(() => {
      this.rawSend({ type: 'match:ping', t: performance.now() });
    }, 3000);
  }

  private stopPingLoop(): void {
    if (this.pingTimer !== null) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }

  private rawSend(payload: Record<string, unknown>): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      try {
        this.ws.send(JSON.stringify(payload));
      } catch {
        // Ignore send errors
      }
    }
  }

  private send(payload: Record<string, unknown>): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.rawSend(payload);
    } else {
      if (this.pendingQueue.length < 24) {
        this.pendingQueue.push(payload);
      }
      this.connect();
    }
  }

  public createRoom(params: {
    code?: string;
    playerName: string;
    teamId: string;
    mode: MatchMode;
    weather: WeatherMode;
    stadiumId: string;
    matchMinutes: number;
    isPublic?: boolean;
  }): void {
    this.send({ type: 'room:create', sessionId: this.sessionId, ...params });
  }

  public joinRoom(params: { code: string; playerName: string; teamId: string }): void {
    this.send({
      type: 'room:join',
      sessionId: this.sessionId,
      ...params,
      code: this.normalizeRoomCode(params.code),
    });
  }

  public async verifyRoom(code: string): Promise<{ ok: boolean; status?: string; code?: string }> {
    const clean = this.normalizeRoomCode(code);
    if (clean.length < 4) return { ok: false, code: 'INVALID_CODE' };
    try {
      const res = await fetch(`/api/rooms/${encodeURIComponent(clean)}`, { cache: 'no-store' });
      if (!res.ok) return { ok: false, code: 'NOT_FOUND' };
      const data = (await res.json()) as { ok?: boolean; room?: OnlineRoomInfo };
      return { ok: Boolean(data.ok), status: data.room?.status };
    } catch {
      return { ok: false, code: 'NETWORK' };
    }
  }

  public updateRoom(params: {
    teamId?: string;
    playerName?: string;
    mode?: MatchMode;
    weather?: WeatherMode;
    stadiumId?: string;
    matchMinutes?: number;
    isPublic?: boolean;
  }): void {
    this.send({ type: 'room:team_update', ...params });
  }

  public setReady(ready: boolean): void {
    this.send({ type: 'room:ready', ready });
  }

  public startMatch(): void {
    this.send({ type: 'room:start' });
  }

  public leaveRoom(): void {
    this.currentRole = null;
    this.currentRoom = null;
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.rawSend({ type: 'room:leave' });
    }
  }

  public sendGuestInput(payload: RemoteGuestInput): void {
    if (!this.isOpen()) return;
    this.rawSend({ type: 'match:input', payload });
  }

  public sendHostState(payload: Record<string, unknown>): void {
    if (!this.isOpen()) return;
    this.rawSend({ type: 'match:state', payload });
  }

  public sendEmote(emote: string): void {
    this.send({ type: 'match:emote', emote });
  }

  public requestRematch(): void {
    this.send({ type: 'match:rematch' });
  }

  public async fetchOpenRooms(): Promise<PublicRoomSummary[]> {
    try {
      const res = await fetch('/api/rooms', { cache: 'no-store' });
      if (!res.ok) return [];
      const data = (await res.json()) as { rooms?: PublicRoomSummary[] };
      return Array.isArray(data.rooms) ? data.rooms : [];
    } catch {
      return [];
    }
  }
}

export const friendMatchClient = new FriendMatchClient();
