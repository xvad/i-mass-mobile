import { api } from './api';
import { EndPoints } from '@/config/endpoints';
import { AuthResponse, User } from '@/models';

export interface LoginBody {
  email: string;
  password: string;
}

export interface RegisterClientBody {
  first_name: string;
  last_name: string;
  email: string;
  phone?: string;
  password: string;
}

export interface RegisterHostBody extends RegisterClientBody {
  printer_name: string;
  address: string;
  lat: number;
  lng: number;
}

export const AuthService = {
  login: (body: LoginBody) => api.post<AuthResponse>(EndPoints.auth.login, body),
  registerClient: (body: RegisterClientBody) =>
    api.post<AuthResponse>(EndPoints.auth.register, body),
  registerHost: (body: RegisterHostBody) =>
    api.post<AuthResponse>(EndPoints.auth.registerHost, body),
  me: () => api.get<User>(EndPoints.users.profile),
  logout: () => api.post<void>(EndPoints.auth.logout),
  saveExpoToken: (expo_push_token: string) =>
    api.post<void>(EndPoints.users.expoToken, { expo_push_token }),
};
