import type {
  ApiDailyPaymentSummary,
  ApiPaymentBalanceList,
  ApiPaymentDetail,
  ApiPaymentHistory,
  ApiPaymentList,
  ApiPaymentMethod,
  ApiMonthlyPaymentSummary,
  ApiPaymentStatus,
  ApiPaymentSummary,
} from '../types/gym';
import { apiRequest } from './api';

export interface PaymentListOptions {
  page: number;
  page_size: number;
  search?: string;
  status?: ApiPaymentStatus;
  payment_method?: ApiPaymentMethod;
  date_from?: string;
  date_to?: string;
  sort_order?: 'asc' | 'desc';
}

export interface RecordPaymentInput {
  membership_id: string;
  amount: string;
  payment_method: ApiPaymentMethod;
  payment_type: 'membership_fee' | 'registration_fee' | 'renewal' | 'other';
  transaction_date: string;
  external_reference?: string;
  notes?: string;
}

function queryString(values: Record<string, string | undefined>): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) {
    if (value) query.set(key, value);
  }
  return query.toString();
}

export const paymentService = {
  list(options: PaymentListOptions): Promise<ApiPaymentList> {
    const query = queryString({
      page: String(options.page),
      page_size: String(options.page_size),
      sort_order: options.sort_order ?? 'desc',
      search: options.search?.trim() || undefined,
      status: options.status,
      payment_method: options.payment_method,
      date_from: options.date_from,
      date_to: options.date_to,
    });
    return apiRequest<ApiPaymentList>(`/payments?${query}`);
  },

  summary(): Promise<ApiPaymentSummary> {
    return apiRequest<ApiPaymentSummary>('/payments/summary');
  },

  dailySummary(date?: string): Promise<ApiDailyPaymentSummary> {
    const query = date ? `?transaction_date=${encodeURIComponent(date)}` : '';
    return apiRequest<ApiDailyPaymentSummary>(`/payments/daily-summary${query}`);
  },

  monthlySummary(year: number, month: number): Promise<ApiMonthlyPaymentSummary> {
    return apiRequest<ApiMonthlyPaymentSummary>(`/payments/monthly-summary?year=${year}&month=${month}`);
  },

  dues(page = 1, pageSize = 100): Promise<ApiPaymentBalanceList> {
    return apiRequest<ApiPaymentBalanceList>(`/payments/dues?page=${page}&page_size=${pageSize}`);
  },

  overdue(page = 1, pageSize = 100): Promise<ApiPaymentBalanceList> {
    return apiRequest<ApiPaymentBalanceList>(`/payments/overdue?page=${page}&page_size=${pageSize}`);
  },

  memberHistory(memberId: string): Promise<ApiPaymentHistory> {
    return apiRequest<ApiPaymentHistory>(`/payments/member/${encodeURIComponent(memberId)}`);
  },

  membershipHistory(membershipId: string): Promise<ApiPaymentHistory> {
    return apiRequest<ApiPaymentHistory>(`/payments/membership/${encodeURIComponent(membershipId)}`);
  },

  get(paymentId: string): Promise<ApiPaymentDetail> {
    return apiRequest<ApiPaymentDetail>(`/payments/${encodeURIComponent(paymentId)}`);
  },

  create(input: RecordPaymentInput): Promise<ApiPaymentDetail> {
    return apiRequest<ApiPaymentDetail>('/payments', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  refund(paymentId: string, amount: string, reason?: string): Promise<ApiPaymentDetail> {
    return apiRequest<ApiPaymentDetail>(`/payments/${encodeURIComponent(paymentId)}/refund`, {
      method: 'POST',
      body: JSON.stringify({ amount, reason: reason || undefined }),
    });
  },

  async exportCsv(dateFrom?: string, dateTo?: string): Promise<string> {
    const query = queryString({ date_from: dateFrom, date_to: dateTo });
    return apiRequest<string>(`/payments/export${query ? `?${query}` : ''}`);
  },
};
