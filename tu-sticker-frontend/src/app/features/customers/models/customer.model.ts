export interface CustomerAddress {
    alias?: string;
    street: string;
    city: string;
    state: string;
    postalCode?: string;
    country: string;
    isDefault?: boolean;
}

export interface CustomerProfile {
    _id: string;
    userId?: string;
    firstName: string;
    lastName: string;
    fullName?: string;
    email: string;
    phone?: string;
    addresses: CustomerAddress[];
    isActive: boolean;
}
