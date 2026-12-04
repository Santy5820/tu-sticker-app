import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CartService } from '../../../cart/services/cart.service';
import { Order } from '../../models/order.model';
import { OrderService } from '../../services/order.service';

@Component({
    selector: 'app-orders-page',
    standalone: true,
    imports: [CommonModule],
    templateUrl: './orders-page.html',
    styleUrl: './orders-page.scss',
})
export class OrdersPageComponent implements OnInit {
    orders: Order[] = [];
    errorMessage = '';
    busyOrderId: string | null = null;

    constructor(
        private readonly orderService: OrderService,
        private readonly cartService: CartService,
        private readonly changeDetector: ChangeDetectorRef,
    ) { }

    ngOnInit(): void {
        this.orderService.list().subscribe({
            next: (orders) => {
                this.orders = orders;
                this.changeDetector.markForCheck();
            },
            error: () => {
                this.errorMessage = 'No se pudieron cargar tus pedidos. Intenta nuevamente.';
                this.changeDetector.markForCheck();
            },
        });
    }

    paymentMethodLabel(order: Order): string {
        return (order.paymentMethod ?? 'WOMPI') === 'WHATSAPP_DEPOSIT' ? 'Abono por WhatsApp' : 'Wompi';
    }

    continuePayment(order: Order): void {
        this.busyOrderId = order._id;
        this.errorMessage = '';
        this.cartService.createWompiCheckout(order._id).subscribe({
            next: ({ checkout }) => {
                const form = document.createElement('form');
                form.method = checkout.method;
                form.action = checkout.url;
                Object.entries(checkout.fields).forEach(([name, value]) => {
                    const input = document.createElement('input');
                    input.type = 'hidden';
                    input.name = name;
                    input.value = value;
                    form.appendChild(input);
                });
                document.body.appendChild(form);
                form.submit();
            },
            error: (error: { error?: { message?: string } }) => {
                this.errorMessage = error.error?.message ?? 'No se pudo iniciar el pago con Wompi.';
                this.busyOrderId = null;
                this.changeDetector.markForCheck();
            },
        });
    }
}
