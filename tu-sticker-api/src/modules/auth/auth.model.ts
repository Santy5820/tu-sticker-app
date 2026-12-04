import { ObjectId } from "mongodb";

export type UserRole =
    | "CUSTOMER"
    | "ADMIN"
    | "SALES"
    | "DESIGNER"
    | "PRODUCTION";

export interface User {
    _id?: ObjectId;
    name: string;
    email: string;
    password: string;
    role: UserRole;
    customerId?: ObjectId;
    isActive: boolean;
    /** Fecha en que el usuario confirmó su correo. Ausente en usuarios creados antes de la verificación o por un administrador. */
    emailVerifiedAt?: Date;
    createdAt: Date;
    updatedAt: Date;
}

export interface RegisterInput {
    name?: string;
    email?: string;
    password?: string;
    role?: UserRole;
    phone?: string;
    address?: Record<string, unknown>;
}

export interface LoginInput {
    email?: string;
    password?: string;
}

export interface VerifyEmailInput {
    token?: string;
    password?: string;
}

export interface ResendVerificationInput {
    email?: string;
}

export interface RegisterResult {
    message: string;
    email: string;
}
