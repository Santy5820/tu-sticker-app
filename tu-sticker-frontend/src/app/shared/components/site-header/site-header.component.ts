import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../../features/auth/services/auth.service';

@Component({
    selector: 'app-site-header',
    standalone: true,
    imports: [CommonModule, RouterLink, RouterLinkActive],
    templateUrl: './site-header.html',
    styleUrl: './site-header.scss',
})
export class SiteHeaderComponent {
    constructor(public readonly authService: AuthService) { }

    logout(): void {
        this.authService.logout();
        window.location.href = '/login';
    }
}
