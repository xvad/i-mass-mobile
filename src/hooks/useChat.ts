import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { ChatService } from '@/services/shared/chat.service';
import { ChatMessage } from '@/models';
import { WsEndPoints } from '@/config/endpoints';
import { useWebSocket, WSStatus } from './useWebSocket';

interface UseChatResult {
  messages: ChatMessage[];
  status: WSStatus;
  loading: boolean;
  send: (body: string) => boolean;
}

const splitName = (full: string) => {
  const trimmed = (full || '').trim();
  if (!trimmed) return { first: '', last: '' };
  const parts = trimmed.split(/\s+/);
  return { first: parts[0], last: parts.slice(1).join(' ') };
};

export const useChat = (jobId: number | null): UseChatResult => {
  const { token } = useAuth();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!jobId) {
      setMessages([]);
      return;
    }
    let active = true;
    setLoading(true);
    ChatService.history(jobId)
      .then((res) => {
        if (active && res.ok) setMessages(res.data);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [jobId]);

  const handleMessage = useCallback(
    (event: any) => {
      if (!event || !jobId) return;
      // Backend ChatConsumer broadcasts the raw message dict:
      // { id, body, sender_id, sender_name, created_at }
      if (typeof event.id === 'number' && typeof event.body === 'string' && 'sender_id' in event) {
        const { first, last } = splitName(event.sender_name);
        const msg: ChatMessage = {
          id: event.id,
          print_job: jobId,
          sender: { id: event.sender_id, first_name: first, last_name: last },
          body: event.body,
          is_read: false,
          created_at: event.created_at,
        };
        setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
      }
    },
    [jobId]
  );

  const { status, send: sendRaw } = useWebSocket({
    path: jobId ? WsEndPoints.chat(jobId) : '',
    token,
    enabled: Boolean(jobId && token),
    onMessage: handleMessage,
  });

  const send = useCallback(
    (body: string) => {
      if (!body.trim()) return false;
      return sendRaw({ body: body.trim() });
    },
    [sendRaw]
  );

  return { messages, status, loading, send };
};
