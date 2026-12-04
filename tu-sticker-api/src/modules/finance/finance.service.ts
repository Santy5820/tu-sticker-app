import { ObjectId } from "mongodb";
import { BadRequestError, NotFoundError } from "../../shared/errors/AppError";
import {
    FinancialMovement,
    FinancialMovementFilters,
    FinancialMovementInput,
    FinancialMovementStatus,
    FinancialMovementType,
} from "./finance.model";
import { FinanceRepository } from "./finance.repository";

const movementTypes: FinancialMovementType[] = ["INCOME", "EXPENSE"];
const movementStatuses: FinancialMovementStatus[] = ["ACTIVE", "VOIDED"];

export class FinanceService {
    private readonly financeRepository = new FinanceRepository();

    async create(data: FinancialMovementInput, userId: string): Promise<FinancialMovement> {
        const now = new Date();
        return this.financeRepository.create({
            type: this.requireType(data.type),
            amount: this.requireAmount(data.amount),
            transactionDate: this.requireDate(data.transactionDate),
            category: this.requireString(data.category, "category", 100),
            description: this.requireString(data.description, "description", 1000),
            paymentMethod: this.optionalString(data.paymentMethod, "paymentMethod", 100),
            paymentReference: this.optionalString(data.paymentReference, "paymentReference", 150),
            status: "ACTIVE",
            createdBy: userId,
            updatedBy: userId,
            createdAt: now,
            updatedAt: now,
        });
    }

    async findAll(query: Record<string, unknown>): Promise<FinancialMovement[]> {
        return this.financeRepository.findAll(this.parseFilters(query));
    }

    async findById(id: string): Promise<FinancialMovement> {
        const movement = await this.financeRepository.findById(this.toObjectId(id));
        if (!movement) {
            throw new NotFoundError("Movimiento financiero no encontrado");
        }
        return movement;
    }

    async update(
        id: string,
        data: FinancialMovementInput,
        userId: string,
    ): Promise<FinancialMovement> {
        const objectId = this.toObjectId(id);
        const existing = await this.financeRepository.findById(objectId);
        if (!existing) {
            throw new NotFoundError("Movimiento financiero no encontrado");
        }
        if (existing.status !== "ACTIVE") {
            throw new BadRequestError("No se puede editar un movimiento anulado");
        }

        const changes: Partial<FinancialMovement> = {};
        if (data.type !== undefined) changes.type = this.requireType(data.type);
        if (data.amount !== undefined) changes.amount = this.requireAmount(data.amount);
        if (data.transactionDate !== undefined) changes.transactionDate = this.requireDate(data.transactionDate);
        if (data.category !== undefined) {
            changes.category = this.requireString(data.category, "category", 100);
        }
        if (data.description !== undefined) {
            changes.description = this.requireString(data.description, "description", 1000);
        }
        if (data.paymentMethod !== undefined) {
            changes.paymentMethod = this.optionalString(data.paymentMethod, "paymentMethod", 100);
        }
        if (data.paymentReference !== undefined) {
            changes.paymentReference = this.optionalString(data.paymentReference, "paymentReference", 150);
        }
        if (Object.keys(changes).length === 0) {
            throw new BadRequestError("No se enviaron campos para actualizar");
        }

        changes.updatedBy = userId;
        changes.updatedAt = new Date();
        const updated = await this.financeRepository.update(objectId, changes);
        if (!updated) {
            throw new NotFoundError("El movimiento financiero ya no está disponible para editar");
        }
        return updated;
    }

    async void(id: string, userId: string): Promise<void> {
        const objectId = this.toObjectId(id);
        const movement = await this.financeRepository.findById(objectId);
        if (!movement) {
            throw new NotFoundError("Movimiento financiero no encontrado");
        }
        if (movement.status === "VOIDED") {
            throw new BadRequestError("El movimiento financiero ya está anulado");
        }

        const voided = await this.financeRepository.void(objectId, userId);
        if (!voided) {
            throw new NotFoundError("El movimiento financiero ya no está disponible para anular");
        }
    }

    private parseFilters(query: Record<string, unknown>): FinancialMovementFilters {
        const filters: FinancialMovementFilters = {};
        if (query["type"] !== undefined) filters.type = this.requireType(query["type"]);
        if (query["status"] !== undefined) filters.status = this.requireStatus(query["status"]);
        if (query["category"] !== undefined) {
            filters.category = this.requireString(query["category"], "category", 100);
        }
        if (query["from"] !== undefined) filters.from = this.requireDate(query["from"], "from");
        if (query["to"] !== undefined) filters.to = this.requireDate(query["to"], "to");
        if (filters.from && filters.to && filters.from > filters.to) {
            throw new BadRequestError("'from' no puede ser posterior a 'to'");
        }
        return filters;
    }

    private requireType(value: unknown): FinancialMovementType {
        if (typeof value !== "string" || !movementTypes.includes(value as FinancialMovementType)) {
            throw new BadRequestError("El tipo debe ser INCOME o EXPENSE");
        }
        return value as FinancialMovementType;
    }

    private requireStatus(value: unknown): FinancialMovementStatus {
        if (typeof value !== "string" || !movementStatuses.includes(value as FinancialMovementStatus)) {
            throw new BadRequestError("El estado debe ser ACTIVE o VOIDED");
        }
        return value as FinancialMovementStatus;
    }

    private requireAmount(value: unknown): number {
        if (typeof value !== "number" || !Number.isSafeInteger(value) || value <= 0) {
            throw new BadRequestError("El monto debe ser un número entero positivo en pesos colombianos");
        }
        return value;
    }

    private requireDate(value: unknown, field = "transactionDate"): Date {
        if (typeof value !== "string" || value.trim() === "") {
            throw new BadRequestError(`El campo '${field}' debe ser una fecha ISO 8601 válida`);
        }
        const date = new Date(value);
        if (Number.isNaN(date.getTime())) {
            throw new BadRequestError(`El campo '${field}' debe ser una fecha ISO 8601 válida`);
        }
        return date;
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

    private toObjectId(id: string): ObjectId {
        if (!ObjectId.isValid(id)) {
            throw new BadRequestError(`Identificador inválido: ${id}`);
        }
        return new ObjectId(id);
    }
}
