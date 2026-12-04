import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { CustomerAdmin } from '../../../users/models/customer.model';
import { Order, OrderAddress, OrderAdminUpdateRequest } from '../../../../orders/models/order.model';
import { Product } from '../../../../shop/models/product.model';
import { AdminCustomerService } from '../../../users/services/admin-customer.service';
import { AdminProductService } from '../../../products/services/admin-product.service';
import { OrderService } from '../../../../orders/services/order.service';
import { AdminInvoiceService } from '../../../invoices/services/admin-invoice.service';

interface EditableOrderItem {
    productId: string;
    quantity: number;
    unitPrice: number;
    customizations: Array<{ name: string; value: number }>;
}

@Component({
    selector: 'app-order-editor-admin',
    standalone: true,
    imports: [CommonModule, FormsModule, RouterLink],
    templateUrl: './order-editor-admin.html',
    styleUrl: './order-editor-admin.scss',
})
export class OrderEditorAdminComponent implements OnInit {
    readonly statuses: Order['status'][] = [
        'PENDING_PAYMENT', 'CONFIRMED', 'IN_PRODUCTION', 'READY', 'DELIVERED', 'CANCELLED',
    ];
    order: Order | null = null;
    customers: CustomerAdmin[] = [];
    products: Product[] = [];
    customerId = '';
    address: OrderAddress = {
        firstName: '', lastName: '', email: '', street: '', city: '', state: '', country: '',
    };
    items: EditableOrderItem[] = [];
    status: Order['status'] = 'PENDING_PAYMENT';
    paymentStatus: Order['paymentStatus'] = 'PENDING';
    paymentMethod: NonNullable<Order['paymentMethod']> = 'WOMPI';
    amountDueNow = 0;
    saving = false;
    errorMessage = '';
    successMessage = '';

    constructor(
        private readonly route: ActivatedRoute,
        private readonly router: Router,
        private readonly customerService: AdminCustomerService,
        private readonly productService: AdminProductService,
        private readonly orderService: OrderService,
        private readonly invoiceService: AdminInvoiceService,
        private readonly changeDetector: ChangeDetectorRef,
    ) { }

    openingInvoice = false;

    /** La factura existe a partir de la confirmación del pedido. */
    get canInvoice(): boolean {
        return !!this.order && ['CONFIRMED', 'IN_PRODUCTION', 'READY', 'DELIVERED'].includes(this.order.status);
    }

    openInvoice(): void {
        if (!this.order || this.openingInvoice) return;
        this.openingInvoice = true;
        this.errorMessage = '';
        this.invoiceService.fromOrder(this.order._id).subscribe({
            next: (invoice) => void this.router.navigate(['/admin/invoices', invoice._id]),
            error: (error: { error?: { message?: string } }) => {
                this.openingInvoice = false;
                this.errorMessage = error.error?.message ?? 'No se pudo abrir la factura del pedido.';
                this.changeDetector.markForCheck();
            },
        });
    }

    ngOnInit(): void {
        const order = this.route.snapshot.data['order'] as Order | undefined;
        if (!order) {
            this.errorMessage = 'No se encontró el pedido solicitado.';
            return;
        }
        this.order = order;
        this.customerId = order.customerId;
        this.address = { ...order.address };
        this.items = order.items.map((item) => ({
            productId: item.productId,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            customizations: (item.customizations ?? []).map((customization) => ({ ...customization })),
        }));
        this.status = order.status;
        this.paymentStatus = order.paymentStatus;
        this.paymentMethod = order.paymentMethod ?? 'WOMPI';
        this.amountDueNow = order.amountDueNow ?? order.total;

        forkJoin({
            customers: this.customerService.getActiveCustomers(),
            products: this.productService.getProducts(),
        }).subscribe({
            next: ({ customers, products }) => {
                this.customers = customers.filter((customer) => Boolean(customer.userId));
                if (!this.customers.some((customer) => customer._id === order.customerId)) {
                    this.customers.unshift({
                        _id: order.customerId,
                        userId: order.userId,
                        firstName: order.address.firstName,
                        lastName: order.address.lastName,
                        email: order.address.email,
                        isActive: false,
                    });
                }
                this.products = products;
                this.changeDetector.markForCheck();
            },
            error: () => {
                this.errorMessage = 'No se pudieron cargar los clientes y productos para editar el pedido.';
                this.changeDetector.markForCheck();
            },
        });
    }

    get total(): number {
        return this.items.reduce((sum, item) => sum + this.lineTotal(item), 0);
    }

    lineTotal(item: EditableOrderItem): number {
        return item.quantity * item.unitPrice;
    }

    addItem(): void {
        const product = this.products.find((item) => item.isActive) ?? this.products[0];
        this.items.push({
            productId: product?._id ?? '',
            quantity: 1,
            unitPrice: product?.price ?? 0,
            customizations: [],
        });
    }

    removeItem(index: number): void {
        this.items.splice(index, 1);
    }

    selectProduct(item: EditableOrderItem, productId: string): void {
        const product = this.products.find((candidate) => candidate._id === productId);
        if (product) {
            item.unitPrice = product.price;
        }
    }

    addCustomization(item: EditableOrderItem): void {
        item.customizations.push({ name: '', value: 0 });
    }

    removeCustomization(item: EditableOrderItem, index: number): void {
        item.customizations.splice(index, 1);
    }

    selectCustomer(id: string): void {
        const customer = this.customers.find((item) => item._id === id);
        if (!customer) return;
        this.address = {
            ...this.address,
            firstName: customer.firstName,
            lastName: customer.lastName,
            email: customer.email,
            phone: customer.phone,
        };
        this.changeDetector.markForCheck();
    }

    statusLabel(value: Order['status']): string {
        const labels: Record<Order['status'], string> = {
            PENDING_PAYMENT: 'Pendiente de pago',
            CONFIRMED: 'Confirmado',
            IN_PRODUCTION: 'En producción',
            READY: 'Listo',
            DELIVERED: 'Entregado',
            CANCELLED: 'Cancelado',
        };
        return labels[value];
    }

    save(): void {
        if (!this.order || this.saving) return;
        const payload: OrderAdminUpdateRequest = {
            customerId: this.customerId,
            items: this.items.map((item) => ({
                productId: item.productId,
                quantity: Number(item.quantity),
                unitPrice: Number(item.unitPrice),
                customizations: item.customizations.map((customization) => ({
                    name: customization.name,
                    value: Number(customization.value),
                })),
            })),
            address: this.address,
            paymentMethod: this.paymentMethod,
            amountDueNow: Number(this.amountDueNow),
            status: this.status,
            paymentStatus: this.paymentStatus,
        };
        this.saving = true;
        this.errorMessage = '';
        this.successMessage = '';
        this.orderService.updateAdmin(this.order._id, payload).subscribe({
            next: () => {
                this.saving = false;
                this.successMessage = 'El pedido se actualizó correctamente.';
                this.changeDetector.markForCheck();
                void this.router.navigate(['/admin/orders']);
            },
            error: (error: { error?: { message?: string } }) => {
                this.saving = false;
                this.errorMessage = error.error?.message ?? 'No se pudo guardar el pedido. Revisa los datos e inténtalo nuevamente.';
                this.changeDetector.markForCheck();
            },
        });
    }
}
