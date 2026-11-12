import { UserPublic } from '../../admin/users/models/user.model';

export interface AuthResponse {
    user: UserPublic;
    token: string;
}

export interface LoginRequest {
    email: string;
    password: string;
}

export interface RegisterRequest {
    name: string;
    email: string;
    password: string;
    role?: UserPublic['role'];
    phone?: string;
    customerId?: string;
    address?: Record<string, unknown>;
}

export interface ApiError {
    status?: string;
    message: string;
    stack?: string;
}
