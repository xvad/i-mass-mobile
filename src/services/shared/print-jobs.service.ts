import { api } from './api';
import { EndPoints } from '@/config/endpoints';
import { ColorMode, PaperSize, PrintJob } from '@/models';

export interface CreatePrintJobBody {
  printer_id: number;
  copies: number;
  color_mode: ColorMode;
  is_duplex: boolean;
  paper_size: PaperSize;
}

export interface UpdateJobOptionsBody {
  copies?: number;
  color_mode?: ColorMode;
  is_duplex?: boolean;
  paper_size?: PaperSize;
  notes?: string;
  apply_to_all?: boolean;
}

export interface UpdateDocumentBody {
  pages_count?: number;
  copies?: number;
  color_mode?: ColorMode;
  is_duplex?: boolean;
  paper_size?: PaperSize;
}

export interface UpdateDocumentResponse {
  id: number;
  pages_count: number;
  copies: number;
  color_mode: ColorMode;
  paper_size: PaperSize;
  is_duplex: boolean;
  subtotal: number;
  total_price: number;
}

export const PrintJobsService = {
  create: (body: CreatePrintJobBody) => api.post<PrintJob>(EndPoints.printJobs.create, body),
  mine: () => api.get<PrintJob[]>(EndPoints.printJobs.mine),
  myPending: (printerId?: number) =>
    api.get<PrintJob | null>(
      printerId
        ? `${EndPoints.printJobs.myPending}?printer_id=${printerId}`
        : EndPoints.printJobs.myPending,
    ),
  inbox: () => api.get<PrintJob[]>(EndPoints.printJobs.inbox),
  detail: (id: number) => api.get<PrintJob>(EndPoints.printJobs.detail(id)),
  uploadDocument: (id: number, formData: FormData) =>
    api.post<{ total_price: number; documents_count: number }>(
      EndPoints.printJobs.uploadDoc(id),
      formData,
      {
        headers: { 'Content-Type': 'multipart/form-data' },
      },
    ),
  deleteDocument: (id: number, docId: number) =>
    api.delete<{ total_price: number; documents_count: number }>(
      EndPoints.printJobs.deleteDoc(id, docId),
    ),
  updateDocument: (id: number, docId: number, body: UpdateDocumentBody) =>
    api.post<UpdateDocumentResponse>(
      EndPoints.printJobs.updateDoc(id, docId),
      body,
    ),
  updateOptions: (id: number, body: UpdateJobOptionsBody) =>
    api.post<PrintJob>(EndPoints.printJobs.updateOptions(id), body),
  accept: (id: number) => api.post<PrintJob>(EndPoints.printJobs.accept(id)),
  reject: (id: number, reason?: string) =>
    api.post<PrintJob>(EndPoints.printJobs.reject(id), { reason }),
  startPrinting: (id: number) => api.post<PrintJob>(EndPoints.printJobs.startPrinting(id)),
  ready: (id: number) => api.post<PrintJob>(EndPoints.printJobs.ready(id)),
  deliver: (id: number, qr_code: string) =>
    api.post<PrintJob>(EndPoints.printJobs.deliver(id), { qr_code }),
};
