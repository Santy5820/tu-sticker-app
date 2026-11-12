export type UserRole = 'CUSTOMER' | 'ADMIN' | 'SALES' | 'DESIGNER' | 'PRODUCTION';

export interface UserPublic {
    _id: string;
    name: string;
    email: string;
    role: UserRole;
    customerId?: string;
    isActive: boolean;
    createdAt: string;
    updatedAt: string;
}

export interface UserCreateRequest {
    name: string;
    email: string;
    password: string;
    role: UserRole;
    customerId?: string;
    isActive: boolean;
}

export interface UserUpdateRequest {
    name?: string;
    email?: string;
    password?: string;
    role?: UserRole;
    customerId?: string;
    isActive?: boolean;
}
