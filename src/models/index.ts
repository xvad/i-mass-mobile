export type Role = 'client' | 'host' | 'super_admin';

export interface User {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  phone?: string | null;
  role: Role;
  available_roles?: Role[];
  expo_push_token?: string | null;
  avatar?: string | null;
}

export interface AuthResponse {
  user: User;
  token: string;
}

export interface PrinterHost {
  id: number;
  full_name: string;
  email?: string;
  phone?: string | null;
  avatar?: string | null;
}

export interface Printer {
  id: number;
  name: string;
  description?: string | null;
  address: string;
  lat: number;
  lng: number;
  distance_km?: number;
  is_available: boolean;
  supports_color: boolean;
  supports_bw: boolean;
  supports_letter: boolean;
  supports_legal: boolean;
  supports_duplex: boolean;
  price_bw_letter: number;
  price_color_letter: number;
  price_bw_legal: number;
  price_color_legal: number;
  price_duplex_extra: number;
  rating_avg: number;
  total_ratings: number;
  host: PrinterHost;
}

export type PrintJobStatus =
  | 'pending'
  | 'paid'
  | 'accepted'
  | 'rejected'
  | 'printing'
  | 'ready'
  | 'delivered'
  | 'cancelled';

export type PaperSize = 'letter' | 'legal';
export type ColorMode = 'color' | 'bw';

export interface PrintJobDocument {
  id: number;
  file: string | null;
  original_filename?: string;
  pages_count: number;
  is_id_scan: boolean;
  order?: number;
  created_at?: string;

  // Opciones de impresión específicas de este documento
  copies?: number;
  color_mode?: ColorMode;
  paper_size?: PaperSize;
  is_duplex?: boolean;
  subtotal?: number;
}

export interface JobUserRef {
  id: number;
  full_name: string;
  first_name?: string;
  last_name?: string;
  email?: string;
  phone?: string | null;
  avatar?: string | null;
}

export interface PrintJobPrinter {
  id: number;
  name: string;
  address: string;
  description?: string | null;
  lat?: number | null;
  lng?: number | null;
}

export type PaymentStatus =
  | 'pending'
  | 'paid'
  | 'rejected'
  | 'refund_pending'
  | 'refunded';

export interface PrintJobPayment {
  id: number;
  status: PaymentStatus;
  amount: number;
  commission_amount: number;
  host_amount: number;
  provider: string;
  paid_at?: string | null;
  refunded_at?: string | null;
  created_at: string;
}

export interface PrintJob {
  id: number;
  status: PrintJobStatus;
  paper_size: PaperSize;
  color_mode: ColorMode;
  is_duplex: boolean;
  copies: number;
  total_pages: number;
  total_price: number;
  qr_code: string;
  qr_scanned_at?: string | null;
  notes?: string | null;
  rejection_reason?: string | null;
  payment_status?: string;
  provider_payment_id?: string | null;
  printer: PrintJobPrinter;
  client: JobUserRef;
  host: JobUserRef;
  documents?: PrintJobDocument[];
  payment?: PrintJobPayment | null;
  has_rating?: boolean;
  created_at: string;
  updated_at: string;
}

export interface ChatMessage {
  id: number;
  print_job: number;
  sender: { id: number; first_name: string; last_name: string };
  body: string;
  is_read: boolean;
  created_at: string;
}

export interface NotificationItem {
  id: number;
  title: string;
  body: string;
  type: string;
  is_read: boolean;
  created_at: string;
  data?: Record<string, unknown>;
}
