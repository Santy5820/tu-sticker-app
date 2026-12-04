const storageKey = 'tu-sticker-verify-return-url';

/** Recuerda a dónde volver después de verificar el correo (el enlace puede abrirse en otra pestaña). */
export function storeVerificationReturnUrl(returnUrl: string): void {
    try {
        localStorage.setItem(storageKey, returnUrl);
    } catch {
        // Sin almacenamiento disponible se usa la ruta por defecto.
    }
}

export function takeVerificationReturnUrl(): string {
    let returnUrl: string | null = null;
    try {
        returnUrl = localStorage.getItem(storageKey);
        localStorage.removeItem(storageKey);
    } catch {
        returnUrl = null;
    }
    return returnUrl?.startsWith('/') && !returnUrl.startsWith('//') ? returnUrl : '/shop';
}
