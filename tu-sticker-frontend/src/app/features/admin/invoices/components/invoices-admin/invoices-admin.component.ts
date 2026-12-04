import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
    InvoicePaymentStatus,
    InvoiceStatus,
    SalesInvoice,
    invoiceStatusLabels,
    paymentStatusLabels,
    paymentTermLabel,
} from '../../models/invoice.model';
import { AdminInvoiceService } from '../../services/admin-invoice.service';

@Component({
    selector: 'app-invoices-admin',
    standalone: true,
    imports: [CommonModule, FormsModule, RouterLink],
    templateUrl: './invoices-admin.html',
    styleUrls: ['../../../finance/components/finance-admin/finance-admin.scss', './invoices-admin.scss'],
})
export class InvoicesAdminComponent implements OnInit {
    invoices: SalesInvoice[] = [];
    total = 0;
    page = 1;
    readonly limit = 50;
    loading = true;
    loadError = '';

    search = '';
    status: InvoiceStatus | '' = '';
    paymentStatus: InvoicePaymentStatus | '' = '';
    overdue = false;

    readonly statusLabels = invoiceStatusLabels;
    readonly paymentLabels = paymentStatusLabels;
    readonly termLabel = paymentTermLabel;

    private searchTimer?: ReturnType<typeof setTimeout>;

    constructor(
        private readonly invoiceService: AdminInvoiceService,
        private readonly changeDetector: ChangeDetectorRef,
    ) { }

    ngOnInit(): void {
        this.load();
    }

    get totalPages(): number {
        return Math.max(1, Math.ceil(this.total / this.limit));
    }

    /** Totales de la página actual (solo facturas emitidas). */
    get issuedTotal(): number {
        return this.invoices.filter((invoice) => invoice.status === 'ISSUED')
            .reduce((sum, invoice) => sum + invoice.totals.total, 0);
    }

    get pendingBalance(): number {
        return this.invoices.reduce((sum, invoice) => sum + invoice.balance, 0);
    }

    get draftCount(): number {
        return this.invoices.filter((invoice) => invoice.status === 'DRAFT').length;
    }

    onSearchChange(): void {
        clearTimeout(this.searchTimer);
        this.searchTimer = setTimeout(() => this.applyFilters(), 350);
    }

    applyFilters(): void {
        this.page = 1;
        this.load();
    }

    goToPage(page: number): void {
        if (page < 1 || page > this.totalPages || page === this.page) {
            return;
        }
        this.page = page;
        this.load();
    }

    load(): void {
        this.loading = true;
        this.loadError = '';
        this.invoiceService.getInvoices({
            search: this.search,
            status: this.status,
            paymentStatus: this.paymentStatus,
            overdue: this.overdue,
            page: this.page,
            limit: this.limit,
        }).subscribe({
            next: (result) => {
                this.invoices = result.items;
                this.total = result.total;
                this.loading = false;
                this.changeDetector.markForCheck();
            },
            error: (error: { error?: { message?: string } }) => {
                this.loading = false;
                this.loadError = error.error?.message ?? 'No se pudieron cargar las facturas.';
                this.changeDetector.markForCheck();
            },
        });
    }
}
