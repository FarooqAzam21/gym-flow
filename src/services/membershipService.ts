import type {
  ApiMembership,
  ApiMembershipInput,
  ApiMembershipList,
  ApiMembershipStats,
  ApiMembershipStatus,
} from '../types/gym';
import { apiRequest } from './api';

export interface MembershipListOptions {
  page: number;
  page_size: number;
  search?: string;
  member_id?: string;
  plan_id?: string;
  status?: ApiMembershipStatus;
  start_date_from?: string;
  start_date_to?: string;
  end_date_from?: string;
  end_date_to?: string;
  sort_by?: 'start_date' | 'end_date' | 'created_at' | 'total_amount';
  sort_order?: 'asc' | 'desc';
}

export const membershipService = {
  list(options: MembershipListOptions): Promise<ApiMembershipList> {
    const query = new URLSearchParams({
      page: String(options.page),
      page_size: String(options.page_size),
      sort_by: options.sort_by ?? 'created_at',
      sort_order: options.sort_order ?? 'desc',
    });
    for (const key of [
      'search',
      'member_id',
      'plan_id',
      'status',
      'start_date_from',
      'start_date_to',
      'end_date_from',
      'end_date_to',
    ] as const) {
      const value = options[key];
      if (value) query.set(key, value);
    }
    return apiRequest<ApiMembershipList>(`/memberships?${query.toString()}`);
  },

  stats(): Promise<ApiMembershipStats> {
    return apiRequest<ApiMembershipStats>('/memberships/stats');
  },

  expiring(upcomingDays = 7, pageSize = 100): Promise<ApiMembershipList> {
    const query = new URLSearchParams({ upcoming_days: String(upcomingDays), page_size: String(pageSize) });
    return apiRequest<ApiMembershipList>(`/memberships/expiring?${query.toString()}`);
  },

  get(membershipId: string): Promise<ApiMembership> {
    return apiRequest<ApiMembership>(`/memberships/${encodeURIComponent(membershipId)}`);
  },

  assign(input: ApiMembershipInput): Promise<ApiMembership> {
    return apiRequest<ApiMembership>('/memberships', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  renew(membershipId: string, input: Omit<ApiMembershipInput, 'member_id'>): Promise<ApiMembership> {
    return apiRequest<ApiMembership>(`/memberships/${encodeURIComponent(membershipId)}/renew`, {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  pause(membershipId: string, reason: string | null): Promise<ApiMembership> {
    return apiRequest<ApiMembership>(`/memberships/${encodeURIComponent(membershipId)}/pause`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    });
  },

  resume(membershipId: string): Promise<ApiMembership> {
    return apiRequest<ApiMembership>(`/memberships/${encodeURIComponent(membershipId)}/resume`, {
      method: 'POST',
    });
  },

  cancel(membershipId: string, reason: string | null): Promise<ApiMembership> {
    return apiRequest<ApiMembership>(`/memberships/${encodeURIComponent(membershipId)}/cancel`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    });
  },
};
