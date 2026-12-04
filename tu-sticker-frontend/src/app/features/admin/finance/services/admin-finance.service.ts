import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../../environments/environment';
import {
    FinancialMovement,
    FinancialMovementFilters,
    FinancialMovementRequest,
} from '../models/finance.model';

@Injectable({ providedIn: 'root' })
export class AdminFinanceService {
    private readonly apiUrl = `${environment.apiUrl}/finance/movements`;

    constructor(private readonly http: HttpClient) { }

    getMovements(filters: FinancialMovementFilters = {}): Observable<FinancialMovement[]> {
        let params = new HttpParams();
        Object.entries(filters).forEach(([key, value]) => {
            if (value?.trim()) {
                params = params.set(key, value.trim());
            }
        });
        return this.http.get<FinancialMovement[]>(this.apiUrl, { params });
    }

    getMovement(id: string): Observable<FinancialMovement> {
        return this.http.get<FinancialMovement>(`${this.apiUrl}/${encodeURIComponent(id)}`);
    }

    createMovement(movement: FinancialMovementRequest): Observable<FinancialMovement> {
        return this.http.post<FinancialMovement>(this.apiUrl, movement);
    }

    updateMovement(id: string, movement: Partial<FinancialMovementRequest>): Observable<FinancialMovement> {
        return this.http.patch<FinancialMovement>(`${this.apiUrl}/${encodeURIComponent(id)}`, movement);
    }

    voidMovement(id: string): Observable<void> {
        return this.http.delete<void>(`${this.apiUrl}/${encodeURIComponent(id)}`);
    }
}
