import { api } from './api';
import { EndPoints } from '@/config/endpoints';

export interface InitiatePaymentResponse {
  payment_url: string;
  preference_id?: string;
  external_reference?: string;
  provider?: string;
  env?: string;
}

export const PaymentsService = {
  initiate: (jobId: number) =>
    api.post<InitiatePaymentResponse>(EndPoints.payments.initiate(jobId)),
};
