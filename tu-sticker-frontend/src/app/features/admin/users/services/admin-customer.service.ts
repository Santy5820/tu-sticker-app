import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../../environments/environment';
import { CustomerAdmin } from '../models/customer.model';

@Injectable({ providedIn: 'root' })
export class AdminCustomerService {
    private readonly apiUrl = `${environment.apiUrl}/customers`;

    constructor(private readonly http: HttpClient) { }

    getActiveCustomers(): Observable<CustomerAdmin[]> {
        return this.http.get<CustomerAdmin[]>(`${this.apiUrl}/active`);
    }
}
