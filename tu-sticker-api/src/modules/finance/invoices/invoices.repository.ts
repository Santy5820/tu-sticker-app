import { ClientSession, Collection, Filter, ObjectId } from "mongodb";
import { getDb } from "../../../config/database";
import { InvoiceListFilters, SalesInvoice } from "./invoices.model";

const escapeRegex = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export class InvoicesRepository {
    private static indexesPromise?: Promise<void>;

    private collection(): Collection<SalesInvoice> {
        return getDb().collection<SalesInvoice>("sales_invoices");
    }

    ensureIndexes(): Promise<void> {
        if (!InvoicesRepository.indexesPromise) {
            const collection = this.collection();
            InvoicesRepository.indexesPromise = Promise.all([
                collection.createIndex(
                    { number: 1 },
                    { unique: true, partialFilterExpression: { number: { $exists: true } }, name: "sales_invoices_number_unique" },
                ),
                collection.createIndex(
                    { activeOrderId: 1 },
                    { unique: true, partialFilterExpression: { activeOrderId: { $exists: true } }, name: "sales_invoices_active_order_unique" },
                ),
                collection.createIndex({ customerId: 1, createdAt: -1 }, { name: "sales_invoices_customer" }),
                collection.createIndex({ status: 1, issueDate: -1 }, { name: "sales_invoices_status_issue_date" }),
                collection.createIndex({ "source.orderId": 1 }, { name: "sales_invoices_order" }),
            ]).then(() => undefined).catch((error) => {
                InvoicesRepository.indexesPromise = undefined;
                throw error;
            });
        }
        return InvoicesRepository.indexesPromise;
    }

    async create(data: Omit<SalesInvoice, "_id">): Promise<SalesInvoice> {
        await this.ensureIndexes();
        const result = await this.collection().insertOne(data);
        return { _id: result.insertedId, ...data };
    }

    async findById(id: ObjectId, session?: ClientSession): Promise<SalesInvoice | null> {
        return this.collection().findOne({ _id: id }, { session });
    }

    async findActiveByOrderId(orderId: ObjectId): Promise<SalesInvoice | null> {
        await this.ensureIndexes();
        return this.collection().findOne({ activeOrderId: orderId });
    }

    async findAll(filters: InvoiceListFilters): Promise<{ items: SalesInvoice[]; total: number }> {
        await this.ensureIndexes();
        const query: Filter<SalesInvoice> = {};
        if (filters.status) query.status = filters.status;
        if (filters.paymentStatus) query.paymentStatus = filters.paymentStatus;
        if (filters.customerId) query.customerId = filters.customerId;
        if (filters.orderId) query["source.orderId"] = filters.orderId;
        if (filters.from || filters.to) {
            query.createdAt = {
                ...(filters.from ? { $gte: filters.from } : {}),
                ...(filters.to ? { $lte: filters.to } : {}),
            };
        }
        if (filters.search) {
            const pattern = new RegExp(escapeRegex(filters.search), "i");
            query.$or = [
                { number: pattern },
                { "customerSnapshot.displayName": pattern },
                { "customerSnapshot.email": pattern },
                { "source.orderNumber": pattern },
            ];
        }
        if (filters.overdue) {
            query.status = "ISSUED";
            query.paymentStatus = { $ne: "PAID" };
            query.dueDate = { $lt: startOfToday() };
        }

        const [items, total] = await Promise.all([
            this.collection()
                .find(query)
                .sort({ createdAt: -1 })
                .skip((filters.page - 1) * filters.limit)
                .limit(filters.limit)
                .toArray(),
            this.collection().countDocuments(query),
        ]);
        return { items, total };
    }

    /** Actualiza solo si el documento sigue en el estado esperado; evita carreras entre emisión, edición y anulación. */
    async updateIfStatus(
        id: ObjectId,
        expectedStatus: SalesInvoice["status"],
        set: Partial<SalesInvoice>,
        unset: Array<keyof SalesInvoice> = [],
        session?: ClientSession,
    ): Promise<SalesInvoice | null> {
        const update: Record<string, unknown> = { $set: { ...set, updatedAt: new Date() } };
        if (unset.length) {
            update.$unset = Object.fromEntries(unset.map((field) => [field, ""]));
        }
        const result = await this.collection().findOneAndUpdate(
            { _id: id, status: expectedStatus },
            update,
            { returnDocument: "after", session },
        );
        return result ?? null;
    }
}

/** Colombia (UTC-5, sin horario de verano). */
const BOGOTA_OFFSET_MS = 5 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Inicio del día actual en hora de Colombia, independiente de la zona horaria del servidor. */
export const startOfToday = (): Date => {
    const localNow = Date.now() - BOGOTA_OFFSET_MS;
    return new Date(Math.floor(localNow / DAY_MS) * DAY_MS + BOGOTA_OFFSET_MS);
};
