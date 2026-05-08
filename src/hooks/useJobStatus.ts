import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { PrintJobsService } from '@/services/shared/print-jobs.service';
import { PrintJob, PrintJobStatus } from '@/models';
import { WsEndPoints } from '@/config/endpoints';
import { useWebSocket, WSStatus } from './useWebSocket';

interface UseJobStatusResult {
  job: PrintJob | null;
  status: WSStatus;
  loading: boolean;
  refresh: () => Promise<void>;
}

export const useJobStatus = (jobId: number | null): UseJobStatusResult => {
  const { token } = useAuth();
  const [job, setJob] = useState<PrintJob | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    if (!jobId) return;
    setLoading(true);
    const res = await PrintJobsService.detail(jobId);
    if (res.ok) setJob(res.data);
    setLoading(false);
  }, [jobId]);

  useEffect(() => {
    if (!jobId) {
      setJob(null);
      return;
    }
    load();
  }, [jobId, load]);

  const handleMessage = useCallback(
    (event: any) => {
      if (!event) return;
      if (event.event === 'status_changed' && jobId && event.job_id === jobId) {
        setJob((prev) => (prev ? { ...prev, status: event.status as PrintJobStatus } : prev));
        // Refresh to pull any side-effect fields (qr_scanned_at, total_price, etc.)
        load();
      }
    },
    [jobId, load]
  );

  const { status } = useWebSocket({
    path: jobId ? WsEndPoints.jobStatus(jobId) : '',
    token,
    enabled: Boolean(jobId && token),
    onMessage: handleMessage,
  });

  return { job, status, loading, refresh: load };
};
