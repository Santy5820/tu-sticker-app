import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ProductService } from '../../services/product.service';
import { Product } from '../../models/product.model';

@Component({
    selector: 'app-shop-home',
    standalone: true,
    imports: [CommonModule, RouterLink],
    templateUrl: './shop-home.html',
    styleUrl: './shop-home.scss',
})
export class ShopHomeComponent implements OnInit {
    products: Product[] = [];

    constructor(
        private readonly productService: ProductService,
        private readonly changeDetector: ChangeDetectorRef,
    ) { }

    ngOnInit(): void {
        this.productService.list().subscribe((products) => {
            this.products = products.slice(0, 6);
            this.changeDetector.markForCheck();
        });
    }
}
