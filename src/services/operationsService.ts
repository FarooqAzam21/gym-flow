import type {
  ApiAssignment,
  ApiExpense,
  ApiExpenseList,
  ApiNotificationList,
  ApiPayrollList,
  ApiPayrollPeriod,
  ApiStaffList,
  ApiStaffMember,
} from '../types/gym';
import { apiRequest } from './api';

const query = (values: Record<string, string | number | undefined>) => {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) {
    if (value !== undefined && value !== '') params.set(key, String(value));
  }
  return params.toString();
};

export const staffService = {
  list(options: { page?: number; page_size?: number; search?: string; status?: string; designation?: string } = {}) {
    return apiRequest<ApiStaffList>(`/staff?${query({ ...options })}`);
  },
  trainers() { return apiRequest<ApiStaffList>('/staff/trainers'); },
  get(id: string) { return apiRequest<ApiStaffMember>(`/staff/${id}`); },
  create(input: Record<string, unknown>) { return apiRequest<ApiStaffMember>('/staff', { method: 'POST', body: JSON.stringify(input) }); },
  update(id: string, input: Record<string, unknown>) { return apiRequest<ApiStaffMember>(`/staff/${id}`, { method: 'PATCH', body: JSON.stringify(input) }); },
  archive(id: string) { return apiRequest<ApiStaffMember>(`/staff/${id}`, { method: 'DELETE' }); },
  reactivate(id: string) { return apiRequest<ApiStaffMember>(`/staff/${id}/reactivate`, { method: 'POST' }); },
  assignments(trainerId?: string, memberId?: string) {
    return apiRequest<{ assignments: ApiAssignment[]; total: number }>(`/staff/assignments?${query({ trainer_id: trainerId, member_id: memberId })}`);
  },
  trainerAssignments(trainerId: string) {
    return apiRequest<{ assignments: ApiAssignment[]; total: number }>(`/staff/${trainerId}/assignments`);
  },
  assign(input: { trainer_id: string; member_id: string; start_date: string; end_date?: string; notes?: string }) {
    return apiRequest<ApiAssignment>('/staff/assignments', { method: 'POST', body: JSON.stringify(input) });
  },
  endAssignment(id: string, endDate: string, notes?: string) {
    return apiRequest<ApiAssignment>(`/staff/assignments/${id}/end`, { method: 'POST', body: JSON.stringify({ end_date: endDate, notes }) });
  },
};

export const expenseService = {
  list(options: { page?: number; page_size?: number; search?: string; category?: string; date_from?: string; date_to?: string } = {}) {
    return apiRequest<ApiExpenseList>(`/expenses?${query({ ...options })}`);
  },
  create(input: Record<string, unknown>) { return apiRequest<ApiExpense>('/expenses', { method: 'POST', body: JSON.stringify(input) }); },
  update(id: string, input: Record<string, unknown>) { return apiRequest<ApiExpense>(`/expenses/${id}`, { method: 'PATCH', body: JSON.stringify(input) }); },
  archive(id: string) { return apiRequest<ApiExpense>(`/expenses/${id}`, { method: 'DELETE' }); },
  summary(dateFrom?: string, dateTo?: string) { return apiRequest<{ currency: string; total_expenses: string; category_breakdown: { category: string; amount: string }[] }>(`/expenses/summary?${query({ date_from: dateFrom, date_to: dateTo })}`); },
  generateRecurring(throughDate: string) { return apiRequest<{ created: number }>(`/expenses/generate-recurring?through_date=${encodeURIComponent(throughDate)}`, { method: 'POST' }); },
  async exportCsv(dateFrom?: string, dateTo?: string) {
    return apiRequest<string>(`/expenses/export?${query({ date_from: dateFrom, date_to: dateTo })}`);
  },
};

export const payrollService = {
  periods(page = 1, pageSize = 20) { return apiRequest<ApiPayrollList>(`/payroll/periods?page=${page}&page_size=${pageSize}`); },
  create(input: { start_date: string; end_date: string; payment_date?: string }) {
    return apiRequest<ApiPayrollPeriod>('/payroll/periods', { method: 'POST', body: JSON.stringify(input) });
  },
  get(id: string) { return apiRequest<ApiPayrollPeriod>(`/payroll/periods/${id}`); },
  generate(id: string) { return apiRequest<ApiPayrollPeriod>(`/payroll/periods/${id}/generate`, { method: 'POST' }); },
  updateEntry(periodId: string, entryId: string, input: Record<string, unknown>) {
    return apiRequest<Record<string, unknown>>(`/payroll/periods/${periodId}/entries/${entryId}`, { method: 'PATCH', body: JSON.stringify(input) });
  },
  approve(id: string) { return apiRequest<ApiPayrollPeriod>(`/payroll/periods/${id}/approve`, { method: 'POST' }); },
  pay(id: string, input: { payment_date: string; payment_reference?: string }) {
    return apiRequest<ApiPayrollPeriod>(`/payroll/periods/${id}/pay`, { method: 'POST', body: JSON.stringify(input) });
  },
  history(staffId: string) { return apiRequest<{ entries: unknown[]; total: number }>(`/payroll/employee/${staffId}`); },
  async exportCsv() { return apiRequest<string>('/payroll/export'); },
};

export const notificationService = {
  list(page = 1, pageSize = 20, notificationType?: string) {
    return apiRequest<ApiNotificationList>(`/notifications?${query({ page, page_size: pageSize, notification_type: notificationType })}`);
  },
  generate() { return apiRequest<{ created: number }>('/notifications/generate', { method: 'POST' }); },
  markRead(id: string) { return apiRequest<unknown>(`/notifications/${id}/read`, { method: 'POST' }); },
  markAllRead() { return apiRequest<{ updated: number }>('/notifications/read-all', { method: 'POST' }); },
};

export const reportsService = {
  summary(dateFrom?: string, dateTo?: string) {
    return apiRequest<Record<string, unknown>>(`/reports/summary?${query({ date_from: dateFrom, date_to: dateTo })}`);
  },
  async exportCsv(dateFrom?: string, dateTo?: string) {
    return apiRequest<string>(`/reports/export?${query({ date_from: dateFrom, date_to: dateTo })}`);
  },
};
