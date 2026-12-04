import { ObjectId } from "mongodb";
import { getClient } from "../../../config/database";
import { BadRequestError, NotFoundError } from "../../../shared/errors/AppError";
import { Customer } from "../../customers/customers.model";
import { CustomersRepository } from "../../customers/customers.repository";
import { Order } from "../../orders/orders.model";
import { OrdersRepository } from "../../orders/orders.repository";
import { recordAudit } from "../shared/audit";
import { nextSequence } from "../shared/sequences";
import {
    InvoiceCustomerSnapshot,
    InvoiceDraftInput,
    InvoiceLine,
    InvoiceLineInput,
    InvoiceListFilters,
    InvoicePaymentStatus,
    InvoiceStatus,
    SalesInvoice,
    SalesInvoiceView,
} from "./invoices.model";
import { InvoicesRepository, startOfToday } from "./invoices.repository";

const invoiceStatuses: InvoiceStatus[] = ["DRAFT", "ISSUED", "VOIDED"];
const paymentStatuses: InvoicePaymentStatus[] = ["UNPAID", "PARTIAL", "PAID"];
/** Estados del pedido que representan una venta confirmada y deben tener factura. */
const billableOrderStatuses: Order["status"][] = ["CONFIRMED", "IN_PRODUCTION", "READY", "DELIVERED"];
const MAX_PAYMENT_TERM_DAYS = 180;
const DAY_MS = 24 * 60 * 60 * 1000;

export class InvoicesService {
    private readonly invoicesRepository = new InvoicesRepository();
    private readonly customersRepository = new CustomersRepository();
    private readonly ordersRepository = new OrdersRepository();

    async findAll(query: Record<string, unknown>): Promise<{ items: SalesInvoiceView[]; total: number; page: number; limit: number }> {
        const filters = this.parseFilters(query);
        const { items, total } = await this.invoicesRepository.findAll(filters);
        return { items: items.map((invoice) => this.toView(invoice)), total, page: filters.page, limit: filters.limit };
    }

    async findById(id: string): Promise<SalesInvoiceView> {
        const invoice = await this.invoicesRepository.findById(this.toObjectId(id, "id"));
        if (!invoice) {
            throw new NotFoundError("Factura no encontrada");
        }
        return this.toView(invoice);
    }

    async createManual(data: InvoiceDraftInput, actorId: string): Promise<SalesInvoiceView> {
        const customer = await this.requireCustomer(this.toObjectId(this.requireString(data.customerId, "customerId", 50), "customerId"));
        const lines = this.normalizeLines(data.lines);
        const now = new Date();
        const actor = this.toObjectId(actorId, "actorId");

        const invoice = await this.invoicesRepository.create({
            status: "DRAFT",
            paymentStatus: "UNPAID",
            customerId: customer._id as ObjectId,
            customerSnapshot: this.customerSnapshot(customer),
            source: { type: "MANUAL" },
            paymentTermDays: data.paymentTermDays === undefined
                ? this.defaultPaymentTerm(customer)
                : this.requirePaymentTerm(data.paymentTermDays),
            lines,
            totals: this.calculateTotals(lines),
            paidAmount: 0,
            notes: this.optionalString(data.notes, "notes", 1000),
            manuallyEdited: true,
            createdBy: actor,
            updatedBy: actor,
            createdAt: now,
            updatedAt: now,
        });
        await recordAudit({ entityType: "SALES_INVOICE", entityId: invoice._id as ObjectId, action: "CREATE_MANUAL", actorId: actor });
        return this.toView(invoice);
    }

    /** Devuelve la factura activa del pedido o crea su borrador. */
    async createFromOrder(orderId: string, actorId: string): Promise<{ invoice: SalesInvoiceView; created: boolean }> {
        const order = await this.ordersRepository.findById(this.toObjectId(orderId, "orderId"));
        if (!order) {
            throw new NotFoundError("Pedido no encontrado");
        }
        if (!billableOrderStatuses.includes(order.status)) {
            throw new BadRequestError("Solo se pueden facturar pedidos confirmados, en producción, listos o entregados");
        }
        const existing = await this.invoicesRepository.findActiveByOrderId(order._id as ObjectId);
        if (existing) {
            return { invoice: this.toView(existing), created: false };
        }
        const invoice = await this.createDraftFromOrder(order, this.toObjectId(actorId, "actorId"));
        return { invoice: this.toView(invoice), created: true };
    }

    /**
     * Mantiene la factura alineada con el pedido después de cada cambio de estado:
     * crea el borrador al confirmarse, lo resincroniza si nadie lo ha editado y lo
     * anula si el pedido se cancela. Las facturas emitidas nunca se modifican aquí.
     */
    async syncWithOrder(order: Order): Promise<void> {
        const orderId = order._id as ObjectId;
        const existing = await this.invoicesRepository.findActiveByOrderId(orderId);

        if (order.status === "CANCELLED") {
            if (existing?.status === "DRAFT") {
                const voided = await this.invoicesRepository.updateIfStatus(
                    existing._id as ObjectId,
                    "DRAFT",
                    { status: "VOIDED", voidedAt: new Date(), voidReason: `Pedido ${order.orderNumber} cancelado` },
                    ["activeOrderId"],
                );
                if (voided) {
                    await recordAudit({
                        entityType: "SALES_INVOICE",
                        entityId: existing._id as ObjectId,
                        action: "VOID_DRAFT_ORDER_CANCELLED",
                        data: { orderNumber: order.orderNumber },
                    });
                }
            }
            return;
        }

        if (!billableOrderStatuses.includes(order.status)) {
            return;
        }

        if (!existing) {
            try {
                await this.createDraftFromOrder(order);
            } catch (error) {
                // Otra petición creó el borrador al mismo tiempo; el índice único lo impidió.
                if (!this.isDuplicateKeyError(error)) throw error;
            }
            return;
        }

        if (existing.status === "DRAFT" && !existing.manuallyEdited) {
            const lines = this.linesFromOrder(order);
            await this.invoicesRepository.updateIfStatus(existing._id as ObjectId, "DRAFT", {
                lines,
                totals: this.calculateTotals(lines),
                customerSnapshot: { ...existing.customerSnapshot, address: this.orderAddress(order) },
            });
        }
    }

    async updateDraft(id: string, data: InvoiceDraftInput, actorId: string): Promise<SalesInvoiceView> {
        const invoice = await this.requireInvoice(id);
        if (invoice.status !== "DRAFT") {
            throw new BadRequestError("Solo se pueden editar facturas en borrador");
        }

        const changes: Partial<SalesInvoice> = {};
        if (data.customerId !== undefined) {
            if (invoice.source.type === "ORDER") {
                throw new BadRequestError("El cliente de una factura de pedido se toma del pedido");
            }
            const customer = await this.requireCustomer(this.toObjectId(this.requireString(data.customerId, "customerId", 50), "customerId"));
            changes.customerId = customer._id as ObjectId;
            changes.customerSnapshot = this.customerSnapshot(customer);
        }
        if (data.lines !== undefined) {
            changes.lines = this.normalizeLines(data.lines);
            changes.totals = this.calculateTotals(changes.lines);
        }
        if (data.notes !== undefined) {
            changes.notes = this.optionalString(data.notes, "notes", 1000);
        }
        if (data.paymentTermDays !== undefined) {
            changes.paymentTermDays = this.requirePaymentTerm(data.paymentTermDays);
        }
        if (Object.keys(changes).length === 0) {
            throw new BadRequestError("No se enviaron campos para actualizar");
        }

        changes.manuallyEdited = true;
        changes.updatedBy = this.toObjectId(actorId, "actorId");
        const updated = await this.invoicesRepository.updateIfStatus(invoice._id as ObjectId, "DRAFT", changes);
        if (!updated) {
            throw new BadRequestError("La factura cambió de estado; recarga e inténtalo nuevamente");
        }
        await recordAudit({
            entityType: "SALES_INVOICE",
            entityId: invoice._id as ObjectId,
            action: "UPDATE_DRAFT",
            actorId: changes.updatedBy,
            data: { fields: Object.keys(data) },
        });
        return this.toView(updated);
    }

    /** Emite el borrador: asigna consecutivo, congela los datos del cliente y fija fechas. */
    async issue(id: string, data: { issueDate?: unknown }, actorId: string): Promise<SalesInvoiceView> {
        const invoice = await this.requireInvoice(id);
        if (invoice.status !== "DRAFT") {
            throw new BadRequestError("Solo se pueden emitir facturas en borrador");
        }
        if (invoice.lines.length === 0) {
            throw new BadRequestError("La factura debe tener al menos una línea");
        }

        const customer = await this.requireCustomer(invoice.customerId, true);
        const issueDate = data.issueDate === undefined ? new Date() : this.requireDate(data.issueDate, "issueDate");
        const dueDate = new Date(issueDate.getTime() + invoice.paymentTermDays * DAY_MS);
        const snapshot = this.customerSnapshot(customer);
        if (invoice.source.type === "ORDER") {
            // En pedidos se conserva la dirección de entrega registrada en el pedido.
            snapshot.address = invoice.customerSnapshot.address ?? snapshot.address;
        }
        const actor = this.toObjectId(actorId, "actorId");

        const session = getClient().startSession();
        try {
            const issued = await session.withTransaction(async () => {
                const { number, sequence } = await nextSequence("SALES_INVOICE", session);
                const updated = await this.invoicesRepository.updateIfStatus(
                    invoice._id as ObjectId,
                    "DRAFT",
                    {
                        status: "ISSUED",
                        number,
                        sequence,
                        issueDate,
                        dueDate,
                        customerSnapshot: snapshot,
                        issuedBy: actor,
                        issuedAt: new Date(),
                        updatedBy: actor,
                    },
                    [],
                    session,
                );
                if (!updated) {
                    throw new BadRequestError("La factura cambió de estado; recarga e inténtalo nuevamente");
                }
                await recordAudit(
                    { entityType: "SALES_INVOICE", entityId: invoice._id as ObjectId, action: "ISSUE", actorId: actor, data: { number } },
                    session,
                );
                return updated;
            });
            return this.toView(issued);
        } finally {
            await session.endSession();
        }
    }

    async void(id: string, data: { reason?: unknown }, actorId: string): Promise<SalesInvoiceView> {
        const reason = this.requireString(data.reason, "reason", 500);
        const invoice = await this.requireInvoice(id);
        if (invoice.status === "VOIDED") {
            throw new BadRequestError("La factura ya está anulada");
        }
        if (invoice.paidAmount > 0) {
            throw new BadRequestError("La factura tiene pagos aplicados; reviértelos antes de anularla");
        }

        const actor = this.toObjectId(actorId, "actorId");
        const voided = await this.invoicesRepository.updateIfStatus(
            invoice._id as ObjectId,
            invoice.status,
            { status: "VOIDED", voidedBy: actor, voidedAt: new Date(), voidReason: reason, updatedBy: actor },
            ["activeOrderId"],
        );
        if (!voided) {
            throw new BadRequestError("La factura cambió de estado; recarga e inténtalo nuevamente");
        }
        await recordAudit({
            entityType: "SALES_INVOICE",
            entityId: invoice._id as ObjectId,
            action: invoice.status === "DRAFT" ? "DISCARD_DRAFT" : "VOID",
            actorId: actor,
            data: { reason, number: invoice.number },
        });
        return this.toView(voided);
    }

    private async createDraftFromOrder(order: Order, actor?: ObjectId): Promise<SalesInvoice> {
        const customer = await this.requireCustomer(order.customerId, true);
        const lines = this.linesFromOrder(order);
        const snapshot = this.customerSnapshot(customer);
        snapshot.address = this.orderAddress(order);
        const now = new Date();

        const invoice = await this.invoicesRepository.create({
            status: "DRAFT",
            paymentStatus: "UNPAID",
            customerId: customer._id as ObjectId,
            customerSnapshot: snapshot,
            source: { type: "ORDER", orderId: order._id as ObjectId, orderNumber: order.orderNumber },
            activeOrderId: order._id as ObjectId,
            paymentTermDays: this.defaultPaymentTerm(customer),
            lines,
            totals: this.calculateTotals(lines),
            paidAmount: 0,
            manuallyEdited: false,
            createdBy: actor,
            updatedBy: actor,
            createdAt: now,
            updatedAt: now,
        });
        await recordAudit({
            entityType: "SALES_INVOICE",
            entityId: invoice._id as ObjectId,
            action: "CREATE_FROM_ORDER",
            actorId: actor,
            data: { orderNumber: order.orderNumber },
        });
        return invoice;
    }

    private linesFromOrder(order: Order): InvoiceLine[] {
        return order.items.map((item) => {
            const customizations = (item.customizations ?? []).map((customization) => customization.name).filter(Boolean);
            const unitPrice = Math.round(item.unitPrice);
            return {
                productId: item.productId,
                description: customizations.length
                    ? `${item.productName} (${customizations.join(", ")})`
                    : item.productName,
                quantity: item.quantity,
                unitPrice,
                discount: 0,
                total: unitPrice * item.quantity,
            };
        });
    }

    private orderAddress(order: Order): InvoiceCustomerSnapshot["address"] {
        const { street, city, state, postalCode, country } = order.address;
        return { street, city, state, postalCode, country };
    }

    private customerSnapshot(customer: Customer): InvoiceCustomerSnapshot {
        const address = customer.addresses.find((candidate) => candidate.isDefault) ?? customer.addresses[0];
        return {
            displayName: customer.fullName?.trim() || `${customer.firstName} ${customer.lastName}`.trim(),
            email: customer.email,
            phone: customer.phone,
            address: address
                ? {
                    street: address.street,
                    city: address.city,
                    state: address.state,
                    postalCode: address.postalCode,
                    country: address.country,
                }
                : undefined,
        };
    }

    private defaultPaymentTerm(customer: Customer): number {
        return customer.billing?.paymentTermDays ?? 0;
    }

    private calculateTotals(lines: InvoiceLine[]): SalesInvoice["totals"] {
        const subtotal = lines.reduce((sum, line) => sum + line.quantity * line.unitPrice, 0);
        const discountTotal = lines.reduce((sum, line) => sum + line.discount, 0);
        return { subtotal, discountTotal, total: subtotal - discountTotal };
    }

    private normalizeLines(input: unknown): InvoiceLine[] {
        if (!Array.isArray(input) || input.length === 0) {
            throw new BadRequestError("La factura debe tener al menos una línea");
        }
        if (input.length > 200) {
            throw new BadRequestError("La factura no puede tener más de 200 líneas");
        }
        return input.map((raw: InvoiceLineInput, index) => {
            if (!raw || typeof raw !== "object") {
                throw new BadRequestError(`La línea ${index + 1} no es válida`);
            }
            const quantity = this.requireInteger(raw.quantity, `lines[${index}].quantity`, 1);
            const unitPrice = this.requireInteger(raw.unitPrice, `lines[${index}].unitPrice`, 0);
            const discount = raw.discount === undefined ? 0 : this.requireInteger(raw.discount, `lines[${index}].discount`, 0);
            if (discount > quantity * unitPrice) {
                throw new BadRequestError(`El descuento de la línea ${index + 1} supera su valor`);
            }
            return {
                productId: raw.productId ? this.toObjectId(String(raw.productId), "productId") : undefined,
                description: this.requireString(raw.description, `lines[${index}].description`, 300),
                quantity,
                unitPrice,
                discount,
                total: quantity * unitPrice - discount,
            };
        });
    }

    private parseFilters(query: Record<string, unknown>): InvoiceListFilters {
        const filters: InvoiceListFilters = {
            page: query.page === undefined ? 1 : this.requireInteger(Number(query.page), "page", 1),
            limit: query.limit === undefined ? 50 : Math.min(this.requireInteger(Number(query.limit), "limit", 1), 200),
        };
        if (query.status !== undefined) {
            if (!invoiceStatuses.includes(query.status as InvoiceStatus)) {
                throw new BadRequestError("Estado de factura no válido");
            }
            filters.status = query.status as InvoiceStatus;
        }
        if (query.paymentStatus !== undefined) {
            if (!paymentStatuses.includes(query.paymentStatus as InvoicePaymentStatus)) {
                throw new BadRequestError("Estado de pago no válido");
            }
            filters.paymentStatus = query.paymentStatus as InvoicePaymentStatus;
        }
        if (query.customerId !== undefined) filters.customerId = this.toObjectId(String(query.customerId), "customerId");
        if (query.orderId !== undefined) filters.orderId = this.toObjectId(String(query.orderId), "orderId");
        if (query.from !== undefined) filters.from = this.requireDate(query.from, "from");
        if (query.to !== undefined) filters.to = this.requireDate(query.to, "to");
        if (typeof query.search === "string" && query.search.trim()) filters.search = query.search.trim().slice(0, 100);
        if (query.overdue === "true") filters.overdue = true;
        return filters;
    }

    private toView(invoice: SalesInvoice): SalesInvoiceView {
        const balance = invoice.status === "ISSUED" ? invoice.totals.total - invoice.paidAmount : 0;
        const isOverdue = invoice.status === "ISSUED"
            && balance > 0
            && !!invoice.dueDate
            && invoice.dueDate < startOfToday();
        return { ...invoice, balance, isOverdue };
    }

    private async requireInvoice(id: string): Promise<SalesInvoice> {
        const invoice = await this.invoicesRepository.findById(this.toObjectId(id, "id"));
        if (!invoice) {
            throw new NotFoundError("Factura no encontrada");
        }
        return invoice;
    }

    private async requireCustomer(id: ObjectId, allowInactive = false): Promise<Customer> {
        const customer = await this.customersRepository.findById(id);
        if (!customer) {
            throw new NotFoundError("Cliente no encontrado");
        }
        if (!allowInactive && !customer.isActive) {
            throw new BadRequestError("El cliente está inactivo");
        }
        return customer;
    }

    private requirePaymentTerm(value: unknown): number {
        return this.requireInteger(value, "paymentTermDays", 0, MAX_PAYMENT_TERM_DAYS);
    }

    private requireInteger(value: unknown, field: string, min: number, max = Number.MAX_SAFE_INTEGER): number {
        if (typeof value !== "number" || !Number.isSafeInteger(value) || value < min || value > max) {
            const range = max === Number.MAX_SAFE_INTEGER ? `mayor o igual a ${min}` : `entre ${min} y ${max}`;
            throw new BadRequestError(`El campo '${field}' debe ser un número entero ${range}`);
        }
        return value;
    }

    private requireString(value: unknown, field: string, maxLength: number): string {
        if (typeof value !== "string" || value.trim() === "") {
            throw new BadRequestError(`El campo '${field}' es obligatorio y debe ser texto no vacío`);
        }
        const normalized = value.trim();
        if (normalized.length > maxLength) {
            throw new BadRequestError(`El campo '${field}' no puede superar ${maxLength} caracteres`);
        }
        return normalized;
    }

    private optionalString(value: unknown, field: string, maxLength: number): string | undefined {
        if (value === undefined || value === null || value === "") return undefined;
        return this.requireString(value, field, maxLength);
    }

    private requireDate(value: unknown, field: string): Date {
        const date = typeof value === "string" && value.trim() ? new Date(value) : new Date(NaN);
        if (Number.isNaN(date.getTime())) {
            throw new BadRequestError(`El campo '${field}' debe ser una fecha ISO 8601 válida`);
        }
        return date;
    }

    private toObjectId(id: string, field: string): ObjectId {
        if (!ObjectId.isValid(id)) {
            throw new BadRequestError(`Identificador inválido en '${field}': ${id}`);
        }
        return new ObjectId(id);
    }

    private isDuplicateKeyError(error: unknown): boolean {
        return typeof error === "object" && error !== null && (error as { code?: unknown }).code === 11000;
    }
}

/**
 * Para usar desde pedidos y pagos: sincroniza la factura sin interrumpir la
 * operación principal si algo falla (el borrador se puede generar luego a mano).
 */
export const syncInvoiceWithOrderSafely = async (order: Order | null | undefined): Promise<void> => {
    if (!order?._id) return;
    try {
        await new InvoicesService().syncWithOrder(order);
    } catch (error) {
        console.error(`[finance] No se pudo sincronizar la factura del pedido ${order.orderNumber}`, error);
    }
};
