import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { ApiError } from '../../models/auth.model';
import { storeVerificationReturnUrl } from '../../services/verification-return-url';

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
    /** Correo al que se envió el enlace; cuando tiene valor se muestra la pantalla de confirmación. */
    pendingEmail = '';
    infoMessage = '';
    resending = false;

    constructor(
        private readonly fb: FormBuilder,
        private readonly authService: AuthService,
        private readonly route: ActivatedRoute,
        private readonly changeDetector: ChangeDetectorRef,
    ) {
        this.returnUrl = this.getReturnUrl();
        this.form = this.fb.nonNullable.group({
            name: ['', [Validators.required]],
            email: ['', [Validators.required, Validators.email]],
            password: ['', [Validators.required, Validators.minLength(8), Validators.maxLength(72)]],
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
            next: (response) => {
                storeVerificationReturnUrl(this.returnUrl);
                this.pendingEmail = response.email;
                this.infoMessage = response.message;
                this.form.controls.password.reset();
            },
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

    resend(): void {
        if (!this.pendingEmail || this.resending) {
            return;
        }

        this.resending = true;
        this.errorMessage = '';
        this.authService.resendVerification(this.pendingEmail).subscribe({
            next: (response) => {
                this.infoMessage = `${response.message} Si no llega, espera un minuto antes de volver a intentarlo.`;
            },
            error: (error: { error?: ApiError }) => {
                this.resending = false;
                this.errorMessage = error.error?.message ?? 'No se pudo reenviar el correo. Inténtalo nuevamente.';
                this.changeDetector.markForCheck();
            },
            complete: () => {
                this.resending = false;
                this.changeDetector.markForCheck();
            },
        });
    }

    private getReturnUrl(): string {
        const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
        return returnUrl?.startsWith('/') && !returnUrl.startsWith('//') ? returnUrl : '/shop';
    }
}
