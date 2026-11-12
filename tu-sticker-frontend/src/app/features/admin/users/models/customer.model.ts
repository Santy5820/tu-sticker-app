export interface CustomerAdmin {
    _id: string;
    userId?: string;
    firstName: string;
    lastName: string;
    email: string;
    phone?: string;
    isActive: boolean;
}
