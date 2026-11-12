import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { ApiError } from '../models/auth.model';

@Component({
    selector: 'app-register',
    standalone: true,
    imports: [CommonModule, ReactiveFormsModule, RouterLink],
    templateUrl: './register.html',
    styleUrl: './register.scss',
})
export class RegisterComponent {
    readonly form;
    readonly returnUrl: string;

    loading = false;
    errorMessage = '';

    constructor(
        private readonly fb: FormBuilder,
        private readonly authService: AuthService,
        private readonly router: Router,
        private readonly route: ActivatedRoute,
        private readonly changeDetector: ChangeDetectorRef,
    ) {
        this.returnUrl = this.getReturnUrl();
        this.form = this.fb.nonNullable.group({
            name: ['', [Validators.required]],
            email: ['', [Validators.required, Validators.email]],
            password: ['', [Validators.required, Validators.minLength(8)]],
            role: ['CUSTOMER' as const],
        });
    }

    submit(): void {
        if (this.form.invalid) {
            this.form.markAllAsTouched();
            return;
        }

        this.loading = true;
        this.errorMessage = '';

        this.authService.register(this.form.getRawValue()).subscribe({
            next: () => this.router.navigateByUrl(this.returnUrl),
            error: (error: { error?: ApiError }) => {
                this.loading = false;
                this.errorMessage = error.error?.message ?? 'No se pudo crear la cuenta. Verifica los datos e inténtalo nuevamente.';
                this.changeDetector.markForCheck();
            },
            complete: () => {
                this.loading = false;
                this.changeDetector.markForCheck();
            },
        });
    }

    private getReturnUrl(): string {
        const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
        return returnUrl?.startsWith('/') && !returnUrl.startsWith('//') ? returnUrl : '/shop';
    }
}
