import { Collection, Filter, ObjectId } from "mongodb";
import { getDb } from "../../config/database";
import { FinancialMovement, FinancialMovementFilters } from "./finance.model";

export class FinanceRepository {
    private collection(): Collection<FinancialMovement> {
        return getDb().collection<FinancialMovement>("financial_movements");
    }

    async create(data: Omit<FinancialMovement, "_id">): Promise<FinancialMovement> {
        await this.ensureIndexes();
        const result = await this.collection().insertOne(data);
        return { _id: result.insertedId, ...data };
    }

    async findAll(filters: FinancialMovementFilters): Promise<FinancialMovement[]> {
        await this.ensureIndexes();
        const query: Filter<FinancialMovement> = {};

        if (filters.type) query.type = filters.type;
        if (filters.status) query.status = filters.status;
        if (filters.category) query.category = filters.category;
        if (filters.from || filters.to) {
            query.transactionDate = {
                ...(filters.from ? { $gte: filters.from } : {}),
                ...(filters.to ? { $lte: filters.to } : {}),
            };
        }

        return this.collection().find(query).sort({ transactionDate: -1, createdAt: -1 }).toArray();
    }

    async findById(id: ObjectId): Promise<FinancialMovement | null> {
        return this.collection().findOne({ _id: id });
    }

    async update(id: ObjectId, changes: Partial<FinancialMovement>): Promise<FinancialMovement | null> {
        const result = await this.collection().findOneAndUpdate(
            { _id: id, status: "ACTIVE" },
            { $set: changes },
            { returnDocument: "after" },
        );
        return result ?? null;
    }

    async void(id: ObjectId, userId: string): Promise<boolean> {
        const now = new Date();
        const result = await this.collection().updateOne(
            { _id: id, status: "ACTIVE" },
            { $set: { status: "VOIDED", voidedBy: userId, voidedAt: now, updatedBy: userId, updatedAt: now } },
        );
        return result.modifiedCount === 1;
    }

    private async ensureIndexes(): Promise<void> {
        await this.collection().createIndex(
            { transactionDate: -1, createdAt: -1 },
            { name: "financial_movements_date_created" },
        );
        await this.collection().createIndex(
            { status: 1, category: 1, type: 1, transactionDate: -1 },
            { name: "financial_movements_filters" },
        );
    }
}
