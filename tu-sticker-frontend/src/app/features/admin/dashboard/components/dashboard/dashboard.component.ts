import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Category } from '../../../categories/models/category.model';
import { Product } from '../../../../shop/models/product.model';
import { AdminCategoryService } from '../../../categories/services/admin-category.service';
import { AdminProductService } from '../../../products/services/admin-product.service';
import { AuthService } from '../../../../auth/services/auth.service';

@Component({
    selector: 'app-admin-dashboard',
    standalone: true,
    imports: [CommonModule, RouterLink],
    templateUrl: './dashboard.html',
    styleUrl: './dashboard.scss',
})
export class AdminDashboardComponent implements OnInit {
    products: Product[] = [];
    categories: Category[] = [];
    loadError = '';

    constructor(
        private readonly productService: AdminProductService,
        private readonly categoryService: AdminCategoryService,
        private readonly authService: AuthService,
        private readonly changeDetector: ChangeDetectorRef,
    ) { }

    get administratorName(): string {
        const name = this.authService.currentUser()?.name.trim();
        return name ? name.split(/\s+/)[0] : 'administrador';
    }

    ngOnInit(): void {
        this.productService.getProducts().subscribe({
            next: (products) => {
                this.products = products;
                this.changeDetector.markForCheck();
            },
            error: () => {
                this.loadError = 'No se pudieron cargar los conteos del panel.';
                this.changeDetector.markForCheck();
            },
        });
        this.categoryService.getAllCategories().subscribe({
            next: (categories) => {
                this.categories = categories;
                this.changeDetector.markForCheck();
            },
            error: () => {
                this.loadError = 'No se pudieron cargar los conteos del panel.';
                this.changeDetector.markForCheck();
            },
        });
    }
}
