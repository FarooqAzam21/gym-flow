import type {
  ApiAttendanceEligibility,
  ApiAttendanceList,
  ApiAttendanceMemberHistory,
  ApiAttendanceMethod,
  ApiAttendancePeriodSummary,
  ApiAttendanceRecord,
  ApiAttendanceStats,
} from '../types/gym';
import { apiRequest } from './api';

export interface AttendanceListOptions {
  page: number;
  page_size: number;
  date_from?: string;
  date_to?: string;
  member_id?: string;
  status?: 'checked_in' | 'checked_out';
  check_in_method?: ApiAttendanceMethod;
  search?: string;
}

function queryString(options: Record<string, string | undefined>): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(options)) {
    if (value) query.set(key, value);
  }
  return query.toString();
}

export const attendanceService = {
  list(options: AttendanceListOptions): Promise<ApiAttendanceList> {
    const query = queryString({
      page: String(options.page),
      page_size: String(options.page_size),
      sort_by: 'check_in_at',
      sort_order: 'desc',
      date_from: options.date_from,
      date_to: options.date_to,
      member_id: options.member_id,
      status: options.status,
      check_in_method: options.check_in_method,
      search: options.search?.trim() || undefined,
    });
    return apiRequest<ApiAttendanceList>(`/attendance?${query}`);
  },

  current(page = 1, pageSize = 50): Promise<ApiAttendanceList> {
    return apiRequest<ApiAttendanceList>(`/attendance/current?page=${page}&page_size=${pageSize}`);
  },

  daily(date: string, page = 1, pageSize = 100): Promise<ApiAttendanceList> {
    return apiRequest<ApiAttendanceList>(
      `/attendance/daily?attendance_date=${encodeURIComponent(date)}&page=${page}&page_size=${pageSize}`,
    );
  },

  stats(noAttendanceDays = 30): Promise<ApiAttendanceStats> {
    return apiRequest<ApiAttendanceStats>(`/attendance/stats?no_attendance_days=${noAttendanceDays}`);
  },

  weekly(): Promise<ApiAttendancePeriodSummary> {
    return apiRequest<ApiAttendancePeriodSummary>('/attendance/weekly');
  },

  monthly(year: number, month: number): Promise<ApiAttendancePeriodSummary> {
    return apiRequest<ApiAttendancePeriodSummary>(`/attendance/monthly?year=${year}&month=${month}`);
  },

  eligibility(memberId: string): Promise<ApiAttendanceEligibility> {
    return apiRequest<ApiAttendanceEligibility>(`/attendance/eligibility/${encodeURIComponent(memberId)}`);
  },

  checkIn(memberId: string): Promise<ApiAttendanceRecord> {
    return apiRequest<ApiAttendanceRecord>('/attendance/check-in', {
      method: 'POST',
      body: JSON.stringify({ member_id: memberId, check_in_method: 'manual' satisfies ApiAttendanceMethod }),
    });
  },

  checkOut(memberId: string): Promise<ApiAttendanceRecord> {
    return apiRequest<ApiAttendanceRecord>('/attendance/check-out', {
      method: 'POST',
      body: JSON.stringify({ member_id: memberId, check_out_method: 'manual' satisfies ApiAttendanceMethod }),
    });
  },

  memberHistory(memberId: string, page = 1, pageSize = 20): Promise<ApiAttendanceMemberHistory> {
    return apiRequest<ApiAttendanceMemberHistory>(
      `/attendance/member/${encodeURIComponent(memberId)}?page=${page}&page_size=${pageSize}`,
    );
  },

  exportCsv(options: Omit<AttendanceListOptions, 'page' | 'page_size'>): Promise<string> {
    const query = queryString({
      date_from: options.date_from,
      date_to: options.date_to,
      member_id: options.member_id,
      status: options.status,
      check_in_method: options.check_in_method,
      search: options.search?.trim() || undefined,
    });
    return apiRequest<string>(`/attendance/export${query ? `?${query}` : ''}`);
  },
};
