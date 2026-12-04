import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { Product } from '../../models/product.model';
import { CartService } from '../../../cart/services/cart.service';
import { ProductService } from '../../services/product.service';

@Component({
    selector: 'app-product-detail',
    standalone: true,
    imports: [CommonModule, FormsModule],
    templateUrl: './product-detail.html',
    styleUrl: './product-detail.scss',
})
export class ProductDetailComponent implements OnInit {
    readonly fallbackImage = 'https://placehold.co/800x600?text=Tu+Sticker';
    product: Product | null = null;
    loading = true;
    loadError = '';
    cartError = '';
    cartMessage = '';
    addingToCart = false;
    selectedImageIndex = 0;
    quantity = 1;
    private readonly selectedCustomizationIndexes = new Set<number>();

    constructor(
        private readonly route: ActivatedRoute,
        private readonly productService: ProductService,
        private readonly cartService: CartService,
        private readonly router: Router,
        private readonly changeDetector: ChangeDetectorRef,
    ) { }

    ngOnInit(): void {
        this.route.paramMap.subscribe((params) => {
            const slug = params.get('slug');
            if (!slug) {
                this.product = null;
                this.loadError = 'No se especificó el producto que se desea visualizar.';
                this.loading = false;
                this.changeDetector.markForCheck();
                return;
            }

            this.loading = true;
            this.loadError = '';
            this.product = null;
            this.selectedImageIndex = 0;
            this.quantity = 1;
            this.selectedCustomizationIndexes.clear();

            this.productService.getBySlug(slug).subscribe({
                next: (product) => {
                    this.product = product;
                const requiredIndex = (product.customizations ?? []).findIndex((customization) => customization.required);
                if (product.customizationSelectionMode === 'single') {
                    if (requiredIndex >= 0) {
                        this.selectedCustomizationIndexes.add(requiredIndex);
                    }
                } else {
                    (product.customizations ?? []).forEach((customization, index) => {
                        if (customization.required) {
                            this.selectedCustomizationIndexes.add(index);
                        }
                    });
                }
                    this.loading = false;
                    this.changeDetector.markForCheck();
                },
                error: () => {
                    this.loadError = 'No se pudo cargar este producto. Verifica el enlace o intenta de nuevo.';
                    this.loading = false;
                    this.changeDetector.markForCheck();
                },
            });
        });
    }

    get activeImage(): string {
        return this.product?.images[this.selectedImageIndex] ?? '';
    }

    get total(): number {
        if (!this.product) {
            return 0;
        }
        const quantity = Number.isFinite(this.quantity) && this.quantity > 0 ? Math.floor(this.quantity) : 1;
        const selectedAdditions = (this.product.customizations ?? []).reduce(
            (sum, customization, index) =>
                sum + (this.selectedCustomizationIndexes.has(index) ? customization.value : 0),
            0,
        );
        return (this.product.price + selectedAdditions) * quantity;
    }

    selectImage(index: number): void {
        this.selectedImageIndex = index;
    }

    isCustomizationSelected(index: number): boolean {
        return this.selectedCustomizationIndexes.has(index);
    }

    toggleCustomization(index: number, event: Event): void {
        const checked = (event.target as HTMLInputElement).checked;
        if (checked) {
            if (this.product?.customizationSelectionMode === 'single') {
                this.selectedCustomizationIndexes.clear();
            }
            this.selectedCustomizationIndexes.add(index);
        } else {
            this.selectedCustomizationIndexes.delete(index);
        }
    }

    normalizeQuantity(): void {
        if (!Number.isFinite(this.quantity) || this.quantity < 1) {
            this.quantity = 1;
            return;
        }
        this.quantity = Math.floor(this.quantity);
    }

    addToCart(): void {
        if (!this.product || this.addingToCart) return;
        this.addingToCart = true;
        this.cartError = '';
        this.cartMessage = '';
        this.cartService.addItem(
            this.product._id,
            this.quantity,
            [...this.selectedCustomizationIndexes].sort((left, right) => left - right),
        ).subscribe({
            next: () => {
                this.addingToCart = false;
                this.cartMessage = 'Producto agregado al carrito.';
                this.changeDetector.markForCheck();
            },
            error: (error: { error?: { message?: string } }) => {
                this.addingToCart = false;
                this.cartError = error.error?.message ?? 'No se pudo agregar el producto al carrito. Intenta nuevamente.';
                this.changeDetector.markForCheck();
            },
        });
    }
}
