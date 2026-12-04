import { ClientSession } from "mongodb";
import { getDb } from "../../../config/database";

interface FinancialSequence {
    _id: string;
    value: number;
    updatedAt: Date;
}

/** Prefijos de los documentos internos. No son numeraciones autorizadas por la DIAN. */
export const SEQUENCE_PREFIXES = {
    SALES_INVOICE: "DV",
    CUSTOMER_PAYMENT: "RC",
} as const;

export type SequenceKey = keyof typeof SEQUENCE_PREFIXES;

/**
 * Obtiene el siguiente consecutivo de forma atómica. Debe ejecutarse dentro de la
 * misma transacción que guarda el documento: si la transacción se aborta, el
 * incremento también se revierte y la numeración no queda con huecos.
 */
export const nextSequence = async (
    key: SequenceKey,
    session: ClientSession,
): Promise<{ sequence: number; number: string }> => {
    const result = await getDb()
        .collection<FinancialSequence>("financial_sequences")
        .findOneAndUpdate(
            { _id: key },
            { $inc: { value: 1 }, $set: { updatedAt: new Date() } },
            { upsert: true, returnDocument: "after", session },
        );
    const sequence = result?.value ?? 1;
    return { sequence, number: `${SEQUENCE_PREFIXES[key]}-${String(sequence).padStart(6, "0")}` };
};
