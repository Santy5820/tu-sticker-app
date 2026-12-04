import { ObjectId } from "mongodb";

/** Estado del documento. El estado de pago se maneja aparte. */
export type InvoiceStatus = "DRAFT" | "ISSUED" | "VOIDED";
export type InvoicePaymentStatus = "UNPAID" | "PARTIAL" | "PAID";
export type InvoiceSourceType = "ORDER" | "MANUAL";

export interface InvoiceLine {
    productId?: ObjectId;
    description: string;
    quantity: number;
    /** Valores enteros en pesos colombianos. */
    unitPrice: number;
    discount: number;
    total: number;
}

export interface InvoiceAddressSnapshot {
    street: string;
    city: string;
    state: string;
    postalCode?: string;
    country: string;
}

/** Datos del cliente congelados en el documento; cambios posteriores del perfil no lo alteran. */
export interface InvoiceCustomerSnapshot {
    displayName: string;
    email?: string;
    phone?: string;
    address?: InvoiceAddressSnapshot;
}

export interface SalesInvoice {
    _id?: ObjectId;
    /** Consecutivo interno (DV-000001). Solo existe a partir de la emisión. */
    number?: string;
    sequence?: number;
    status: InvoiceStatus;
    paymentStatus: InvoicePaymentStatus;

    customerId: ObjectId;
    customerSnapshot: InvoiceCustomerSnapshot;

    source: { type: InvoiceSourceType; orderId?: ObjectId; orderNumber?: string };
    /** Presente mientras la factura de un pedido está en DRAFT o ISSUED; garantiza una factura activa por pedido. */
    activeOrderId?: ObjectId;

    issueDate?: Date;
    dueDate?: Date;
    /** 0 = contado. */
    paymentTermDays: number;

    lines: InvoiceLine[];
    totals: { subtotal: number; discountTotal: number; total: number };
    /** Total aplicado desde pagos de clientes. Solo lo modifica el módulo de pagos. */
    paidAmount: number;

    notes?: string;
    /** Un borrador editado a mano deja de sincronizarse automáticamente con su pedido. */
    manuallyEdited: boolean;

    createdBy?: ObjectId;
    updatedBy?: ObjectId;
    issuedBy?: ObjectId;
    issuedAt?: Date;
    voidedBy?: ObjectId;
    voidedAt?: Date;
    voidReason?: string;
    createdAt: Date;
    updatedAt: Date;
}

export interface InvoiceLineInput {
    productId?: unknown;
    description?: unknown;
    quantity?: unknown;
    unitPrice?: unknown;
    discount?: unknown;
}

export interface InvoiceDraftInput {
    customerId?: unknown;
    lines?: InvoiceLineInput[];
    notes?: unknown;
    paymentTermDays?: unknown;
}

export interface InvoiceListFilters {
    status?: InvoiceStatus;
    paymentStatus?: InvoicePaymentStatus;
    customerId?: ObjectId;
    orderId?: ObjectId;
    from?: Date;
    to?: Date;
    search?: string;
    overdue?: boolean;
    page: number;
    limit: number;
}

export type SalesInvoiceView = SalesInvoice & { balance: number; isOverdue: boolean };
