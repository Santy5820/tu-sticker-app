export interface CartItem {
    productId: string;
    lineId?: string;
    productName: string;
    productSlug: string;
    quantity: number;
    unitPrice: number;
    subtotal: number;
    customizationIds?: number[];
    customizations?: Array<{ index: number; name: string; value: number }>;
}

export interface Cart {
    _id: string;
    userId?: string;
    guestId?: string;
    items: CartItem[];
    subtotal: number;
    total: number;
    createdAt: string;
    updatedAt: string;
}

export interface PaymentAvailability {
    wompi: boolean;
    whatsappDeposit: boolean;
    whatsappNumber: string | null;
}

export interface WompiCheckoutResponse {
    payment: unknown;
    checkout: {
        url: string;
        method: 'GET';
        fields: Record<string, string>;
    };
}
