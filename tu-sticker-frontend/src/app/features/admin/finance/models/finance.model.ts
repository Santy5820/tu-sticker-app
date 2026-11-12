export type FinancialMovementType = 'INCOME' | 'EXPENSE';
export type FinancialMovementStatus = 'ACTIVE' | 'VOIDED';

export interface FinancialMovement {
    _id: string;
    type: FinancialMovementType;
    amount: number;
    transactionDate: string;
    category: string;
    description: string;
    paymentMethod?: string;
    paymentReference?: string;
    status: FinancialMovementStatus;
    createdBy: string;
    updatedBy: string;
    voidedBy?: string;
    voidedAt?: string;
    createdAt: string;
    updatedAt: string;
}

export interface FinancialMovementRequest {
    type: FinancialMovementType;
    amount: number;
    transactionDate: string;
    category: string;
    description: string;
    paymentMethod?: string;
    paymentReference?: string;
}

export interface FinancialMovementFilters {
    type?: FinancialMovementType;
    status?: FinancialMovementStatus;
    category?: string;
    from?: string;
    to?: string;
}
