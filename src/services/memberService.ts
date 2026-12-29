import type { GymMember, GymMemberInput, GymMemberList, GymMemberStats, GymMemberStatus } from '../types/gym';
import { apiRequest } from './api';

export interface GymMemberListOptions {
  page: number;
  page_size: number;
  search?: string;
  status?: GymMemberStatus;
}

export const memberService = {
  list(options: GymMemberListOptions): Promise<GymMemberList> {
    const query = new URLSearchParams({
      page: String(options.page),
      page_size: String(options.page_size),
      sort_by: 'joined_at',
      sort_order: 'desc',
    });
    if (options.search?.trim()) query.set('search', options.search.trim());
    if (options.status) query.set('status', options.status);
    return apiRequest<GymMemberList>(`/members?${query.toString()}`);
  },

  stats(): Promise<GymMemberStats> {
    return apiRequest<GymMemberStats>('/members/stats');
  },

  get(memberId: string): Promise<GymMember> {
    return apiRequest<GymMember>(`/members/${encodeURIComponent(memberId)}`);
  },

  create(input: GymMemberInput): Promise<GymMember> {
    return apiRequest<GymMember>('/members', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  update(memberId: string, input: Partial<GymMemberInput>): Promise<GymMember> {
    return apiRequest<GymMember>(`/members/${encodeURIComponent(memberId)}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
  },

  archive(memberId: string): Promise<GymMember> {
    return apiRequest<GymMember>(`/members/${encodeURIComponent(memberId)}`, {
      method: 'DELETE',
    });
  },
};
