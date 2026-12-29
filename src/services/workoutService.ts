import type {
  ApiExercise,
  ApiExerciseList,
  ApiProgressRecord,
  ApiTrainingSession,
  ApiTrainingSessionList,
  ApiWorkoutPlan,
  ApiWorkoutPlanList,
} from '../types/gym';
import { apiRequest } from './api';

function query(values: Record<string, string | number | undefined>): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) if (value !== undefined && value !== '') params.set(key, String(value));
  return params.toString();
}

export const workoutService = {
  exercises(options: { page?: number; page_size?: number; search?: string; muscle?: string; equipment?: string; difficulty?: string } = {}) {
    return apiRequest<ApiExerciseList>(`/exercises?${query(options)}`);
  },
  createExercise(input: Record<string, unknown>) {
    return apiRequest<ApiExercise>('/exercises', { method: 'POST', body: JSON.stringify(input) });
  },
  updateExercise(id: string, input: Record<string, unknown>) {
    return apiRequest<ApiExercise>(`/exercises/${id}`, { method: 'PATCH', body: JSON.stringify(input) });
  },
  archiveExercise(id: string) {
    return apiRequest<ApiExercise>(`/exercises/${id}`, { method: 'DELETE' });
  },
  plans(options: { page?: number; page_size?: number; search?: string; member_id?: string; trainer_id?: string; status?: string } = {}) {
    return apiRequest<ApiWorkoutPlanList>(`/workout-plans?${query(options)}`);
  },
  createPlan(input: Record<string, unknown>) {
    return apiRequest<ApiWorkoutPlan>('/workout-plans', { method: 'POST', body: JSON.stringify(input) });
  },
  updatePlan(id: string, input: Record<string, unknown>) {
    return apiRequest<ApiWorkoutPlan>(`/workout-plans/${id}`, { method: 'PATCH', body: JSON.stringify(input) });
  },
  duplicatePlan(id: string) {
    return apiRequest<ApiWorkoutPlan>(`/workout-plans/${id}/duplicate`, { method: 'POST' });
  },
  archivePlan(id: string) {
    return apiRequest<ApiWorkoutPlan>(`/workout-plans/${id}`, { method: 'DELETE' });
  },
  sessions(options: { page?: number; page_size?: number; trainer_id?: string; member_id?: string; date_from?: string; date_to?: string; status?: string } = {}) {
    return apiRequest<ApiTrainingSessionList>(`/training-sessions?${query(options)}`);
  },
  createSession(input: Record<string, unknown>) {
    return apiRequest<ApiTrainingSession>('/training-sessions', { method: 'POST', body: JSON.stringify(input) });
  },
  updateSession(id: string, input: Record<string, unknown>) {
    return apiRequest<ApiTrainingSession>(`/training-sessions/${id}`, { method: 'PATCH', body: JSON.stringify(input) });
  },
  logSession(id: string, logs: Record<string, unknown>[]) {
    return apiRequest<{ logs: unknown[] }>(`/training-sessions/${id}/exercise-logs`, { method: 'POST', body: JSON.stringify(logs) });
  },
  progress(options: { page?: number; page_size?: number; member_id?: string; date_from?: string; date_to?: string } = {}) {
    return apiRequest<{ records: ApiProgressRecord[]; total: number; page: number; page_size: number; total_pages: number }>(`/member-progress?${query(options)}`);
  },
  createProgress(input: Record<string, unknown>) {
    return apiRequest<ApiProgressRecord>('/member-progress', { method: 'POST', body: JSON.stringify(input) });
  },
  createGoal(input: Record<string, unknown>) {
    return apiRequest<{ goal: unknown }>('/member-progress/goals', { method: 'POST', body: JSON.stringify(input) });
  },
  correctProgress(id: string, input: { correction_reason: string; corrected_values: Record<string, unknown> }) {
    return apiRequest<ApiProgressRecord>(`/member-progress/${id}/correct`, { method: 'POST', body: JSON.stringify(input) });
  },
};
