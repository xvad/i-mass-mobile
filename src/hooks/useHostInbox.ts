import { useCallback, useEffect, useState } from 'react';
import { useWebSocket } from './useWebSocket';
import { WsEndPoints } from '@/config/endpoints';
import { PrintJobsService } from '@/services/shared/print-jobs.service';
import { PrintJob } from '@/models';
import { useAuth } from '@/contexts/AuthContext';

interface InboxEvent {
  event?: string;
  job_id?: number;
  client_name?: string;
  total_price?: number;
}

export const useHostInbox = () => {
  const { token, role } = useAuth();
  const [jobs, setJobs] = useState<PrintJob[]>([]);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    const res = await PrintJobsService.inbox();
    if (res.ok) setJobs(res.data ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useWebSocket({
    path: WsEndPoints.hostInbox,
    token,
    enabled: role === 'host' && !!token,
    onMessage: (data: InboxEvent) => {
      if (data?.event === 'new_job') {
        refresh();
      }
    },
  });

  return { jobs, loading, refresh };
};
