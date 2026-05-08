import { api, ApiResult } from './api';
import { EndPoints } from '@/config/endpoints';
import { ChatMessage } from '@/models';

interface RawMessage {
  id: number;
  body: string;
  sender_id: number;
  sender_name: string;
  is_mine?: boolean;
  created_at: string;
}

const splitName = (full: string) => {
  const trimmed = (full || '').trim();
  if (!trimmed) return { first: '', last: '' };
  const parts = trimmed.split(/\s+/);
  return { first: parts[0], last: parts.slice(1).join(' ') };
};

const adapt = (raw: RawMessage, jobId: number): ChatMessage => {
  const { first, last } = splitName(raw.sender_name);
  return {
    id: raw.id,
    print_job: jobId,
    sender: { id: raw.sender_id, first_name: first, last_name: last },
    body: raw.body,
    is_read: true,
    created_at: raw.created_at,
  };
};

export const ChatService = {
  async history(jobId: number): Promise<ApiResult<ChatMessage[]>> {
    const res = await api.get<RawMessage[]>(EndPoints.chat.history(jobId));
    if (!res.ok) return res;
    return { ...res, data: res.data.map((m) => adapt(m, jobId)) };
  },
};
