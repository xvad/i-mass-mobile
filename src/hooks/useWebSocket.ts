import { useCallback, useEffect, useRef, useState } from 'react';
import { WS_BASE_URL } from '@/config';

export type WSStatus = 'idle' | 'connecting' | 'open' | 'closed' | 'error';

interface Options {
  path: string;
  token: string | null;
  enabled?: boolean;
  onMessage?: (data: any) => void;
  reconnectMs?: number;
  maxReconnects?: number;
}

interface Result {
  status: WSStatus;
  send: (payload: any) => boolean;
  reconnect: () => void;
  close: () => void;
}

const buildUrl = (path: string, token: string | null): string => {
  const cleanedBase = WS_BASE_URL.replace(/\/+$/, '');
  const cleanedPath = path.startsWith('/') ? path : `/${path}`;
  const sep = cleanedPath.includes('?') ? '&' : '?';
  return token
    ? `${cleanedBase}${cleanedPath}${sep}token=${encodeURIComponent(token)}`
    : `${cleanedBase}${cleanedPath}`;
};

export const useWebSocket = ({
  path,
  token,
  enabled = true,
  onMessage,
  reconnectMs = 3000,
  maxReconnects = 5,
}: Options): Result => {
  const wsRef = useRef<WebSocket | null>(null);
  const attemptsRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onMessageRef = useRef(onMessage);
  const manualCloseRef = useRef(false);
  const [status, setStatus] = useState<WSStatus>('idle');

  useEffect(() => {
    onMessageRef.current = onMessage;
  }, [onMessage]);

  const cleanup = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (wsRef.current) {
      try {
        wsRef.current.onopen = null;
        wsRef.current.onclose = null;
        wsRef.current.onerror = null;
        wsRef.current.onmessage = null;
        wsRef.current.close();
      } catch {
        // ignore
      }
      wsRef.current = null;
    }
  }, []);

  const connect = useCallback(() => {
    if (!enabled || !token) return;
    cleanup();
    manualCloseRef.current = false;
    setStatus('connecting');
    const url = buildUrl(path, token);
    const ws = new WebSocket(url);
    wsRef.current = ws;

    ws.onopen = () => {
      attemptsRef.current = 0;
      setStatus('open');
    };
    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        onMessageRef.current?.(data);
      } catch {
        onMessageRef.current?.(event.data);
      }
    };
    ws.onerror = () => setStatus('error');
    ws.onclose = () => {
      setStatus('closed');
      if (manualCloseRef.current) return;
      if (attemptsRef.current >= maxReconnects) return;
      attemptsRef.current += 1;
      const delay = reconnectMs * attemptsRef.current;
      timerRef.current = setTimeout(connect, delay);
    };
  }, [cleanup, enabled, maxReconnects, path, reconnectMs, token]);

  useEffect(() => {
    connect();
    return () => {
      manualCloseRef.current = true;
      cleanup();
    };
  }, [connect, cleanup]);

  const send = useCallback((payload: any): boolean => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) return false;
    const data = typeof payload === 'string' ? payload : JSON.stringify(payload);
    ws.send(data);
    return true;
  }, []);

  const reconnect = useCallback(() => {
    attemptsRef.current = 0;
    connect();
  }, [connect]);

  const close = useCallback(() => {
    manualCloseRef.current = true;
    cleanup();
    setStatus('closed');
  }, [cleanup]);

  return { status, send, reconnect, close };
};
