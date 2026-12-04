import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
    FinancialMovementRequest,
    FinancialMovementType,
} from '../../models/finance.model';
import { AdminFinanceService } from '../../services/admin-finance.service';

interface FinancialMovementDraft {
    type: FinancialMovementType;
    amount: number;
    transactionDate: string;
    category: string;
    description: string;
    paymentMethod: string;
    paymentReference: string;
}

@Component({
    selector: 'app-finance-movement-form',
    standalone: true,
    imports: [CommonModule, FormsModule, RouterLink],
    templateUrl: './finance-movement-form.html',
    styleUrl: './finance-movement-form.scss',
})
export class FinanceMovementFormComponent implements OnInit {
    readonly movementId: string | null;
    loading: boolean;
    saving = false;
    loadError = '';
    formError = '';
    draft = this.emptyDraft();

    constructor(
        private readonly route: ActivatedRoute,
        private readonly router: Router,
        private readonly financeService: AdminFinanceService,
        private readonly changeDetector: ChangeDetectorRef,
    ) {
        this.movementId = this.route.snapshot.paramMap.get('id');
        this.loading = Boolean(this.movementId);
    }

    get isEditing(): boolean {
        return Boolean(this.movementId);
    }

    ngOnInit(): void {
        if (!this.movementId) {
            return;
        }

        this.financeService.getMovement(this.movementId).subscribe({
            next: (movement) => {
                if (movement.status !== 'ACTIVE') {
                    this.loadError = 'Los movimientos anulados no se pueden editar.';
                    this.loading = false;
                    this.changeDetector.markForCheck();
                    return;
                }
                this.draft = {
                    type: movement.type,
                    amount: movement.amount,
                    transactionDate: this.toDateInputValue(movement.transactionDate),
                    category: movement.category,
                    description: movement.description,
                    paymentMethod: movement.paymentMethod ?? '',
                    paymentReference: movement.paymentReference ?? '',
                };
                this.loading = false;
                this.changeDetector.markForCheck();
            },
            error: (error: { error?: { message?: string } }) => {
                this.loadError = error.error?.message ?? 'No se pudo cargar el movimiento para editar.';
                this.loading = false;
                this.changeDetector.markForCheck();
            },
        });
    }

    saveMovement(): void {
        if (!this.isDraftValid()) {
            this.formError = 'Completa los campos obligatorios y verifica que el monto sea un entero positivo.';
            return;
        }

        const payload = this.toRequest();
        this.saving = true;
        this.formError = '';
        const request = this.movementId
            ? this.financeService.updateMovement(this.movementId, payload)
            : this.financeService.createMovement(payload);

        request.subscribe({
            next: () => {
                void this.router.navigate(['/admin/finance']);
            },
            error: (error: { error?: { message?: string } }) => {
                this.formError = error.error?.message
                    ?? 'No se pudo guardar el movimiento. Revisa los datos e inténtalo nuevamente.';
                this.saving = false;
                this.changeDetector.markForCheck();
            },
        });
    }

    private isDraftValid(): boolean {
        return Number.isSafeInteger(this.draft.amount)
            && this.draft.amount > 0
            && Boolean(this.draft.transactionDate)
            && Boolean(this.draft.category.trim())
            && Boolean(this.draft.description.trim());
    }

    private toRequest(): FinancialMovementRequest {
        return {
            type: this.draft.type,
            amount: Number(this.draft.amount),
            transactionDate: new Date(`${this.draft.transactionDate}T12:00:00`).toISOString(),
            category: this.draft.category.trim(),
            description: this.draft.description.trim(),
            ...(this.draft.paymentMethod.trim() ? { paymentMethod: this.draft.paymentMethod.trim() } : {}),
            ...(this.draft.paymentReference.trim() ? { paymentReference: this.draft.paymentReference.trim() } : {}),
        };
    }

    private toDateInputValue(value: string): string {
        const date = new Date(value);
        const offsetDate = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
        return offsetDate.toISOString().slice(0, 10);
    }

    private emptyDraft(): FinancialMovementDraft {
        const today = new Date();
        const localToday = new Date(today.getTime() - today.getTimezoneOffset() * 60_000);
        return {
            type: 'INCOME',
            amount: 1,
            transactionDate: localToday.toISOString().slice(0, 10),
            category: '',
            description: '',
            paymentMethod: '',
            paymentReference: '',
        };
    }
}
