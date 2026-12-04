import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Observable } from 'rxjs';
import { CustomerAdmin } from '../../../users/models/customer.model';
import { AdminCustomerService } from '../../../users/services/admin-customer.service';
import {
    InvoiceLineRequest,
    SalesInvoice,
    invoiceStatusLabels,
    paymentStatusLabels,
    paymentTermLabel,
} from '../../models/invoice.model';
import { AdminInvoiceService } from '../../services/admin-invoice.service';

/** Datos del emisor que aparecen en el documento impreso. */
const ISSUER = {
    name: 'Tu Stickerr',
    legalNotice: 'Documento interno de venta. No constituye factura electrónica de venta.',
};

const COMMON_TERMS = [0, 8, 15, 30, 45, 60];

@Component({
    selector: 'app-invoice-editor-admin',
    standalone: true,
    imports: [CommonModule, FormsModule, RouterLink],
    templateUrl: './invoice-editor-admin.html',
    styleUrls: ['../../../finance/components/finance-admin/finance-admin.scss', '../invoices-admin/invoices-admin.scss', './invoice-editor-admin.scss'],
})
export class InvoiceEditorAdminComponent implements OnInit {
    invoice: SalesInvoice | null = null;
    isNew = false;
    loading = true;
    saving = false;
    errorMessage = '';
    successMessage = '';

    customers: CustomerAdmin[] = [];
    customerId = '';
    lines: InvoiceLineRequest[] = [];
    paymentTermDays = 0;
    notes = '';
    dirty = false;

    readonly issuer = ISSUER;
    readonly statusLabels = invoiceStatusLabels;
    readonly paymentLabels = paymentStatusLabels;
    readonly termLabel = paymentTermLabel;

    constructor(
        private readonly route: ActivatedRoute,
        private readonly router: Router,
        private readonly invoiceService: AdminInvoiceService,
        private readonly customerService: AdminCustomerService,
        private readonly changeDetector: ChangeDetectorRef,
    ) { }

    get isDraft(): boolean {
        return this.isNew || this.invoice?.status === 'DRAFT';
    }

    get canEditCustomer(): boolean {
        return this.isNew || (this.invoice?.status === 'DRAFT' && this.invoice.source.type === 'MANUAL');
    }

    get termOptions(): number[] {
        return [...new Set([...COMMON_TERMS, this.paymentTermDays])].sort((a, b) => a - b);
    }

    get subtotal(): number {
        return this.lines.reduce((sum, line) => sum + this.safeInt(line.quantity) * this.safeInt(line.unitPrice), 0);
    }

    get discountTotal(): number {
        return this.lines.reduce((sum, line) => sum + this.safeInt(line.discount), 0);
    }

    get total(): number {
        return this.subtotal - this.discountTotal;
    }

    ngOnInit(): void {
        const id = this.route.snapshot.paramMap.get('id');
        this.isNew = !id || id === 'new';
        this.customerService.getActiveCustomers().subscribe({
            next: (customers) => {
                this.customers = customers;
                this.changeDetector.markForCheck();
            },
        });

        if (this.isNew) {
            this.lines = [this.emptyLine()];
            this.loading = false;
            return;
        }
        this.invoiceService.getInvoice(id as string).subscribe({
            next: (invoice) => this.setInvoice(invoice),
            error: (error) => this.fail(error, 'No se pudo cargar la factura.'),
        });
    }

    lineTotal(line: InvoiceLineRequest): number {
        return this.safeInt(line.quantity) * this.safeInt(line.unitPrice) - this.safeInt(line.discount);
    }

    addLine(): void {
        this.lines = [...this.lines, this.emptyLine()];
        this.markDirty();
    }

    removeLine(index: number): void {
        this.lines = this.lines.filter((_, lineIndex) => lineIndex !== index);
        this.markDirty();
    }

    markDirty(): void {
        this.dirty = true;
        this.successMessage = '';
    }

    save(): void {
        if (!this.validate()) {
            return;
        }
        const request = {
            ...(this.canEditCustomer ? { customerId: this.customerId } : {}),
            lines: this.lines.map((line) => ({
                ...(line.productId ? { productId: line.productId } : {}),
                description: line.description.trim(),
                quantity: this.safeInt(line.quantity),
                unitPrice: this.safeInt(line.unitPrice),
                discount: this.safeInt(line.discount),
            })),
            notes: this.notes.trim(),
            paymentTermDays: this.paymentTermDays,
        };

        const request$: Observable<SalesInvoice> = this.isNew
            ? this.invoiceService.createManual(request)
            : this.invoiceService.updateDraft(this.invoice!._id, request);
        this.run(request$, this.isNew ? 'Borrador creado.' : 'Borrador guardado.', (invoice) => {
            if (this.isNew) {
                this.router.navigate(['/admin/invoices', invoice._id], { replaceUrl: true });
            }
        });
    }

    issue(): void {
        if (!this.invoice || this.dirty) {
            this.errorMessage = 'Guarda los cambios del borrador antes de emitir.';
            return;
        }
        const message = `¿Emitir esta factura por ${this.formatMoney(this.invoice.totals.total)}? `
            + 'Se le asignará un número consecutivo y ya no podrá editarse.';
        if (!window.confirm(message)) {
            return;
        }
        this.run(this.invoiceService.issue(this.invoice._id), 'Factura emitida.');
    }

    voidInvoice(): void {
        if (!this.invoice) {
            return;
        }
        const label = this.invoice.status === 'DRAFT' ? 'descartar este borrador' : `anular la factura ${this.invoice.number}`;
        const reason = window.prompt(`Indica el motivo para ${label}:`)?.trim();
        if (!reason) {
            return;
        }
        this.run(this.invoiceService.void(this.invoice._id, reason), 'Factura anulada.');
    }

    print(): void {
        document.body.classList.add('printing-document');
        window.addEventListener('afterprint', () => document.body.classList.remove('printing-document'), { once: true });
        window.print();
    }

    private run(request$: Observable<SalesInvoice>, success: string, after?: (invoice: SalesInvoice) => void): void {
        this.saving = true;
        this.errorMessage = '';
        this.successMessage = '';
        request$.subscribe({
            next: (invoice) => {
                this.saving = false;
                this.isNew = false;
                this.setInvoice(invoice);
                this.successMessage = success;
                after?.(invoice);
                this.changeDetector.markForCheck();
            },
            error: (error) => {
                this.saving = false;
                this.fail(error, 'No se pudo completar la operación.');
            },
        });
    }

    private setInvoice(invoice: SalesInvoice): void {
        this.invoice = invoice;
        this.customerId = invoice.customerId;
        this.lines = invoice.lines.map((line) => ({
            productId: line.productId,
            description: line.description,
            quantity: line.quantity,
            unitPrice: line.unitPrice,
            discount: line.discount,
        }));
        this.paymentTermDays = invoice.paymentTermDays;
        this.notes = invoice.notes ?? '';
        this.dirty = false;
        this.loading = false;
        this.changeDetector.markForCheck();
    }

    private validate(): boolean {
        if (this.canEditCustomer && !this.customerId) {
            this.errorMessage = 'Selecciona un cliente.';
            return false;
        }
        if (!this.lines.length) {
            this.errorMessage = 'Agrega al menos una línea.';
            return false;
        }
        const invalid = this.lines.findIndex((line) =>
            !line.description.trim()
            || !Number.isInteger(line.quantity) || line.quantity < 1
            || !Number.isInteger(line.unitPrice) || line.unitPrice < 0
            || !Number.isInteger(line.discount) || line.discount < 0
            || this.lineTotal(line) < 0);
        if (invalid >= 0) {
            this.errorMessage = `Revisa la línea ${invalid + 1}: descripción obligatoria, cantidad mínima 1, `
                + 'valores enteros sin decimales y descuento menor o igual al valor de la línea.';
            return false;
        }
        return true;
    }

    private fail(error: { error?: { message?: string } }, fallback: string): void {
        this.loading = false;
        this.errorMessage = error.error?.message ?? fallback;
        this.changeDetector.markForCheck();
    }

    private emptyLine(): InvoiceLineRequest {
        return { description: '', quantity: 1, unitPrice: 0, discount: 0 };
    }

    private safeInt(value: unknown): number {
        return typeof value === 'number' && Number.isFinite(value) ? value : 0;
    }

    private formatMoney(value: number): string {
        return new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(value);
    }
}
