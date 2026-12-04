import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, ResolveFn, Router, RouterLink } from '@angular/router';
import { CustomerAdmin } from '../../models/customer.model';
import { UserCreateRequest, UserPublic, UserRole, UserUpdateRequest } from '../../models/user.model';
import { AdminCustomerService } from '../../services/admin-customer.service';
import { AdminUserService } from '../../services/admin-user.service';

export const adminUserResolver: ResolveFn<UserPublic> = (route) =>
    inject(AdminUserService).getUser(route.paramMap.get('id') ?? '');

@Component({
    selector: 'app-user-editor-admin',
    standalone: true,
    imports: [CommonModule, FormsModule, RouterLink],
    templateUrl: './user-editor-admin.html',
    styleUrl: './user-editor-admin.scss',
})
export class UserEditorAdminComponent implements OnInit {
    readonly roles: UserRole[] = ['CUSTOMER', 'ADMIN', 'SALES', 'DESIGNER', 'PRODUCTION'];
    readonly roleLabels: Record<UserRole, string> = {
        CUSTOMER: 'Cliente',
        ADMIN: 'Administrador',
        SALES: 'Ventas',
        DESIGNER: 'Diseño',
        PRODUCTION: 'Producción',
    };
    readonly isCreateMode: boolean;
    editingUser: UserPublic | null;
    customers: CustomerAdmin[] = [];
    customersLoading = false;
    customersLoaded = false;
    saving = false;
    resetting = false;
    deactivating = false;
    showResetForm = false;
    loadError = '';
    formError = '';
    customersError = '';
    resetError = '';
    newPassword = '';
    draft: { name: string; email: string; role: UserRole; customerId: string; password: string; isActive: boolean };

    constructor(
        private readonly userService: AdminUserService,
        private readonly customerService: AdminCustomerService,
        private readonly changeDetector: ChangeDetectorRef,
        private readonly route: ActivatedRoute,
        private readonly router: Router,
    ) {
        this.isCreateMode = this.route.snapshot.data['mode'] === 'create';
        this.editingUser = (this.route.snapshot.data['user'] as UserPublic | undefined) ?? null;
        this.draft = this.editingUser
            ? {
                name: this.editingUser.name,
                email: this.editingUser.email,
                role: this.editingUser.role,
                customerId: this.editingUser.customerId ?? '',
                password: '',
                isActive: this.editingUser.isActive,
            }
            : this.emptyDraft();
    }

    ngOnInit(): void {
        if (this.editingUser?.role === 'CUSTOMER' || this.isCreateMode) {
            this.loadCustomers();
        }
    }

    get availableCustomers(): CustomerAdmin[] {
        return this.customers.filter((customer) =>
            !customer.userId || customer.userId === this.editingUser?._id || customer._id === this.draft.customerId
        );
    }

    onRoleChange(role: UserRole): void {
        if (role === 'CUSTOMER') {
            this.loadCustomers();
        }
    }

    saveUser(): void {
        const name = this.draft.name.trim();
        const email = this.draft.email.trim();
        if (!name || !email) {
            this.formError = 'El nombre y el correo electrónico son obligatorios.';
            return;
        }
        if (this.draft.role === 'CUSTOMER' && !this.draft.customerId) {
            this.formError = 'Selecciona el cliente asociado a esta cuenta.';
            return;
        }
        if (this.isCreateMode && !this.draft.password.trim()) {
            this.formError = 'La contraseña inicial es obligatoria.';
            return;
        }
        if (this.draft.role === 'CUSTOMER' && this.customersError) {
            this.formError = 'No se pudo cargar la lista de clientes. Intenta nuevamente.';
            return;
        }

        this.saving = true;
        this.formError = '';
        const commonPayload: UserUpdateRequest = {
            name,
            email,
            role: this.draft.role,
            ...(this.editingUser ? { isActive: this.draft.isActive } : {}),
            ...(this.draft.role === 'CUSTOMER' ? { customerId: this.draft.customerId } : {}),
        };
        const request = this.isCreateMode
            ? this.userService.createUser({
                name,
                email,
                password: this.draft.password,
                role: this.draft.role,
                isActive: true,
                ...(this.draft.role === 'CUSTOMER' ? { customerId: this.draft.customerId } : {}),
            })
            : this.userService.updateUser(this.editingUser!._id, commonPayload);

        request.subscribe({
            next: () => {
                this.saving = false;
                void this.router.navigate(['/admin/users']);
            },
            error: (error: { error?: { message?: string } }) => {
                this.formError = error.error?.message ?? 'No se pudo guardar el usuario. Verifica los datos e intenta nuevamente.';
                this.saving = false;
                this.changeDetector.markForCheck();
            },
        });
    }

    resetPassword(): void {
        const password = this.newPassword.trim();
        if (!this.editingUser || !password) {
            this.resetError = 'La nueva contraseña es obligatoria.';
            return;
        }
        this.resetting = true;
        this.resetError = '';
        this.userService.updateUser(this.editingUser._id, { password }).subscribe({
            next: () => {
                this.resetting = false;
                this.showResetForm = false;
                this.newPassword = '';
                this.changeDetector.markForCheck();
            },
            error: (error: { error?: { message?: string } }) => {
                this.resetError = error.error?.message ?? 'No se pudo restablecer la contraseña. Intenta nuevamente.';
                this.resetting = false;
                this.changeDetector.markForCheck();
            },
        });
    }

    deactivateUser(): void {
        if (!this.editingUser || !window.confirm(`¿Desactivar la cuenta de ${this.editingUser.name}?`)) {
            return;
        }
        this.deactivating = true;
        this.userService.deactivateUser(this.editingUser._id).subscribe({
            next: () => {
                void this.router.navigate(['/admin/users']);
            },
            error: (error: { error?: { message?: string } }) => {
                this.loadError = error.error?.message ?? 'No se pudo desactivar el usuario. Intenta nuevamente.';
                this.deactivating = false;
                this.changeDetector.markForCheck();
            },
        });
    }

    private loadCustomers(): void {
        if (this.customersLoaded || this.customersLoading) {
            return;
        }
        this.customersLoading = true;
        this.customersError = '';
        this.customerService.getActiveCustomers().subscribe({
            next: (customers) => {
                this.customers = customers;
                this.customersLoading = false;
                this.customersLoaded = true;
                this.changeDetector.markForCheck();
            },
            error: () => {
                this.customersError = 'No se pudieron cargar los clientes.';
                this.customersLoading = false;
                this.changeDetector.markForCheck();
            },
        });
    }

    private emptyDraft(): { name: string; email: string; role: UserRole; customerId: string; password: string; isActive: boolean } {
        return { name: '', email: '', role: 'CUSTOMER', customerId: '', password: '', isActive: true };
    }
}
