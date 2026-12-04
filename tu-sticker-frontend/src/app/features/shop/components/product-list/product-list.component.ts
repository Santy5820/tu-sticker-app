import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Product } from '../../models/product.model';
import { ProductService } from '../../services/product.service';

@Component({
    selector: 'app-product-list',
    standalone: true,
    imports: [CommonModule, RouterLink],
    templateUrl: './product-list.html',
    styleUrl: './product-list.scss',
})
export class ProductListComponent implements OnInit {
    products: Product[] = [];

    constructor(
        private readonly productService: ProductService,
        private readonly changeDetector: ChangeDetectorRef,
    ) { }

    ngOnInit(): void {
        this.productService.list().subscribe((products) => {
            this.products = products;
            this.changeDetector.markForCheck();
        });
    }
}
