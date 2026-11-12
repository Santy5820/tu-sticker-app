import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, map, of, switchMap } from 'rxjs';
import { environment } from '../../../../../environments/environment';
import {
    Product,
    ProductCreateRequest,
    ProductImageUploadResponse,
    ProductUpdateRequest,
} from '../../../shop/models/product.model';

@Injectable({ providedIn: 'root' })
export class AdminProductService {
    private readonly apiUrl = `${environment.apiUrl}/products`;

    constructor(private readonly http: HttpClient) { }

    getProducts(): Observable<Product[]> {
        return this.http.get<Product[]>(this.apiUrl);
    }

    getProductBySlug(slug: string): Observable<Product> {
        return this.http.get<Product>(`${this.apiUrl}/slug/${encodeURIComponent(slug)}`);
    }

    uploadImages(files: File[]): Observable<ProductImageUploadResponse> {
        const formData = new FormData();
        files.forEach((file) => formData.append('images', file, file.name));
        return this.http.post<ProductImageUploadResponse>(`${this.apiUrl}/images`, formData);
    }

    createProduct(product: ProductCreateRequest): Observable<Product> {
        return this.http.post<Product>(this.apiUrl, product);
    }

    createProductWithImages(product: ProductCreateRequest, files: File[]): Observable<Product> {
        const uploadedImages = files.length
            ? this.uploadImages(files).pipe(map((response) => response.images))
            : of(product.images ?? []);

        return uploadedImages.pipe(
            switchMap((images) => this.createProduct({ ...product, images })),
        );
    }

    updateProduct(id: string, product: ProductUpdateRequest): Observable<Product> {
        return this.http.patch<Product>(`${this.apiUrl}/${id}`, product);
    }

    updateProductWithImages(
        id: string,
        product: ProductUpdateRequest,
        files: File[],
    ): Observable<Product> {
        const uploadedImages = files.length
            ? this.uploadImages(files).pipe(map((response) => response.images))
            : of([]);

        return uploadedImages.pipe(
            switchMap((images) => this.updateProduct(id, {
                ...product,
                images: [...(product.images ?? []), ...images],
            })),
        );
    }
}
