export type InvoiceStatus = 'DRAFT' | 'ISSUED' | 'VOIDED';
export type InvoicePaymentStatus = 'UNPAID' | 'PARTIAL' | 'PAID';

export interface InvoiceLine {
    productId?: string;
    description: string;
    quantity: number;
    unitPrice: number;
    discount: number;
    total: number;
}

export interface InvoiceAddress {
    street: string;
    city: string;
    state: string;
    postalCode?: string;
    country: string;
}

export interface SalesInvoice {
    _id: string;
    number?: string;
    status: InvoiceStatus;
    paymentStatus: InvoicePaymentStatus;
    customerId: string;
    customerSnapshot: {
        displayName: string;
        email?: string;
        phone?: string;
        address?: InvoiceAddress;
    };
    source: { type: 'ORDER' | 'MANUAL'; orderId?: string; orderNumber?: string };
    issueDate?: string;
    dueDate?: string;
    paymentTermDays: number;
    lines: InvoiceLine[];
    totals: { subtotal: number; discountTotal: number; total: number };
    paidAmount: number;
    balance: number;
    isOverdue: boolean;
    notes?: string;
    manuallyEdited: boolean;
    voidReason?: string;
    voidedAt?: string;
    createdAt: string;
    updatedAt: string;
}

export interface InvoiceLineRequest {
    productId?: string;
    description: string;
    quantity: number;
    unitPrice: number;
    discount: number;
}

export interface InvoiceDraftRequest {
    customerId?: string;
    lines?: InvoiceLineRequest[];
    notes?: string;
    paymentTermDays?: number;
}

export interface InvoiceFilters {
    status?: InvoiceStatus | '';
    paymentStatus?: InvoicePaymentStatus | '';
    search?: string;
    overdue?: boolean;
    page?: number;
    limit?: number;
}

export interface InvoicePage {
    items: SalesInvoice[];
    total: number;
    page: number;
    limit: number;
}

export const invoiceStatusLabels: Record<InvoiceStatus, string> = {
    DRAFT: 'Borrador',
    ISSUED: 'Emitida',
    VOIDED: 'Anulada',
};

export const paymentStatusLabels: Record<InvoicePaymentStatus, string> = {
    UNPAID: 'Pendiente de pago',
    PARTIAL: 'Abonada',
    PAID: 'Pagada',
};

export const paymentTermLabel = (days: number): string =>
    days === 0 ? 'Contado' : `Crédito ${days} días`;
