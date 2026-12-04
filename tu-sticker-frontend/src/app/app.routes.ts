import { inject } from '@angular/core';
import { ResolveFn, Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { roleGuard } from './core/guards/role.guard';
import { LoginComponent } from './features/auth/components/login/login.component';
import { RegisterComponent } from './features/auth/components/register/register.component';
import { CartPageComponent } from './features/cart/components/cart-page/cart-page.component';
import { AdminShellComponent } from './features/admin/shell/components/admin-shell/admin-shell.component';
import { CategoriesAdminComponent } from './features/admin/categories/components/categories-admin/categories-admin.component';
import { AdminDashboardComponent } from './features/admin/dashboard/components/dashboard/dashboard.component';
import { ProductsAdminComponent } from './features/admin/products/components/products-admin/products-admin.component';
import { ProductCreateAdminComponent } from './features/admin/products/components/product-create-admin/product-create-admin.component';
import { ProductEditorAdminComponent } from './features/admin/products/components/product-editor-admin/product-editor-admin.component';
import { UsersAdminComponent } from './features/admin/users/components/users-admin/users-admin.component';
import { adminUserResolver, UserEditorAdminComponent } from './features/admin/users/components/user-editor-admin/user-editor-admin.component';
import { OrdersPageComponent } from './features/orders/components/orders-page/orders-page.component';
import { ProductDetailComponent } from './features/shop/components/product-detail/product-detail.component';
import { ProductListComponent } from './features/shop/components/product-list/product-list.component';
import { ShopHomeComponent } from './features/shop/components/shop-home/shop-home.component';
import { Order } from './features/orders/models/order.model';
import { OrderService } from './features/orders/services/order.service';

const adminOrderResolver: ResolveFn<Order> = (route) =>
    inject(OrderService).getById(route.paramMap.get('id') ?? '');

export const routes: Routes = [
    {
        path: 'login',
        component: LoginComponent,
    },
    {
        path: 'register',
        component: RegisterComponent,
    },
    {
        path: 'verify-email',
        loadComponent: () => import('./features/auth/components/verify-email/verify-email.component')
            .then((module) => module.VerifyEmailComponent),
    },
    {
        path: 'shop',
        component: ShopHomeComponent,
    },
    {
        path: 'products',
        component: ProductListComponent,
    },
    {
        path: 'products/:slug',
        component: ProductDetailComponent,
    },
    {
        path: 'cart',
        component: CartPageComponent,
    },
    {
        path: 'orders',
        component: OrdersPageComponent,
        canActivate: [authGuard],
    },
    {
        path: 'admin',
        component: AdminShellComponent,
        canActivate: [authGuard, roleGuard],
        data: { roles: ['ADMIN'] },
        children: [
            { path: '', component: AdminDashboardComponent },
            { path: 'products', component: ProductsAdminComponent },
            { path: 'products/new', component: ProductCreateAdminComponent },
            { path: 'products/:slug', component: ProductEditorAdminComponent },
            { path: 'categories', component: CategoriesAdminComponent },
            {
                path: 'finance',
                children: [
                    {
                        path: '',
                        loadComponent: () => import('./features/admin/finance/components/finance-admin/finance-admin.component')
                            .then((module) => module.FinanceAdminComponent),
                    },
                    {
                        path: 'new',
                        loadComponent: () => import('./features/admin/finance/components/finance-movement-form/finance-movement-form.component')
                            .then((module) => module.FinanceMovementFormComponent),
                    },
                    {
                        path: ':id/edit',
                        loadComponent: () => import('./features/admin/finance/components/finance-movement-form/finance-movement-form.component')
                            .then((module) => module.FinanceMovementFormComponent),
                    },
                ],
            },
            {
                path: 'invoices',
                loadComponent: () => import('./features/admin/invoices/components/invoices-admin/invoices-admin.component')
                    .then((module) => module.InvoicesAdminComponent),
            },
            {
                path: 'invoices/new',
                loadComponent: () => import('./features/admin/invoices/components/invoice-editor-admin/invoice-editor-admin.component')
                    .then((module) => module.InvoiceEditorAdminComponent),
            },
            {
                path: 'invoices/:id',
                loadComponent: () => import('./features/admin/invoices/components/invoice-editor-admin/invoice-editor-admin.component')
                    .then((module) => module.InvoiceEditorAdminComponent),
            },
            {
                path: 'orders',
                loadComponent: () => import('./features/admin/orders/components/orders-admin/orders-admin.component')
                    .then((module) => module.OrdersAdminComponent),
            },
            {
                path: 'orders/:id',
                loadComponent: () => import('./features/admin/orders/components/order-editor-admin/order-editor-admin.component')
                    .then((module) => module.OrderEditorAdminComponent),
                resolve: { order: adminOrderResolver },
            },
            {
                path: 'users/new',
                component: UserEditorAdminComponent,
                canActivate: [authGuard, roleGuard],
                data: { roles: ['ADMIN'], mode: 'create' },
            },
            {
                path: 'users/:id',
                component: UserEditorAdminComponent,
                canActivate: [authGuard, roleGuard],
                data: { roles: ['ADMIN'] },
                resolve: { user: adminUserResolver },
            },
            { path: 'users', component: UsersAdminComponent },
        ],
    },
    {
        path: '',
        redirectTo: '/shop',
        pathMatch: 'full',
    },
    {
        path: '**',
        redirectTo: '/shop',
    },
];
