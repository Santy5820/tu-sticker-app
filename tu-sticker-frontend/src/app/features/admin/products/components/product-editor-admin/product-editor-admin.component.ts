import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Category } from '../../../categories/models/category.model';
import { Product, ProductCustomization, ProductUpdateRequest } from '../../../../shop/models/product.model';
import { AdminCategoryService } from '../../../categories/services/admin-category.service';
import { AdminProductService } from '../../services/admin-product.service';
import { finalize } from 'rxjs';

@Component({
    selector: 'app-product-editor-admin',
    standalone: true,
    imports: [CommonModule, FormsModule, RouterLink],
    templateUrl: './product-editor-admin.html',
    styleUrl: './product-editor-admin.scss',
})
export class ProductEditorAdminComponent implements OnInit {
    product: Product | null = null;
    categories: Category[] = [];
    customizations: ProductCustomization[] = [];
    draft: ProductUpdateRequest = {};
    imagesText = '';
    selectedImages: File[] = [];
    loading = true;
    saving = false;
    loadError = '';
    formError = '';

    get imageUrls(): string[] {
        return this.imagesText.split(/\r?\n/).map((image) => image.trim()).filter(Boolean);
    }

    constructor(
        private readonly route: ActivatedRoute,
        private readonly router: Router,
        private readonly categoryService: AdminCategoryService,
        private readonly productService: AdminProductService,
        private readonly changeDetector: ChangeDetectorRef,
    ) { }

    ngOnInit(): void {
        const slug = this.route.snapshot.paramMap.get('slug');
        if (!slug) {
            this.loadError = 'No se especificó el producto que se desea editar.';
            this.loading = false;
            return;
        }

        this.categoryService.getAllCategories().subscribe({
            next: (categories) => {
                this.categories = categories;
                this.changeDetector.markForCheck();
            },
            error: () => {
                this.loadError = 'No se pudieron cargar las categorías para editar el producto.';
                this.changeDetector.markForCheck();
            },
        });

        this.productService.getProductBySlug(slug).subscribe({
            next: (product) => {
                this.product = product;
                this.draft = {
                    name: product.name,
                    description: product.description,
                    price: product.price,
                    category: product.category,
                    images: [...product.images],
                    isActive: product.isActive,
                    isCustomizable: product.isCustomizable,
                    customizationSelectionMode: product.customizationSelectionMode ?? 'multiple',
                    inventoryManaged: product.inventoryManaged ?? false,
                    stockAlertThreshold: product.stockAlertThreshold ?? 0,
                    requiresSupplierFallback: product.requiresSupplierFallback ?? false,
                };
                this.imagesText = product.images.join('\n');
                this.customizations = (product.customizations ?? []).map((item) => ({ ...item }));
                this.loading = false;
                this.changeDetector.markForCheck();
            },
            error: () => {
                this.loadError = 'No se pudo encontrar el producto solicitado.';
                this.loading = false;
                this.changeDetector.markForCheck();
            },
        });
    }

    addCustomization(): void {
        this.customizations.push({ name: '', value: 0, inputType: 'none', required: false });
    }

    removeCustomization(index: number): void {
        this.customizations.splice(index, 1);
    }

    selectImages(event: Event): void {
        const input = event.target as HTMLInputElement;
        const combined = [...this.selectedImages, ...Array.from(input.files ?? [])];
        if (this.imageUrls.length + combined.length > 8) {
            this.formError = 'Un producto puede tener hasta 8 imágenes en total.';
            input.value = '';
            return;
        }
        const oversized = combined.find((file) => file.size > 8 * 1024 * 1024);
        if (oversized) {
            this.formError = `La imagen '${oversized.name}' supera el límite de 8 MB.`;
            input.value = '';
            return;
        }
        if (combined.some((file) => !['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type))) {
            this.formError = 'Solo se permiten imágenes JPG, PNG, WEBP o GIF.';
            input.value = '';
            return;
        }
        this.selectedImages = combined;
        this.formError = '';
        input.value = '';
        this.changeDetector.markForCheck();
    }

    removeExistingImage(image: string): void {
        this.imagesText = this.imageUrls.filter((current) => current !== image).join('\n');
    }

    removeSelectedImage(index: number): void {
        this.selectedImages.splice(index, 1);
    }

    formatFileSize(size: number): string {
        return `${(size / (1024 * 1024)).toFixed(2)} MB`;
    }

    saveProduct(): void {
        if (!this.product) {
            return;
        }
        const productId = this.product._id;
        const existingImages = this.imageUrls;
        if (!this.isDraftValid(existingImages) || existingImages.length + this.selectedImages.length > 8) {
            this.formError = 'Revisa los campos obligatorios, el precio y las personalizaciones.';
            return;
        }

        this.saving = true;
        this.formError = '';
        const changes: ProductUpdateRequest = {
            ...this.draft,
            name: this.draft.name?.trim(),
            description: this.draft.description?.trim(),
            images: existingImages,
            customizations: this.draft.isCustomizable ? this.customizations : [],
        };
        this.productService.updateProductWithImages(productId, changes, this.selectedImages).pipe(finalize(() => {
                this.saving = false;
                this.changeDetector.markForCheck();
            }),
        ).subscribe({
            next: (product) => {
                this.product = product;
                this.draft = {
                    ...this.draft,
                    name: product.name,
                    description: product.description,
                    category: product.category,
                    price: product.price,
                };
                this.customizations = (product.customizations ?? []).map((item) => ({ ...item }));
                this.imagesText = product.images.join('\n');
                this.selectedImages = [];
                if (this.route.snapshot.paramMap.get('slug') !== product.slug) {
                    void this.router.navigate(['/admin/products', product.slug], { replaceUrl: true });
                }
                this.changeDetector.markForCheck();
            },
            error: () => {
                this.formError = 'No se pudieron subir las imágenes o guardar los cambios. Verifica el formato, el tamaño y los permisos de tu cuenta.';
                this.changeDetector.markForCheck();
            },
        });
    }

    private isDraftValid(images: string[]): boolean {
        const customizationIsValid = !this.draft.isCustomizable || (
            this.customizations.length > 0
            && this.customizations.every((customization) =>
                customization.name.trim().length > 0
                && Number.isFinite(customization.value)
                && customization.value >= 0
                && typeof customization.required === 'boolean'
                && ['none', 'text', 'file'].includes(customization.inputType)
            )
        );

        return Boolean(
            this.draft.name?.trim()
            && this.draft.description?.trim()
            && this.draft.category
            && Number.isFinite(this.draft.price)
            && (this.draft.price ?? 0) > 0
            && Number.isFinite(this.draft.stockAlertThreshold)
            && (this.draft.stockAlertThreshold ?? -1) >= 0
            && images.every((image) => image.length > 0)
            && customizationIsValid
        );
    }
}
