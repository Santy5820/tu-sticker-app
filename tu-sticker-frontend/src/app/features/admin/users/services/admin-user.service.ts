import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../../environments/environment';
import { UserCreateRequest, UserPublic, UserUpdateRequest } from '../models/user.model';

@Injectable({ providedIn: 'root' })
export class AdminUserService {
    private readonly apiUrl = `${environment.apiUrl}/users`;

    constructor(private readonly http: HttpClient) { }

    getUsers(): Observable<UserPublic[]> {
        return this.http.get<UserPublic[]>(this.apiUrl);
    }

    getUser(id: string): Observable<UserPublic> {
        return this.http.get<UserPublic>(`${this.apiUrl}/${id}`);
    }

    createUser(user: UserCreateRequest): Observable<UserPublic> {
        return this.http.post<UserPublic>(this.apiUrl, user);
    }

    updateUser(id: string, user: UserUpdateRequest): Observable<UserPublic> {
        return this.http.patch<UserPublic>(`${this.apiUrl}/${id}`, user);
    }

    deactivateUser(id: string): Observable<void> {
        return this.http.delete<void>(`${this.apiUrl}/${id}`);
    }
}
