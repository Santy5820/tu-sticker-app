import { ClientSession, Collection } from "mongodb";
import { getDb } from "../../config/database";
import { PendingRegistration } from "./pendingRegistration.model";

export class PendingRegistrationRepository {
    private static indexesPromise?: Promise<void>;

    private collection(): Collection<PendingRegistration> {
        return getDb().collection<PendingRegistration>("pending_registrations");
    }

    private ensureIndexes(): Promise<void> {
        if (!PendingRegistrationRepository.indexesPromise) {
            const collection = this.collection();
            PendingRegistrationRepository.indexesPromise = Promise.all([
                collection.createIndex({ email: 1 }, { unique: true, name: "pending_registrations_email_unique" }),
                collection.createIndex({ tokenHash: 1 }, { unique: true, name: "pending_registrations_token_unique" }),
                // MongoDB elimina automáticamente las solicitudes vencidas.
                collection.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0, name: "pending_registrations_ttl" }),
            ]).then(() => undefined).catch((error) => {
                PendingRegistrationRepository.indexesPromise = undefined;
                throw error;
            });
        }
        return PendingRegistrationRepository.indexesPromise;
    }

    async findByEmail(email: string): Promise<PendingRegistration | null> {
        await this.ensureIndexes();
        return this.collection().findOne({ email });
    }

    async findValidByTokenHash(tokenHash: string): Promise<PendingRegistration | null> {
        await this.ensureIndexes();
        return this.collection().findOne({ tokenHash, expiresAt: { $gt: new Date() } });
    }

    /** Crea o reemplaza la solicitud pendiente de un correo (una por correo). */
    async upsert(data: Omit<PendingRegistration, "_id" | "createdAt">): Promise<void> {
        await this.ensureIndexes();
        await this.collection().updateOne(
            { email: data.email },
            {
                $set: data,
                $setOnInsert: { createdAt: data.updatedAt },
            },
            { upsert: true },
        );
    }

    async deleteByEmail(email: string, session?: ClientSession): Promise<void> {
        await this.collection().deleteOne({ email }, { session });
    }
}
