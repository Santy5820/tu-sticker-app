import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Order } from '../../../../orders/models/order.model';
import { OrderService } from '../../../../orders/services/order.service';

type AdminOrderStatus = Order['status'] | '';

@Component({
    selector: 'app-orders-admin',
    standalone: true,
    imports: [CommonModule, FormsModule, RouterLink],
    templateUrl: './orders-admin.html',
    styleUrl: './orders-admin.scss',
})
export class OrdersAdminComponent implements OnInit {
    readonly statuses: Order['status'][] = [
        'PENDING_PAYMENT',
        'CONFIRMED',
        'IN_PRODUCTION',
        'READY',
        'DELIVERED',
        'CANCELLED',
    ];
    filters: {
        name: string;
        month: string;
        from: string;
        to: string;
        status: AdminOrderStatus;
    } = this.emptyFilters();
    orders: Order[] = [];
    loading = false;
    errorMessage = '';

    constructor(
        private readonly orderService: OrderService,
        private readonly changeDetector: ChangeDetectorRef,
    ) { }

    ngOnInit(): void {
        this.loadOrders();
    }

    applyFilters(): void {
        this.loadOrders();
    }

    clearFilters(): void {
        this.filters = this.emptyFilters();
        this.loadOrders();
    }

    customerName(order: Order): string {
        return `${order.address.firstName} ${order.address.lastName}`.trim() || 'Cliente sin nombre';
    }

    itemCount(order: Order): number {
        return order.items.reduce((total, item) => total + item.quantity, 0);
    }

    statusLabel(status: Order['status']): string {
        const labels: Record<Order['status'], string> = {
            PENDING_PAYMENT: 'Pendiente de pago',
            CONFIRMED: 'Confirmado',
            IN_PRODUCTION: 'En producción',
            READY: 'Listo',
            DELIVERED: 'Entregado',
            CANCELLED: 'Cancelado',
        };
        return labels[status];
    }

    paymentStatusLabel(status: Order['paymentStatus']): string {
        const labels: Record<Order['paymentStatus'], string> = {
            PENDING: 'Pendiente',
            PAID: 'Pagado',
            CANCELLED: 'Cancelado',
        };
        return labels[status];
    }

    private emptyFilters(): {
        name: string;
        month: string;
        from: string;
        to: string;
        status: AdminOrderStatus;
    } {
        return { name: '', month: '', from: '', to: '', status: '' };
    }

    private loadOrders(): void {
        this.loading = true;
        this.errorMessage = '';
        this.orderService.listAdmin(this.filters).subscribe({
            next: (orders) => {
                this.orders = orders;
                this.loading = false;
                this.changeDetector.markForCheck();
            },
            error: (error: { error?: { message?: string } }) => {
                this.orders = [];
                this.loading = false;
                this.errorMessage = error.error?.message ?? 'No se pudieron cargar los pedidos. Intenta nuevamente.';
                this.changeDetector.markForCheck();
            },
        });
    }
}
