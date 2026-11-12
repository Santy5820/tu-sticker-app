export type OrderPaymentMethod = 'WOMPI' | 'WHATSAPP_DEPOSIT';

export interface OrderCreateRequest {
    addressIndex?: number;
    address?: Partial<OrderAddress>;
    saveAddress?: boolean;
    paymentMethod: OrderPaymentMethod;
}

export interface OrderAddress {
    firstName: string;
    lastName: string;
    email: string;
    phone?: string;
    alias?: string;
    street: string;
    city: string;
    state: string;
    postalCode?: string;
    country: string;
}

export interface OrderItem {
    productId: string;
    productName: string;
    productSlug: string;
    quantity: number;
    unitPrice: number;
    subtotal: number;
    customizations?: Array<{ name: string; value: number }>;
}

export interface Order {
    _id: string;
    orderNumber: string;
    userId: string;
    customerId: string;
    items: OrderItem[];
    address: OrderAddress;
    subtotal: number;
    total: number;
    paymentMethod?: OrderPaymentMethod;
    amountDueNow?: number;
    status: 'PENDING_PAYMENT' | 'CONFIRMED' | 'IN_PRODUCTION' | 'READY' | 'DELIVERED' | 'CANCELLED';
    paymentStatus: 'PENDING' | 'PAID' | 'CANCELLED';
    createdAt: string;
    updatedAt: string;
}

export interface OrderAdminUpdateRequest {
    customerId: string;
    items: Array<{
        productId: string;
        quantity: number;
        unitPrice: number;
        customizations: Array<{ name: string; value: number }>;
    }>;
    address: OrderAddress;
    paymentMethod: OrderPaymentMethod;
    amountDueNow: number;
    status: Order['status'];
    paymentStatus: Order['paymentStatus'];
}
