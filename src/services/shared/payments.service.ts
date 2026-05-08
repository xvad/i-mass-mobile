import { api } from './api';
import { EndPoints } from '@/config/endpoints';

export interface InitiatePaymentResponse {
  payment_url: string;
  flow_token: string;
  flow_order: string;
}

export const PaymentsService = {
  initiate: (jobId: number) =>
    api.post<InitiatePaymentResponse>(EndPoints.payments.initiate(jobId)),
};
