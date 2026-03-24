import api from "services/api";

export interface User {
  id: number;
  nom_complet: string;
  email: string;
  role: string;
  archived_at?: string | null;
  created_at: string | null;
  updated_at: string | null;
}

export interface UserCreateRequest {
  nom_complet: string;
  email: string;
  password: string;
  role?: string;
}

export interface UserUpdateRequest {
  nom_complet?: string;
  email?: string;
  password?: string;
  role?: string;
}

type UserResponse = { data: User };
type UserListResponse = { data: User[] };

const BASE = "/api/users";

export const usersService = {
  list: async (): Promise<User[]> => {
    const response = await api.get<UserListResponse>(BASE);
    return response.data.data;
  },
  get: async (id: number): Promise<User> => {
    const response = await api.get<UserResponse>(`${BASE}/${id}`);
    return response.data.data;
  },
  create: async (payload: UserCreateRequest): Promise<User> => {
    const response = await api.post<UserResponse>(BASE, payload);
    return response.data.data;
  },
  update: async (id: number, payload: UserUpdateRequest): Promise<User> => {
    const response = await api.put<UserResponse>(`${BASE}/${id}`, payload);
    return response.data.data;
  },
  remove: async (id: number): Promise<{ message: string }> => {
    const response = await api.delete<{ message: string }>(`${BASE}/${id}`);
    return response.data;
  },
};
