import { apiRequest, setApiAccessToken } from './apiClient';

export type GymRole = 'owner' | 'manager' | 'receptionist' | 'trainer' | 'accountant';

export interface AuthGym {
  id: string;
  name: string;
  slug: string;
  email: string;
  phone: string;
  address: string | null;
  currency: string;
  timezone: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface AuthUser {
  id: string;
  gym_id: string;
  full_name: string;
  email: string;
  phone: string;
  role: GymRole;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface AuthSession {
  access_token: string;
  token_type: 'bearer';
  expires_in: number;
  user: AuthUser;
  gym: AuthGym;
}

export interface RegisterOwnerInput {
  gym_name: string;
  owner_full_name: string;
  email: string;
  phone: string;
  password: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

async function establishSession(path: string, payload: RegisterOwnerInput | LoginInput): Promise<AuthSession> {
  const session = await apiRequest<AuthSession>(path, {
    method: 'POST',
    body: JSON.stringify(payload),
    authenticated: false,
  });
  setApiAccessToken(session.access_token);
  return session;
}

export const authService = {
  register(input: RegisterOwnerInput): Promise<AuthSession> {
    return establishSession('/auth/register', input);
  },

  login(input: LoginInput): Promise<AuthSession> {
    return establishSession('/auth/login', input);
  },

  async refresh(): Promise<AuthSession> {
    const session = await apiRequest<AuthSession>('/auth/refresh', {
      method: 'POST',
      authenticated: false,
    });
    setApiAccessToken(session.access_token);
    return session;
  },

  me(): Promise<AuthUser & { gym: AuthGym }> {
    return apiRequest<AuthUser & { gym: AuthGym }>('/auth/me');
  },

  async logout(): Promise<void> {
    try {
      await apiRequest<void>('/auth/logout', { method: 'POST' });
    } finally {
      setApiAccessToken(null);
    }
  },
};
