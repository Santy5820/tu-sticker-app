import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { AuthResponse } from '../../features/auth/models/auth.model';
import { UserPublic } from '../../features/admin/users/models/user.model';

@Injectable({ providedIn: 'root' })
export class SessionService {
    private readonly tokenKey = 'tu-sticker-token';
    private readonly userKey = 'tu-sticker-user';
    private readonly cartIdKey = 'tu-sticker-cart-id';
    private readonly userSubject = new BehaviorSubject<UserPublic | null>(this.readUser());

    readonly user$ = this.userSubject.asObservable();

    setSession(authResponse: AuthResponse): void {
        localStorage.setItem(this.tokenKey, authResponse.token);
        localStorage.setItem(this.userKey, JSON.stringify(authResponse.user));
        this.userSubject.next(authResponse.user);
    }

    getToken(): string | null {
        return localStorage.getItem(this.tokenKey);
    }

    getCartId(): string | null {
        return localStorage.getItem(this.cartIdKey);
    }

    setCartId(cartId: string): void {
        localStorage.setItem(this.cartIdKey, cartId);
    }

    clearCartId(): void {
        localStorage.removeItem(this.cartIdKey);
    }

    getCurrentUser(): UserPublic | null {
        return this.readUser();
    }

    isAuthenticated(): boolean {
        return !!this.getToken();
    }

    hasRole(role: UserPublic['role'] | UserPublic['role'][]): boolean {
        const currentUser = this.getCurrentUser();
        if (!currentUser) {
            return false;
        }

        const roles = Array.isArray(role) ? role : [role];
        return roles.includes(currentUser.role);
    }

    clearSession(): void {
        localStorage.removeItem(this.tokenKey);
        localStorage.removeItem(this.userKey);
        this.userSubject.next(null);
    }

    private readUser(): UserPublic | null {
        const raw = localStorage.getItem(this.userKey);
        if (!raw) {
            return null;
        }

        try {
            return JSON.parse(raw) as UserPublic;
        } catch {
            localStorage.removeItem(this.userKey);
            return null;
        }
    }
}
