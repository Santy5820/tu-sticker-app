import { ObjectId } from "mongodb";

/**
 * Registro público pendiente de verificación de correo.
 * El usuario solo se crea cuando se confirma el enlace enviado al correo,
 * así nadie puede reservar una cuenta con un correo que no controla.
 */
export interface PendingRegistration {
    _id?: ObjectId;
    email: string;
    name: string;
    passwordHash: string;
    phone?: string;
    address?: Record<string, unknown>;
    /** SHA-256 del token enviado por correo; el token en claro nunca se guarda. */
    tokenHash: string;
    expiresAt: Date;
    sendCount: number;
    lastSentAt: Date;
    createdAt: Date;
    updatedAt: Date;
}
