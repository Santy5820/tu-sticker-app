import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { UserPublic, UserRole } from '../../admin/users/models/user.model';
import {
    AuthResponse,
    LoginRequest,
    MessageResponse,
    RegisterRequest,
    RegisterResponse,
    VerifyEmailRequest,
} from '../models/auth.model';
import { SessionService } from '../../../core/auth/session.service';
import { environment } from '../../../../environments/environment';

@Injectable({ providedIn: 'root' })
export class AuthService {
    constructor(
        private readonly http: HttpClient,
        private readonly sessionService: SessionService,
    ) { }

    login(payload: LoginRequest): Observable<AuthResponse> {
        return this.http.post<AuthResponse>(`${environment.apiUrl}/auth/login`, payload).pipe(
            tap((response) => this.sessionService.setSession(response)),
        );
    }

    /** Crea un registro pendiente; la sesión se inicia al verificar el correo. */
    register(payload: RegisterRequest): Observable<RegisterResponse> {
        return this.http.post<RegisterResponse>(`${environment.apiUrl}/auth/register`, payload);
    }

    verifyEmail(payload: VerifyEmailRequest): Observable<AuthResponse> {
        return this.http.post<AuthResponse>(`${environment.apiUrl}/auth/verify-email`, payload).pipe(
            tap((response) => this.sessionService.setSession(response)),
        );
    }

    resendVerification(email: string): Observable<MessageResponse> {
        return this.http.post<MessageResponse>(`${environment.apiUrl}/auth/resend-verification`, { email });
    }

    logout(): void {
        this.sessionService.clearSession();
    }

    currentUser(): UserPublic | null {
        return this.sessionService.getCurrentUser();
    }

    isAuthenticated(): boolean {
        return this.sessionService.isAuthenticated();
    }

    hasRole(role: UserRole | UserRole[]): boolean {
        return this.sessionService.hasRole(role);
    }

}
