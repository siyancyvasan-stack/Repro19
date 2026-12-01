import { useEffect, useState, useCallback, useRef } from 'react';
import { io } from 'socket.io-client';
import { apiRequest, ensureAccessToken, getAccessToken } from '../services/apiClient';
import { useToast } from '../context/ToastContext';

export interface ActiveEmergencyAlert {
  id: string;
  type: string;
  agentName: string;
  agentPhone?: string;
  description: string;
  latitude?: number;
  longitude?: number;
  timestamp: string;
}

type SafetyAlert = {
  id: string;
  type: string;
  description?: string;
  latitude?: number;
  longitude?: number;
  agent?: { name?: string; phone?: string };
  createdAt?: string;
};

type IdleAlert = {
  id: string;
  agentName: string;
  latitude: number;
  longitude: number;
  stoppedDurationMinutes: number;
};

class EmergencyAlarmPlayer {
  private audioCtx: AudioContext | null = null;
  private intervalId: any = null;
  private timeoutId: any = null;
  private isPlaying = false;

  public arm() {
    try {
      if (!this.audioCtx) {
        const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
        if (AudioContextClass) this.audioCtx = new AudioContextClass();
      }
      if (this.audioCtx && this.audioCtx.state === 'suspended') {
        void this.audioCtx.resume();
      }
    } catch {
      // AudioContext policy
    }
  }

  public startAlarm(durationMs = 45_000) {
    this.arm();
    this.stopAlarm();
    this.isPlaying = true;

    const pulseSiren = () => {
      if (!this.isPlaying) return;
      try {
        if (!this.audioCtx) {
          const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
          if (AudioContextClass) this.audioCtx = new AudioContextClass();
        }
        if (this.audioCtx && this.audioCtx.state === 'suspended') {
          void this.audioCtx.resume();
        }
        if (!this.audioCtx) return;

        const now = this.audioCtx.currentTime;

        // Tone 1: High piercing alarm tone (960Hz -> 1080Hz)
        const osc1 = this.audioCtx.createOscillator();
        const gain1 = this.audioCtx.createGain();
        osc1.type = 'sawtooth';
        osc1.frequency.setValueAtTime(960, now);
        osc1.frequency.exponentialRampToValueAtTime(1080, now + 0.22);
        gain1.gain.setValueAtTime(0.001, now);
        gain1.gain.exponentialRampToValueAtTime(0.4, now + 0.03);
        gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
        osc1.connect(gain1).connect(this.audioCtx.destination);
        osc1.start(now);
        osc1.stop(now + 0.25);

        // Tone 2: Lower alert siren tone (720Hz -> 820Hz)
        const osc2 = this.audioCtx.createOscillator();
        const gain2 = this.audioCtx.createGain();
        osc2.type = 'sawtooth';
        osc2.frequency.setValueAtTime(720, now + 0.28);
        osc2.frequency.exponentialRampToValueAtTime(820, now + 0.52);
        gain2.gain.setValueAtTime(0.001, now + 0.28);
        gain2.gain.exponentialRampToValueAtTime(0.4, now + 0.31);
        gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.54);
        osc2.connect(gain2).connect(this.audioCtx.destination);
        osc2.start(now + 0.28);
        osc2.stop(now + 0.55);
      } catch (err) {
        console.warn('[EmergencyAlarm] Audio error:', err);
      }
    };

    pulseSiren();
    this.intervalId = setInterval(pulseSiren, 650);

    // Auto-silence after durationMs (default 45s)
    this.timeoutId = setTimeout(() => {
      this.stopAlarm();
    }, durationMs);
  }

  public stopAlarm() {
    this.isPlaying = false;
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    if (this.timeoutId) {
      clearTimeout(this.timeoutId);
      this.timeoutId = null;
    }
  }

  public getIsPlaying(): boolean {
    return this.isPlaying;
  }
}

export const emergencyAlarm = new EmergencyAlarmPlayer();

export const useCriticalSafetyAlerts = (onNotification?: () => void) => {
  const { showToast } = useToast();
  const [activeEmergency, setActiveEmergency] = useState<ActiveEmergencyAlert | null>(null);
  const [isAlarmRinging, setIsAlarmRinging] = useState(false);
  const acknowledgedIds = useRef<Set<string>>(new Set());

  // Arm audio on first interaction
  useEffect(() => {
    const arm = () => {
      emergencyAlarm.arm();
      if ('Notification' in window && Notification.permission === 'default') {
        void Notification.requestPermission();
      }
    };
    window.addEventListener('pointerdown', arm, { once: true });
    window.addEventListener('keydown', arm, { once: true });
    return () => {
      window.removeEventListener('pointerdown', arm);
      window.removeEventListener('keydown', arm);
    };
  }, []);

  const triggerAlert = useCallback((alert: ActiveEmergencyAlert) => {
    if (acknowledgedIds.current.has(alert.id)) return;
    acknowledgedIds.current.add(alert.id);

    setActiveEmergency(alert);
    setIsAlarmRinging(true);
    emergencyAlarm.startAlarm();

    const locText = alert.latitude != null && alert.longitude != null
      ? `${alert.latitude.toFixed(5)}, ${alert.longitude.toFixed(5)}`
      : 'Location unavailable';

    showToast(
      `🚨 ${alert.type}: ${alert.agentName}`,
      `${alert.description || 'Emergency SOS received'} · ${locText}`,
      'error'
    );

    if ('Notification' in window && Notification.permission === 'granted') {
      try {
        const notification = new Notification(`EMERGENCY ${alert.type}: ${alert.agentName}`, {
          body: `${alert.description || 'Emergency SOS received'}\nLocation: ${locText}`,
          tag: `sos-${alert.id}`,
          requireInteraction: true,
        });
        notification.onclick = () => {
          window.focus();
          window.location.assign('/safety');
        };
      } catch {
        // Notification API failure
      }
    }

    onNotification?.();
    window.dispatchEvent(new Event('reproutes:notifications-changed'));
  }, [onNotification, showToast]);

  const silenceAlarm = useCallback(() => {
    emergencyAlarm.stopAlarm();
    setIsAlarmRinging(false);
  }, []);

  const dismissEmergency = useCallback(() => {
    silenceAlarm();
    setActiveEmergency(null);
  }, [silenceAlarm]);

  // 1. WebSocket listener for live instant pushes
  useEffect(() => {
    let disposed = false;
    let socket: ReturnType<typeof io> | undefined;

    void ensureAccessToken().then(() => {
      if (disposed) return;
      const configured = import.meta.env.VITE_TRACKING_SOCKET_URL?.trim();
      socket = io(configured === 'same-origin' ? undefined : configured, {
        transports: ['websocket'],
        withCredentials: true,
        auth: (callback) => callback({ token: getAccessToken() ?? undefined }),
      });

      socket.on('safety:alert', (alert: SafetyAlert) => {
        const critical = alert.type === 'SOS' || alert.type === 'INCIDENT';
        if (!critical) return;

        triggerAlert({
          id: alert.id,
          type: alert.type,
          agentName: alert.agent?.name ?? 'Sales Agent',
          agentPhone: alert.agent?.phone,
          description: alert.description || 'Emergency SOS pressed from mobile app.',
          latitude: alert.latitude,
          longitude: alert.longitude,
          timestamp: alert.createdAt || new Date().toISOString(),
        });
      });

      socket.on('tracking:idle-alert', (alert: IdleAlert) => {
        const location = `${alert.latitude.toFixed(5)}, ${alert.longitude.toFixed(5)}`;
        const message = `${alert.agentName} has stayed at the same place for ${alert.stoppedDurationMinutes} minutes · ${location}`;
        showToast(`⚠️ Same-place alert: ${alert.agentName}`, message, 'error');
        onNotification?.();
        window.dispatchEvent(new Event('reproutes:notifications-changed'));
      });

      socket.on('notification:created', () => {
        onNotification?.();
        window.dispatchEvent(new Event('reproutes:notifications-changed'));
      });
    }).catch(() => undefined);

    return () => {
      disposed = true;
      socket?.disconnect();
    };
  }, [triggerAlert, onNotification, showToast]);

  // 2. High-reliability polling fallback (every 8 seconds) so no SOS is EVER missed
  useEffect(() => {
    let active = true;

    const checkOpenSos = async () => {
      try {
        const token = getAccessToken();
        if (!token) return;

        const res = await apiRequest<{ items?: SafetyAlert[] }>(
          '/api/v1/safety/events?filter=SOS&limit=5'
        );

        if (!active || !res?.items || res.items.length === 0) return;

        // Check for any SOS event that happened in the last 15 minutes and hasn't been acknowledged
        const now = Date.now();
        for (const item of res.items) {
          if (acknowledgedIds.current.has(item.id)) continue;

          const createdTime = item.createdAt ? new Date(item.createdAt).getTime() : now;
          // Only alert if within last 15 minutes
          if (now - createdTime < 15 * 60 * 1000) {
            triggerAlert({
              id: item.id,
              type: item.type || 'SOS',
              agentName: item.agent?.name || 'Sales Agent',
              agentPhone: item.agent?.phone,
              description: item.description || 'Emergency SOS pressed from mobile app.',
              latitude: item.latitude,
              longitude: item.longitude,
              timestamp: item.createdAt || new Date().toISOString(),
            });
            break;
          }
        }
      } catch {
        // Silently retry on next tick
      }
    };

    // Check immediately and then every 8s
    void checkOpenSos();
    const interval = setInterval(checkOpenSos, 8000);

    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [triggerAlert]);

  return {
    activeEmergency,
    isAlarmRinging,
    silenceAlarm,
    dismissEmergency,
  };
};
