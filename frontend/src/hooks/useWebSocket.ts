import { useEffect, useRef } from 'react';
import { Client, type StompSubscription } from '@stomp/stompjs';
import SockJS from 'sockjs-client';
import { WS_URL } from '@/api/client';
import { useAuthStore } from '@/store/authStore';
import { useRealtimeStore } from '@/store/realtimeStore';
import { toast } from '@/store/toastStore';
import type { NotificationItem, PresenceStatus } from '@/types';
import { useQueryClient } from '@tanstack/react-query';

class StompManager {
  private client: Client | null = null;
  private activeToken: string | null = null;

  connect(token: string, onConnect: (client: Client) => void, onDisconnect: () => void) {
    if (this.client && this.activeToken === token && this.client.active) {
      return;
    }
    this.disconnect();
    this.activeToken = token;

    const client = new Client({
      webSocketFactory: () => new SockJS(WS_URL),
      connectHeaders: {
        Authorization: `Bearer ${token}`,
      },
      reconnectDelay: 3000,
      heartbeatIncoming: 10000,
      heartbeatOutgoing: 10000,
      onConnect: () => onConnect(client),
      onWebSocketClose: () => onDisconnect(),
      onStompError: () => onDisconnect(),
    });

    client.activate();
    this.client = client;
  }

  getClient(): Client | null {
    return this.client;
  }

  disconnect() {
    if (this.client) {
      this.client.deactivate();
      this.client = null;
      this.activeToken = null;
    }
  }
}

export const stompManager = new StompManager();

export function useRealtimeConnection() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const user = useAuthStore((s) => s.user);
  const activeWorkspaceId = useAuthStore((s) => s.activeWorkspaceId);
  const setConnected = useRealtimeStore((s) => s.setConnected);
  const setPresence = useRealtimeStore((s) => s.setPresence);
  const queryClient = useQueryClient();

  const subsRef = useRef<StompSubscription[]>([]);

  useEffect(() => {
    if (!accessToken || !user) {
      stompManager.disconnect();
      setConnected(false);
      return;
    }

    const subscribeGlobal = (client: Client) => {
      subsRef.current.forEach((s) => s.unsubscribe());
      subsRef.current = [];

      // Personal real-time notifications
      subsRef.current.push(
        client.subscribe(`/topic/user.${user.id}.notifications`, (msg) => {
          const notif = JSON.parse(msg.body) as NotificationItem;
          queryClient.invalidateQueries({ queryKey: ['notifications'] });
          queryClient.invalidateQueries({ queryKey: ['notifications-unread'] });
          toast.info(notif.title, notif.message);
        })
      );

      // Workspace presence & task events
      if (activeWorkspaceId) {
        subsRef.current.push(
          client.subscribe(`/topic/workspace.${activeWorkspaceId}.presence`, (msg) => {
            const event = JSON.parse(msg.body) as { userId: string; status: PresenceStatus };
            setPresence(event.userId, event.status);
          })
        );
        subsRef.current.push(
          client.subscribe(`/topic/workspace.${activeWorkspaceId}.tasks`, () => {
            queryClient.invalidateQueries({ queryKey: ['tasks'] });
            queryClient.invalidateQueries({ queryKey: ['dashboard', activeWorkspaceId] });
            queryClient.invalidateQueries({ queryKey: ['projects', activeWorkspaceId] });
          })
        );
      }
    };

    stompManager.connect(
      accessToken,
      (client) => {
        setConnected(true);
        subscribeGlobal(client);
      },
      () => {
        setConnected(false);
      }
    );

    const existing = stompManager.getClient();
    if (existing && existing.connected) {
      subscribeGlobal(existing);
    }

    return () => {
      subsRef.current.forEach((s) => s.unsubscribe());
      subsRef.current = [];
    };
  }, [accessToken, user, activeWorkspaceId, setConnected, setPresence, queryClient]);
}

export function useStompSubscription(destination: string | null, onMessage: (body: string) => void) {
  const connected = useRealtimeStore((s) => s.connected);
  const callbackRef = useRef(onMessage);
  callbackRef.current = onMessage;

  useEffect(() => {
    const client = stompManager.getClient();
    if (!connected || !client || !client.connected || !destination) {
      return;
    }
    const sub = client.subscribe(destination, (frame) => {
      callbackRef.current(frame.body);
    });
    return () => {
      sub.unsubscribe();
    };
  }, [connected, destination]);
}
