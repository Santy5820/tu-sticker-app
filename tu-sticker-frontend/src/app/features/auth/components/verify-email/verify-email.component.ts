import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { ApiError } from '../../models/auth.model';
import { takeVerificationReturnUrl } from '../../services/verification-return-url';

@Component({
    selector: 'app-verify-email',
    standalone: true,
    imports: [CommonModule, ReactiveFormsModule, RouterLink],
    templateUrl: './verify-email.html',
    styleUrl: '../register/register.scss',
})
export class VerifyEmailComponent {
    readonly form;
    readonly token: string;

    loading = false;
    errorMessage = '';

    constructor(
        private readonly fb: FormBuilder,
        private readonly authService: AuthService,
        private readonly router: Router,
        route: ActivatedRoute,
        private readonly changeDetector: ChangeDetectorRef,
    ) {
        this.token = route.snapshot.queryParamMap.get('token') ?? '';
        this.form = this.fb.nonNullable.group({
            password: ['', [Validators.required]],
        });
    }

    submit(): void {
        if (this.form.invalid || !this.token) {
            this.form.markAllAsTouched();
            return;
        }

        this.loading = true;
        this.errorMessage = '';

        this.authService.verifyEmail({ token: this.token, password: this.form.controls.password.value }).subscribe({
            next: () => this.router.navigateByUrl(takeVerificationReturnUrl()),
            error: (error: { error?: ApiError }) => {
                this.loading = false;
                this.errorMessage = error.error?.message ?? 'No se pudo verificar la cuenta. Inténtalo nuevamente.';
                this.changeDetector.markForCheck();
            },
            complete: () => {
                this.loading = false;
                this.changeDetector.markForCheck();
            },
        });
    }
}
