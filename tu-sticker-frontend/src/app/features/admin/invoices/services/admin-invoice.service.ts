import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../../environments/environment';
import { InvoiceDraftRequest, InvoiceFilters, InvoicePage, SalesInvoice } from '../models/invoice.model';

@Injectable({ providedIn: 'root' })
export class AdminInvoiceService {
    private readonly apiUrl = `${environment.apiUrl}/finance/invoices`;

    constructor(private readonly http: HttpClient) { }

    getInvoices(filters: InvoiceFilters = {}): Observable<InvoicePage> {
        let params = new HttpParams();
        Object.entries(filters).forEach(([key, value]) => {
            if (value !== undefined && value !== '' && value !== false) {
                params = params.set(key, String(value).trim());
            }
        });
        return this.http.get<InvoicePage>(this.apiUrl, { params });
    }

    getInvoice(id: string): Observable<SalesInvoice> {
        return this.http.get<SalesInvoice>(`${this.apiUrl}/${encodeURIComponent(id)}`);
    }

    createManual(request: InvoiceDraftRequest): Observable<SalesInvoice> {
        return this.http.post<SalesInvoice>(this.apiUrl, request);
    }

    /** Devuelve la factura activa del pedido o crea su borrador. */
    fromOrder(orderId: string): Observable<SalesInvoice> {
        return this.http.post<SalesInvoice>(`${this.apiUrl}/from-order/${encodeURIComponent(orderId)}`, {});
    }

    updateDraft(id: string, request: InvoiceDraftRequest): Observable<SalesInvoice> {
        return this.http.patch<SalesInvoice>(`${this.apiUrl}/${encodeURIComponent(id)}`, request);
    }

    issue(id: string): Observable<SalesInvoice> {
        return this.http.post<SalesInvoice>(`${this.apiUrl}/${encodeURIComponent(id)}/issue`, {});
    }

    void(id: string, reason: string): Observable<SalesInvoice> {
        return this.http.post<SalesInvoice>(`${this.apiUrl}/${encodeURIComponent(id)}/void`, { reason });
    }
}
