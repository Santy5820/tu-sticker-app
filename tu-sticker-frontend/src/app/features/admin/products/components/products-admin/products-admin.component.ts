import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Product } from '../../../../shop/models/product.model';
import { AdminProductService } from '../../services/admin-product.service';

@Component({
    selector: 'app-products-admin',
    standalone: true,
    imports: [CommonModule, FormsModule, RouterLink],
    templateUrl: './products-admin.html',
    styleUrl: './products-admin.scss',
})
export class ProductsAdminComponent implements OnInit {
    products: Product[] = [];
    loading = true;
    productsError = '';
    searchTerm = '';
    selectedCategory = 'all';
    selectedStatus = 'all';
    visibleCount = 6;

    constructor(
        private readonly productService: AdminProductService,
        private readonly changeDetector: ChangeDetectorRef,
    ) { }

    ngOnInit(): void {
        this.loadProducts();
    }

    get productCategories(): string[] {
        return [...new Set(this.products.map((product) => product.category))].sort();
    }

    get filteredProducts(): Product[] {
        const term = this.searchTerm.trim().toLocaleLowerCase();
        return this.products.filter((product) => {
            const matchesTerm = !term || [product.name, product.description, product.category, product.slug]
                .some((value) => value.toLocaleLowerCase().includes(term));
            const matchesCategory = this.selectedCategory === 'all' || product.category === this.selectedCategory;
            const matchesStatus = this.selectedStatus === 'all'
                || (this.selectedStatus === 'active' ? product.isActive : !product.isActive);
            return matchesTerm && matchesCategory && matchesStatus;
        });
    }

    get visibleProducts(): Product[] {
        return this.filteredProducts.slice(0, this.visibleCount);
    }

    showMore(): void {
        this.visibleCount += 6;
    }

    private loadProducts(): void {
        this.loading = true;
        this.productsError = '';
        this.productService.getProducts().subscribe({
            next: (products) => {
                this.products = products;
                this.loading = false;
                this.changeDetector.markForCheck();
            },
            error: () => {
                this.productsError = 'No se pudieron cargar los productos. Intenta recargar la página.';
                this.loading = false;
                this.changeDetector.markForCheck();
            },
        });
    }

}
