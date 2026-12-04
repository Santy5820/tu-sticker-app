import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { Category } from '../../../categories/models/category.model';
import { ProductCreateRequest, ProductCustomization } from '../../../../shop/models/product.model';
import { AdminCategoryService } from '../../../categories/services/admin-category.service';
import { AdminProductService } from '../../services/admin-product.service';

@Component({
    selector: 'app-product-create-admin',
    standalone: true,
    imports: [CommonModule, FormsModule, RouterLink],
    templateUrl: './product-create-admin.html',
    styleUrl: './product-create-admin.scss',
})
export class ProductCreateAdminComponent implements OnInit {
    categories: Category[] = [];
    categoriesLoading = true;
    categoriesError = '';
    saving = false;
    formError = '';
    selectedImages: File[] = [];
    draft: ProductCreateRequest = {
        name: '',
        description: '',
        price: 1,
        category: '',
        isCustomizable: false,
        customizationSelectionMode: 'multiple',
        customizations: [],
    };

    constructor(
        private readonly categoryService: AdminCategoryService,
        private readonly productService: AdminProductService,
        private readonly router: Router,
        private readonly changeDetector: ChangeDetectorRef,
    ) { }

    ngOnInit(): void {
        this.categoryService.getCategories().subscribe({
            next: (categories) => {
                this.categories = categories.filter((category) => category.isActive);
                this.categoriesLoading = false;
                this.changeDetector.markForCheck();
            },
            error: () => {
                this.categoriesError = 'No se pudieron cargar las categorías. Recarga la página e inténtalo de nuevo.';
                this.categoriesLoading = false;
                this.changeDetector.markForCheck();
            },
        });
    }

    addCustomization(): void {
        this.draft.customizations ??= [];
        this.draft.customizations.push({ name: '', value: 0, inputType: 'none', required: false });
    }

    removeCustomization(index: number): void {
        this.draft.customizations?.splice(index, 1);
    }

    selectImages(event: Event): void {
        const input = event.target as HTMLInputElement;
        const combined = [...this.selectedImages, ...Array.from(input.files ?? [])];
        if (combined.length > 8) {
            this.formError = 'Puedes seleccionar hasta 8 imágenes.';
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

    removeSelectedImage(index: number): void {
        this.selectedImages.splice(index, 1);
    }

    formatFileSize(size: number): string {
        return `${(size / (1024 * 1024)).toFixed(2)} MB`;
    }

    createProduct(): void {
        const customizations = this.draft.customizations ?? [];
        const validCustomizations = !this.draft.isCustomizable || (
            customizations.length > 0
            && customizations.every((customization: ProductCustomization) =>
                customization.name.trim().length > 0
                && Number.isFinite(customization.value)
                && customization.value >= 0
            )
        );
        if (!this.draft.name.trim() || !this.draft.description.trim() || !this.draft.category
            || !Number.isFinite(this.draft.price) || this.draft.price <= 0 || !validCustomizations) {
            this.formError = 'Revisa los campos obligatorios, el precio y las opciones personalizables.';
            return;
        }

        this.saving = true;
        this.formError = '';
        this.productService.createProductWithImages({
                ...this.draft,
                name: this.draft.name.trim(),
                description: this.draft.description.trim(),
            }, this.selectedImages).pipe(finalize(() => {
                this.saving = false;
                this.changeDetector.markForCheck();
            }),
        ).subscribe({
            next: (product) => {
                void this.router.navigate(['/admin/products', product.slug]);
            },
            error: () => {
                this.formError = 'No se pudieron subir las imágenes o crear el producto. Verifica los datos y los permisos de tu cuenta.';
                this.changeDetector.markForCheck();
            },
        });
    }
}
