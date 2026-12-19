import { useEffect, useState } from 'react';
import type { LiveBroadcastMessage, LiveConfig } from '../types/game';

const DEFAULT_LIVE_CONFIG: LiveConfig = {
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
  events: [],
  customPacks: [],
  gifts: [],
  updatedAt: 0,
};

type ConfigListener = (cfg: LiveConfig) => void;
type BroadcastListener = (msg: LiveBroadcastMessage) => void;

class LiveConfigClient {
  private config: LiveConfig = DEFAULT_LIVE_CONFIG;
  private configListeners = new Set<ConfigListener>();
  private broadcastListeners = new Set<BroadcastListener>();
  private ws: WebSocket | null = null;
  private reconnectTimer: number | null = null;
  private started = false;

  public start(): void {
    if (this.started) return;
    this.started = true;
    void this.fetchConfig();
    this.connectWs();
  }

  public getConfig(): LiveConfig {
    return this.config;
  }

  public async fetchConfig(): Promise<LiveConfig> {
    try {
      const res = await fetch('/api/live-config', { cache: 'no-store' });
      if (!res.ok) return this.config;
      const data = (await res.json()) as { ok?: boolean; config?: LiveConfig };
      if (data.ok && data.config) {
        this.applyConfig(data.config);
      }
    } catch {
      // Offline or server restarting — keep cached config
    }
    return this.config;
  }

  private applyConfig(next: LiveConfig): void {
    this.config = next;
    for (const cb of this.configListeners) {
      cb(next);
    }
  }

  private connectWs(): void {
    if (typeof window === 'undefined') return;
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${proto}//${window.location.host}/ws`;
    try {
      const ws = new WebSocket(url);
      this.ws = ws;
      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(String(ev.data)) as Record<string, unknown>;
          if (msg.type === 'live:config' && msg.config && typeof msg.config === 'object') {
            this.applyConfig(msg.config as LiveConfig);
          } else if (msg.type === 'live:broadcast') {
            const b: LiveBroadcastMessage = {
              id: String(msg.id ?? Date.now()),
              messageAr: String(msg.messageAr ?? ''),
              messageEn: String(msg.messageEn ?? ''),
              accent: String(msg.accent ?? '#38bdf8'),
              ts: Number(msg.ts ?? Date.now()),
            };
            for (const cb of this.broadcastListeners) cb(b);
          }
        } catch {
          // Ignore malformed WS frames
        }
      };
      ws.onclose = () => {
        this.ws = null;
        if (this.reconnectTimer !== null) window.clearTimeout(this.reconnectTimer);
        this.reconnectTimer = window.setTimeout(() => this.connectWs(), 6000);
      };
      ws.onerror = () => {
        ws.close();
      };
    } catch {
      // Ignore WS init failures
    }
  }

  public onConfig(cb: ConfigListener): () => void {
    this.configListeners.add(cb);
    cb(this.config);
    return () => {
      this.configListeners.delete(cb);
    };
  }

  public onBroadcast(cb: BroadcastListener): () => void {
    this.broadcastListeners.add(cb);
    return () => {
      this.broadcastListeners.delete(cb);
    };
  }
}

export const liveConfigClient = new LiveConfigClient();

export function useLiveConfig(): {
  config: LiveConfig;
  lastBroadcast: LiveBroadcastMessage | null;
  clearBroadcast: () => void;
  refresh: () => Promise<LiveConfig>;
} {
  const [config, setConfig] = useState<LiveConfig>(() => liveConfigClient.getConfig());
  const [lastBroadcast, setLastBroadcast] = useState<LiveBroadcastMessage | null>(null);

  useEffect(() => {
    liveConfigClient.start();
    const unsubCfg = liveConfigClient.onConfig(setConfig);
    let clearTimer: number | null = null;
    const unsubBc = liveConfigClient.onBroadcast((msg) => {
      setLastBroadcast(msg);
      if (clearTimer !== null) window.clearTimeout(clearTimer);
      clearTimer = window.setTimeout(() => setLastBroadcast(null), 6500);
    });
    return () => {
      unsubCfg();
      unsubBc();
      if (clearTimer !== null) window.clearTimeout(clearTimer);
    };
  }, []);

  return {
    config,
    lastBroadcast,
    clearBroadcast: () => setLastBroadcast(null),
    refresh: () => liveConfigClient.fetchConfig(),
  };
}
