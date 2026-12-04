import { ClientSession, ObjectId } from "mongodb";
import { getDb } from "../../../config/database";

export type AuditEntityType = "SALES_INVOICE";

export interface FinancialAuditEntry {
    _id?: ObjectId;
    entityType: AuditEntityType;
    entityId: ObjectId;
    action: string;
    /** Usuario que ejecutó la acción; ausente cuando la origina el sistema (p. ej. un webhook). */
    actorId?: ObjectId;
    data?: Record<string, unknown>;
    createdAt: Date;
}

/** Registro inmutable de las operaciones financieras. Solo se inserta, nunca se edita. */
export const recordAudit = async (
    entry: Omit<FinancialAuditEntry, "_id" | "createdAt">,
    session?: ClientSession,
): Promise<void> => {
    await getDb()
        .collection<FinancialAuditEntry>("financial_audit_log")
        .insertOne({ ...entry, createdAt: new Date() }, { session });
};
