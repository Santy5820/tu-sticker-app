import { env } from "../../config/env";

export const PRODUCT_UPLOAD_PATH = "/uploads/products/";

/**
 * Las imágenes subidas se guardan como ruta relativa (/uploads/products/archivo.webp)
 * para que no dependan del dominio o puerto donde corría la API al subirlas.
 * Convierte URLs absolutas de imágenes propias a esa ruta; las URLs externas no cambian.
 */
export const toStoredImagePath = (value: string): string => {
    try {
        const { pathname } = new URL(value);
        if (pathname.startsWith(PRODUCT_UPLOAD_PATH)) {
            return pathname;
        }
    } catch {
        // No es una URL absoluta: se conserva tal cual.
    }
    return value;
};

/** URL pública de una imagen, construida con el dominio actual de la API. */
export const toPublicImageUrl = (value: string): string => {
    const stored = toStoredImagePath(value);
    return stored.startsWith(PRODUCT_UPLOAD_PATH) ? `${env.publicApiUrl}${stored}` : stored;
};

export const withPublicImages = <T extends { images?: string[] }>(product: T): T => ({
    ...product,
    images: (product.images ?? []).map(toPublicImageUrl),
});
