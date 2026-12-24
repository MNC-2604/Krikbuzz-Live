import { Client, IMessage, StompSubscription } from '@stomp/stompjs';
import { apiClient, resolveWsUrl } from '@/services/apiClient';

export interface StompConnectionCallbacks {
  onConnect?: () => void;
  onDisconnect?: () => void;
  onError?: (reason: string) => void;
}

export class KrikbuzzStompService {
  private client: Client | null = null;

  connect(callbacks: StompConnectionCallbacks = {}): Client {
    if (this.client?.active) {
      return this.client;
    }

    const token = apiClient.getToken();
    const client = new Client({
      brokerURL: resolveWsUrl(apiClient.getBaseUrl()),
      reconnectDelay: 4000,
      heartbeatIncoming: 10000,
      heartbeatOutgoing: 10000,
      connectHeaders: token ? { Authorization: `Bearer ${token}` } : {},
      onConnect: () => {
        callbacks.onConnect?.();
      },
      onDisconnect: () => {
        callbacks.onDisconnect?.();
      },
      onStompError: (frame) => {
        callbacks.onError?.(frame.headers['message'] || 'STOMP broker error');
      },
      onWebSocketError: () => {
        callbacks.onError?.('WebSocket connection unavailable');
      },
    });

    client.activate();
    this.client = client;
    return client;
  }

  subscribeJson<T>(destination: string, handler: (payload: T) => void): StompSubscription | null {
    if (!this.client || !this.client.connected) return null;
    return this.client.subscribe(destination, (msg: IMessage) => {
      try {
        handler(JSON.parse(msg.body) as T);
      } catch {
        // ignore malformed frame
      }
    });
  }

  publishJson(destination: string, body: unknown): void {
    if (!this.client || !this.client.connected) return;
    this.client.publish({
      destination,
      body: JSON.stringify(body),
    });
  }

  disconnect(): void {
    if (this.client) {
      this.client.deactivate();
      this.client = null;
    }
  }
}

export const stompService = new KrikbuzzStompService();
