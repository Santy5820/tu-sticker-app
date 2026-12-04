import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { UserPublic, UserRole } from '../../models/user.model';
import { AdminUserService } from '../../services/admin-user.service';

@Component({
    selector: 'app-users-admin',
    standalone: true,
    imports: [CommonModule, FormsModule, RouterLink],
    templateUrl: './users-admin.html',
    styleUrl: './users-admin.scss',
})
export class UsersAdminComponent implements OnInit {
    readonly roles: UserRole[] = ['CUSTOMER', 'ADMIN', 'SALES', 'DESIGNER', 'PRODUCTION'];
    readonly roleLabels: Record<UserRole, string> = {
        CUSTOMER: 'Cliente',
        ADMIN: 'Administrador',
        SALES: 'Ventas',
        DESIGNER: 'Diseño',
        PRODUCTION: 'Producción',
    };
    users: UserPublic[] = [];
    loading = true;
    loadError = '';
    searchTerm = '';
    selectedRole = 'all';
    selectedStatus = 'all';

    constructor(
        private readonly userService: AdminUserService,
        private readonly changeDetector: ChangeDetectorRef,
    ) { }

    ngOnInit(): void {
        this.userService.getUsers().subscribe({
            next: (users) => {
                this.users = users;
                this.loading = false;
                this.changeDetector.markForCheck();
            },
            error: () => {
                this.loadError = 'No se pudieron cargar los usuarios. Verifica tu sesión e intenta nuevamente.';
                this.loading = false;
                this.changeDetector.markForCheck();
            },
        });
    }

    get filteredUsers(): UserPublic[] {
        const term = this.searchTerm.trim().toLocaleLowerCase();
        return this.users.filter((user) => {
            const matchesTerm = !term || [user.name, user.email].some((value) => value.toLocaleLowerCase().includes(term));
            const matchesRole = this.selectedRole === 'all' || user.role === this.selectedRole;
            const matchesStatus = this.selectedStatus === 'all'
                || (this.selectedStatus === 'active' ? user.isActive : !user.isActive);
            return matchesTerm && matchesRole && matchesStatus;
        });
    }
}
