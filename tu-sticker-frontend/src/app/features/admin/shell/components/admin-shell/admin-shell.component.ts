import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../../../../auth/services/auth.service';
import { Order } from '../../../../orders/models/order.model';
import { UserPublic } from '../../../users/models/user.model';
import { filter } from 'rxjs';

interface AdminNavigationItem {
    label: string;
    icon: string;
    path: string;
}

@Component({
    selector: 'app-admin-shell',
    standalone: true,
    imports: [CommonModule, RouterLink, RouterLinkActive, RouterOutlet],
    templateUrl: './admin-shell.html',
    styleUrl: './admin-shell.scss',
})
export class AdminShellComponent implements OnInit {
    readonly navigationItems: AdminNavigationItem[] = [
        { label: 'Panel', icon: '⌂', path: '/admin' },
        { label: 'Productos', icon: '▦', path: '/admin/products' },
        { label: 'Categorías', icon: '◈', path: '/admin/categories' },
        { label: 'Finanzas', icon: '$', path: '/admin/finance' },
        { label: 'Facturas', icon: '▧', path: '/admin/invoices' },
        { label: 'Pedidos', icon: '▤', path: '/admin/orders' },
        { label: 'Usuarios', icon: '♙', path: '/admin/users' },
    ];
    collapsed = false;
    section = '';
    sectionPath = '';
    detail = '';
    administratorName = 'Administrador';
    administratorInitials = 'AD';

    constructor(
        private readonly router: Router,
        private readonly authService: AuthService,
        private readonly changeDetector: ChangeDetectorRef,
    ) { }

    ngOnInit(): void {
        this.collapsed = window.innerWidth > 700
            && localStorage.getItem('tu-sticker-admin-menu-collapsed') === 'true';
        this.updateBreadcrumbs();
        this.router.events.pipe(filter((event) => event instanceof NavigationEnd)).subscribe(() => {
            this.updateBreadcrumbs();
            this.changeDetector.markForCheck();
        });

        const user = this.authService.currentUser();
        if (user) {
            this.administratorName = user.name;
            this.administratorInitials = user.name
                .split(/\s+/)
                .filter(Boolean)
                .slice(0, 2)
                .map((part) => part[0].toLocaleUpperCase())
                .join('');
        }
    }

    toggleMenu(): void {
        this.collapsed = !this.collapsed;
        localStorage.setItem('tu-sticker-admin-menu-collapsed', String(this.collapsed));
    }

    private updateBreadcrumbs(): void {
        const segments = this.router.url.split('?')[0].split('/').filter(Boolean).slice(1);
        this.section = '';
        this.sectionPath = '';
        this.detail = '';
        if (!segments.length) {
            return;
        }

        const labels: Record<string, string> = {
            products: 'Productos',
            categories: 'Categorías',
            finance: 'Finanzas',
            invoices: 'Facturas',
            orders: 'Pedidos',
            users: 'Usuarios',
        };
        this.section = labels[segments[0]] ?? '';
        if (segments[0] === 'users' && segments.length > 1) {
            this.section = 'Usuario';
        }
        this.sectionPath = this.section ? `/admin/${segments[0]}` : '';
        if (segments.length > 1) {
            if (segments[0] === 'finance' && segments[1] === 'new') {
                this.detail = 'Registrar movimiento';
            } else if (segments[0] === 'finance' && segments[2] === 'edit') {
                this.detail = 'Editar movimiento';
            } else if (segments[0] === 'invoices') {
                this.detail = segments[1] === 'new' ? 'Nueva factura' : 'Detalle';
            } else if (segments[0] === 'orders') {
                const route = this.router.routerState.snapshot.root;
                let deepestRoute = route;
                while (deepestRoute.firstChild) {
                    deepestRoute = deepestRoute.firstChild;
                }
                const order = deepestRoute.data['order'] as Order | undefined;
                this.detail = order?.orderNumber ?? decodeURIComponent(segments[1]).replace(/-/g, ' ');
            } else if (segments[0] === 'users' && segments[1] !== 'new') {
                const route = this.router.routerState.snapshot.root;
                let deepestRoute = route;
                while (deepestRoute.firstChild) {
                    deepestRoute = deepestRoute.firstChild;
                }
                const user = deepestRoute.data['user'] as UserPublic | undefined;
                this.detail = user?.name ?? decodeURIComponent(segments[1]).replace(/-/g, ' ');
            } else {
                this.detail = segments[1] === 'new'
                    ? 'Crear usuario'
                    : decodeURIComponent(segments[1]).replace(/-/g, ' ');
            }
        }
    }

}
