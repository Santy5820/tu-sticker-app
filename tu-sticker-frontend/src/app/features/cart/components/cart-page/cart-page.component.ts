import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { of, switchMap } from 'rxjs';
import { Cart, CartItem, PaymentAvailability } from '../../models/cart.model';
import { CustomerAddress, CustomerProfile } from '../../../customers/models/customer.model';
import { OrderPaymentMethod } from '../../../orders/models/order.model';
import { AuthService } from '../../../auth/services/auth.service';
import { CartService } from '../../services/cart.service';
import { CustomerService } from '../../../customers/services/customer.service';
import { OrderService } from '../../../orders/services/order.service';

@Component({
    selector: 'app-cart-page',
    standalone: true,
    imports: [CommonModule, FormsModule, RouterLink],
    templateUrl: './cart-page.html',
    styleUrl: './cart-page.scss',
})
export class CartPageComponent implements OnInit {
    cart: Cart | null = null;
    availability: PaymentAvailability | null = null;
    address = { street: '', city: '', state: '', postalCode: '', country: 'Colombia' };
    savedAddresses: CustomerAddress[] = [];
    selectedAddressIndex: number | null = null;
    paymentMethod: OrderPaymentMethod = 'WOMPI';
    saveAddress = false;
    cartLoading = true;
    availabilityLoading = true;
    addressesLoading = false;
    checkoutBusy = false;
    loadError = '';
    addressError = '';
    availabilityError = '';
    successMessage = '';
    busyItemId: string | null = null;

    constructor(
        private readonly cartService: CartService,
        private readonly customerService: CustomerService,
        private readonly orderService: OrderService,
        private readonly router: Router,
        public readonly authService: AuthService,
        private readonly changeDetector: ChangeDetectorRef,
    ) { }

    ngOnInit(): void {
        this.loadCart();
        if (this.authService.hasRole('CUSTOMER')) {
            this.loadCustomerAddresses();
        }
        this.cartService.getPaymentAvailability().subscribe({
            next: (availability) => {
                this.availability = availability;
                this.paymentMethod = availability.wompi ? 'WOMPI' : 'WHATSAPP_DEPOSIT';
                this.availabilityLoading = false;
                this.changeDetector.markForCheck();
            },
            error: () => {
                this.availabilityError = 'No se pudieron consultar los métodos de pago. Intenta recargar la página.';
                this.availabilityLoading = false;
                this.changeDetector.markForCheck();
            },
        });
    }

    get itemCount(): number {
        return this.cart?.items.reduce((sum, item) => sum + item.quantity, 0) ?? 0;
    }

    itemId(item: CartItem): string {
        return item.lineId ?? item.productId;
    }

    get depositAmount(): number {
        return Math.ceil((this.cart?.total ?? 0) / 2);
    }

    get canCheckout(): boolean {
        if (!this.cart?.items.length || !this.availability || this.availabilityError) return false;
        return this.paymentMethod === 'WOMPI' ? this.availability.wompi : this.availability.whatsappDeposit;
    }

    selectAddress(index: number): void {
        if (index < 0) {
            this.selectedAddressIndex = null;
            this.address = { street: '', city: '', state: '', postalCode: '', country: 'Colombia' };
            this.saveAddress = false;
            return;
        }
        if (!this.savedAddresses[index]) return;
        this.selectedAddressIndex = index;
        this.saveAddress = false;
    }

    private loadCustomerAddresses(): void {
        this.addressesLoading = true;
        this.customerService.getMe().subscribe({
            next: (customer: CustomerProfile) => {
                this.savedAddresses = customer.addresses ?? [];
                const defaultIndex = this.savedAddresses.findIndex((savedAddress) => savedAddress.isDefault);
                const initialIndex = defaultIndex >= 0 ? defaultIndex : this.savedAddresses.length ? 0 : -1;
                if (initialIndex >= 0) {
                    this.selectAddress(initialIndex);
                } else {
                    this.selectedAddressIndex = null;
                }
                this.addressesLoading = false;
                this.changeDetector.markForCheck();
            },
            error: () => {
                this.addressError = 'No se pudieron cargar tus direcciones guardadas. Puedes ingresar una nueva dirección para continuar.';
                this.addressesLoading = false;
                this.changeDetector.markForCheck();
            },
        });
    }

    changeQuantity(item: CartItem, quantity: number): void {
        const itemId = this.itemId(item);
        this.busyItemId = itemId;
        this.loadError = '';
        this.cartService.updateItem(itemId, quantity).subscribe({
            next: (cart) => {
                this.cart = cart;
                this.busyItemId = null;
                this.changeDetector.markForCheck();
            },
            error: () => {
                this.loadError = 'No se pudo actualizar la cantidad. Verifica el inventario disponible e intenta de nuevo.';
                this.busyItemId = null;
                this.changeDetector.markForCheck();
            },
        });
    }

    removeItem(item: CartItem): void {
        const itemId = this.itemId(item);
        this.busyItemId = itemId;
        this.loadError = '';
        this.cartService.removeItem(itemId).subscribe({
            next: (cart) => {
                this.cart = cart;
                this.busyItemId = null;
                this.changeDetector.markForCheck();
            },
            error: () => {
                this.loadError = 'No se pudo quitar el producto del carrito.';
                this.busyItemId = null;
                this.changeDetector.markForCheck();
            },
        });
    }

    checkout(): void {
        if (!this.authService.hasRole('CUSTOMER')) {
            if (!this.authService.isAuthenticated()) {
            void this.router.navigate(['/register'], { queryParams: { returnUrl: '/cart' } });
            }
            return;
        }
        if (!this.cart?.items.length || !this.canCheckout) return;

        this.checkoutBusy = true;
        this.loadError = '';
        this.successMessage = '';
        this.orderService.create({
            ...(this.selectedAddressIndex !== null
                ? { addressIndex: this.selectedAddressIndex }
                : {
                    address: {
                        street: this.address.street,
                        city: this.address.city,
                        state: this.address.state,
                        postalCode: this.address.postalCode || undefined,
                        country: this.address.country,
                    },
                    saveAddress: this.saveAddress,
                }),
            paymentMethod: this.paymentMethod,
        }).subscribe({
            next: (order) => {
                if (this.paymentMethod === 'WHATSAPP_DEPOSIT') {
                    this.redirectToWhatsApp(order.orderNumber, order.amountDueNow ?? Math.ceil(order.total / 2), order.total);
                    return;
                }
                this.cartService.createWompiCheckout(order._id).subscribe({
                    next: (response) => this.redirectToWompi(response.checkout),
                    error: () => {
                        this.checkoutBusy = false;
                        this.cart = { ...this.cart!, items: [], subtotal: 0, total: 0 };
                        this.loadError = `El pedido ${order.orderNumber} fue creado, pero no se pudo iniciar el pago con Wompi. Consulta tus pedidos o contacta a un asesor.`;
                        this.changeDetector.markForCheck();
                    },
                });
            },
            error: (error: { error?: { message?: string } }) => {
                this.loadError = error.error?.message ?? 'No se pudo crear el pedido. Verifica la dirección y el carrito.';
                this.checkoutBusy = false;
                this.changeDetector.markForCheck();
            },
        });
    }

    logoutForCheckout(): void {
        this.authService.logout();
        void this.router.navigate(['/login'], { queryParams: { returnUrl: '/cart' } });
    }

    private loadCart(): void {
        this.cartLoading = true;
        this.loadError = '';
        const recoverGuestCart = this.authService.hasRole('CUSTOMER')
            ? this.cartService.claimGuestCartIfPresent()
            : of(null);
        recoverGuestCart.pipe(
            switchMap((claimedCart) => claimedCart ? of(claimedCart) : this.cartService.getCart()),
        ).subscribe({
            next: (cart) => {
                this.cart = cart;
                this.cartLoading = false;
                this.changeDetector.markForCheck();
            },
            error: (error: { error?: { message?: string } }) => {
                this.loadError = error.error?.message
                    ? `No se pudo recuperar el carrito: ${error.error.message}`
                    : 'No se pudo cargar el carrito. Intenta nuevamente.';
                this.cartLoading = false;
                this.changeDetector.markForCheck();
            },
        });
    }

    retryCartLoad(): void {
        this.loadCart();
    }

    private redirectToWhatsApp(orderNumber: string, amountDueNow: number, total: number): void {
        const number = this.availability?.whatsappNumber;
        if (!number) {
            this.checkoutBusy = false;
            this.loadError = `El pedido ${orderNumber} fue creado, pero no hay un número de WhatsApp configurado para gestionar el abono.`;
            this.changeDetector.markForCheck();
            return;
        }
        const message = `Hola, quiero coordinar el abono del 50% de mi pedido ${orderNumber}. Abono: ${this.formatCurrency(amountDueNow)}. Total del pedido: ${this.formatCurrency(total)}.`;
        window.location.assign(`https://wa.me/${number}?text=${encodeURIComponent(message)}`);
    }

    private redirectToWompi(checkout: { url: string; method: 'GET'; fields: Record<string, string> }): void {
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
    }

    private formatCurrency(amount: number): string {
        return new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(amount);
    }
}
