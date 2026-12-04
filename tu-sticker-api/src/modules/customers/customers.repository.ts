import { ClientSession, Collection, ObjectId } from "mongodb";
import { getDb } from "../../config/database";
import { Customer } from "./customers.model";

export class CustomersRepository {
    private collection(): Collection<Customer> {
        return getDb().collection<Customer>("customers");
    }

    async create(data: Omit<Customer, "_id">, session?: ClientSession): Promise<Customer> {
        const now = new Date();
        const customer: Customer = {
            ...data,
            createdAt: data.createdAt ?? now,
            updatedAt: data.updatedAt ?? now,
        };

        const result = await this.collection().insertOne(customer, { session });
        return { ...customer, _id: result.insertedId };
    }

    async findAll(): Promise<Customer[]> {
        return this.collection().find({}).sort({ createdAt: -1 }).toArray();
    }

    async findByStatus(isActive: boolean): Promise<Customer[]> {
        return this.collection().find({ isActive }).sort({ createdAt: -1 }).toArray();
    }

    async findById(id: ObjectId): Promise<Customer | null> {
        return this.collection().findOne({ _id: id });
    }

    async findByUserId(userId: ObjectId): Promise<Customer | null> {
        return this.collection().findOne({ userId, isActive: true });
    }

    async findByEmail(email: string, includeInactive = false): Promise<Customer | null> {
        const normalizedEmail = email.trim().toLowerCase();
        const filter = includeInactive ? { email: normalizedEmail } : { email: normalizedEmail, isActive: true };
        return this.collection().findOne(filter);
    }

    /**
     * Vincula un usuario a un cliente activo solo si el cliente aún no tiene cuenta.
     * La condición en el filtro hace la operación atómica frente a registros concurrentes.
     */
    async linkUserIfUnlinked(id: ObjectId, userId: ObjectId, session?: ClientSession): Promise<boolean> {
        const result = await this.collection().updateOne(
            { _id: id, isActive: true, userId: { $exists: false } },
            { $set: { userId, updatedAt: new Date() } },
            { session }
        );
        return result.modifiedCount === 1;
    }

    async findLinkableByEmail(email: string, session?: ClientSession): Promise<Customer | null> {
        return this.collection().findOne(
            { email: email.trim().toLowerCase(), isActive: true, userId: { $exists: false } },
            { session, sort: { createdAt: 1 } }
        );
    }

    async update(id: ObjectId, changes: Partial<Customer>): Promise<Customer | null> {
        const result = await this.collection().findOneAndUpdate(
            { _id: id },
            { $set: { ...changes, updatedAt: new Date() } },
            { returnDocument: "after" }
        );
        return result ?? null;
    }

    async clearUserAssociation(id: ObjectId): Promise<void> {
        await this.collection().updateOne(
            { _id: id },
            { $unset: { userId: "" }, $set: { updatedAt: new Date() } }
        );
    }

    async delete(id: ObjectId): Promise<boolean> {
        const result = await this.collection().updateOne(
            { _id: id },
            { $set: { isActive: false, updatedAt: new Date() } }
        );
        return result.matchedCount === 1;
    }
}
