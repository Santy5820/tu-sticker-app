import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
    FinancialMovement,
    FinancialMovementType,
} from '../../models/finance.model';
import { AdminFinanceService } from '../../services/admin-finance.service';

@Component({
    selector: 'app-finance-admin',
    standalone: true,
    imports: [CommonModule, FormsModule, RouterLink],
    templateUrl: './finance-admin.html',
    styleUrl: './finance-admin.scss',
})
export class FinanceAdminComponent implements OnInit {
    movements: FinancialMovement[] = [];
    loading = true;
    loadError = '';
    searchTerm = '';
    selectedType = 'all';
    selectedStatus = 'ACTIVE';
    selectedCategory = 'all';
    fromDate = '';
    toDate = '';
    selectedMonth = this.currentMonth();

    constructor(
        private readonly financeService: AdminFinanceService,
        private readonly changeDetector: ChangeDetectorRef,
    ) { }

    ngOnInit(): void {
        this.loadMovements();
    }

    get categories(): string[] {
        return [...new Set(this.movements.map((movement) => movement.category))].sort();
    }

    get monthlyActiveMovements(): FinancialMovement[] {
        return this.movements.filter((movement) =>
            movement.status === 'ACTIVE'
            && this.toDateInputValue(movement.transactionDate).slice(0, 7) === this.selectedMonth,
        );
    }

    get totalIncome(): number {
        return this.monthlyActiveMovements
            .filter((movement) => movement.type === 'INCOME')
            .reduce((total, movement) => total + movement.amount, 0);
    }

    get totalExpenses(): number {
        return this.monthlyActiveMovements
            .filter((movement) => movement.type === 'EXPENSE')
            .reduce((total, movement) => total + movement.amount, 0);
    }

    get balance(): number {
        return this.totalIncome - this.totalExpenses;
    }

    get filteredMovements(): FinancialMovement[] {
        const term = this.searchTerm.trim().toLocaleLowerCase();
        return this.movements.filter((movement) => {
            const matchesTerm = !term || [
                movement.description,
                movement.category,
                movement.paymentMethod ?? '',
                movement.paymentReference ?? '',
            ].some((value) => value.toLocaleLowerCase().includes(term));
            const matchesType = this.selectedType === 'all' || movement.type === this.selectedType;
            const matchesStatus = this.selectedStatus === 'all' || movement.status === this.selectedStatus;
            const matchesCategory = this.selectedCategory === 'all' || movement.category === this.selectedCategory;
            const date = new Date(movement.transactionDate).getTime();
            const matchesFrom = !this.fromDate || date >= new Date(`${this.fromDate}T00:00:00`).getTime();
            const matchesTo = !this.toDate || date <= new Date(`${this.toDate}T23:59:59.999`).getTime();
            return matchesTerm && matchesType && matchesStatus && matchesCategory && matchesFrom && matchesTo;
        });
    }

    voidMovement(movement: FinancialMovement): void {
        if (movement.status !== 'ACTIVE'
            || !window.confirm(`¿Anular el ${this.typeLabel(movement.type).toLocaleLowerCase()} "${movement.description}"? El registro se conservará en el historial.`)) {
            return;
        }

        this.financeService.voidMovement(movement._id).subscribe({
            next: () => this.loadMovements(),
            error: (error: { error?: { message?: string } }) => {
                this.loadError = error.error?.message ?? 'No se pudo anular el movimiento. Intenta nuevamente.';
                this.changeDetector.markForCheck();
            },
        });
    }

    loadMovements(): void {
        this.loading = true;
        this.loadError = '';
        this.financeService.getMovements().subscribe({
            next: (movements) => {
                this.movements = movements;
                this.loading = false;
                this.changeDetector.markForCheck();
            },
            error: (error: { error?: { message?: string } }) => {
                this.loadError = error.error?.message
                    ?? 'No se pudieron cargar los movimientos. Verifica tu sesión e inténtalo nuevamente.';
                this.loading = false;
                this.changeDetector.markForCheck();
            },
        });
    }

    typeLabel(type: FinancialMovementType): string {
        return type === 'INCOME' ? 'Ingreso' : 'Egreso';
    }

    private toDateInputValue(value: string): string {
        const date = new Date(value);
        const offsetDate = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
        return offsetDate.toISOString().slice(0, 10);
    }

    private currentMonth(): string {
        const today = new Date();
        const localToday = new Date(today.getTime() - today.getTimezoneOffset() * 60_000);
        return localToday.toISOString().slice(0, 7);
    }
}
