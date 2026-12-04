import { ObjectId } from "mongodb";

export type FinancialMovementType = "INCOME" | "EXPENSE";
export type FinancialMovementStatus = "ACTIVE" | "VOIDED";

export interface FinancialMovement {
    _id?: ObjectId;
    type: FinancialMovementType;
    amount: number;
    transactionDate: Date;
    category: string;
    description: string;
    paymentMethod?: string;
    paymentReference?: string;
    status: FinancialMovementStatus;
    createdBy: string;
    updatedBy: string;
    voidedBy?: string;
    voidedAt?: Date;
    createdAt: Date;
    updatedAt: Date;
}

export interface FinancialMovementInput {
    type?: unknown;
    amount?: unknown;
    transactionDate?: unknown;
    category?: unknown;
    description?: unknown;
    paymentMethod?: unknown;
    paymentReference?: unknown;
}

export interface FinancialMovementFilters {
    type?: FinancialMovementType;
    status?: FinancialMovementStatus;
    category?: string;
    from?: Date;
    to?: Date;
}
