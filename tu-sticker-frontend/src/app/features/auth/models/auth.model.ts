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
    address?: Record<string, unknown>;
}

export interface RegisterResponse {
    message: string;
    email: string;
}

export interface VerifyEmailRequest {
    token: string;
    password: string;
}

export interface MessageResponse {
    message: string;
}

export interface ApiError {
    status?: string;
    message: string;
    stack?: string;
}
