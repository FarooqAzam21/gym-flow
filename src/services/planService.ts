import type {
  ApiMembershipPlan,
  ApiMembershipPlanInput,
  ApiMembershipPlanList,
  ApiMembershipPlanStats,
  MembershipPlanStatus,
} from '../types/gym';
import type { AuthUser } from './authService';
import { apiRequest } from './api';

export interface PlanListOptions {
  page: number;
  page_size: number;
  search?: string;
  status?: MembershipPlanStatus;
  include_archived?: boolean;
  sort_by?: 'name' | 'price' | 'created_at';
  sort_order?: 'asc' | 'desc';
}

export const planService = {
  list(options: PlanListOptions): Promise<ApiMembershipPlanList> {
    const query = new URLSearchParams({
      page: String(options.page),
      page_size: String(options.page_size),
      sort_by: options.sort_by ?? 'created_at',
      sort_order: options.sort_order ?? 'desc',
      include_archived: String(options.include_archived ?? false),
    });
    if (options.search?.trim()) query.set('search', options.search.trim());
    if (options.status) query.set('status', options.status);
    return apiRequest<ApiMembershipPlanList>(`/plans?${query.toString()}`);
  },

  stats(): Promise<ApiMembershipPlanStats> {
    return apiRequest<ApiMembershipPlanStats>('/plans/stats');
  },

  workspace(): Promise<AuthUser & { gym: { currency: string } }> {
    return apiRequest<AuthUser & { gym: { currency: string } }>('/auth/me');
  },

  get(planId: string): Promise<ApiMembershipPlan> {
    return apiRequest<ApiMembershipPlan>(`/plans/${encodeURIComponent(planId)}`);
  },

  create(input: ApiMembershipPlanInput): Promise<ApiMembershipPlan> {
    return apiRequest<ApiMembershipPlan>('/plans', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  update(planId: string, input: Partial<ApiMembershipPlanInput> & { status?: MembershipPlanStatus }): Promise<ApiMembershipPlan> {
    return apiRequest<ApiMembershipPlan>(`/plans/${encodeURIComponent(planId)}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
  },

  archive(planId: string): Promise<ApiMembershipPlan> {
    return apiRequest<ApiMembershipPlan>(`/plans/${encodeURIComponent(planId)}`, {
      method: 'DELETE',
    });
  },
};
