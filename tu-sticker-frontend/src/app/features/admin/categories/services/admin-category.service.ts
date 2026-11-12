import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../../environments/environment';
import { Category, CategoryWriteRequest } from '../models/category.model';

@Injectable({ providedIn: 'root' })
export class AdminCategoryService {
    private readonly apiUrl = `${environment.apiUrl}/categories`;

    constructor(private readonly http: HttpClient) { }

    getCategories(): Observable<Category[]> {
        return this.http.get<Category[]>(this.apiUrl);
    }

    getAllCategories(): Observable<Category[]> {
        return this.http.get<Category[]>(`${this.apiUrl}/all`);
    }

    createCategory(category: CategoryWriteRequest): Observable<Category> {
        return this.http.post<Category>(this.apiUrl, category);
    }

    updateCategory(id: string, category: Partial<CategoryWriteRequest>): Observable<Category> {
        return this.http.patch<Category>(`${this.apiUrl}/${id}`, category);
    }

    deactivateCategory(id: string): Observable<void> {
        return this.http.delete<void>(`${this.apiUrl}/${id}`);
    }
}
