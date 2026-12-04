import { ObjectId } from "mongodb";
import { createHash, randomBytes } from "crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { BadRequestError, ForbiddenError, NotFoundError } from "../../shared/errors/AppError";
import { getClient } from "../../config/database";
import { env } from "../../config/env";
import { getEmailSender } from "../../shared/email/emailSender";
import { CustomersService } from "../customers/customers.service";
import {
    LoginInput,
    RegisterInput,
    RegisterResult,
    ResendVerificationInput,
    User,
    UserRole,
    VerifyEmailInput,
} from "./auth.model";
import { AuthRepository } from "./auth.repository";
import { PendingRegistration } from "./pendingRegistration.model";
import { PendingRegistrationRepository } from "./pendingRegistration.repository";

const RESEND_COOLDOWN_MS = 60 * 1000;
/** Máximo de correos por solicitud pendiente; el contador se reinicia cuando la solicitud vence. */
const MAX_VERIFICATION_EMAILS = 5;

export class AuthService {
    private readonly authRepository = new AuthRepository();
    private readonly pendingRepository = new PendingRegistrationRepository();
    private readonly customersService = new CustomersService();

    async register(data: RegisterInput): Promise<RegisterResult> {
        const name = this.requireString(data.name, "name");
        const email = this.requireEmail(data.email);
        const password = this.requirePassword(data.password);
        const role = data.role === undefined ? "CUSTOMER" : this.requireRole(data.role);

        if (role !== "CUSTOMER") {
            throw new ForbiddenError("El registro público solo permite crear usuarios con rol CUSTOMER");
        }

        const existingUser = await this.authRepository.findByEmail(email);
        if (existingUser) {
            throw new BadRequestError("Ya existe un usuario con ese correo electrónico");
        }

        this.customersService.validateRegistrationData({ phone: data.phone, address: data.address });

        const pending = await this.pendingRepository.findByEmail(email);
        if (pending && !this.canSendVerification(pending)) {
            // Respuesta idéntica para no revelar el límite ni facilitar el envío masivo de correos.
            return this.registerResult(email);
        }

        const { token, tokenHash } = this.createVerificationToken();
        const now = new Date();
        await this.pendingRepository.upsert({
            email,
            name,
            passwordHash: await bcrypt.hash(password, 10),
            phone: typeof data.phone === "string" && data.phone.trim() ? data.phone.trim() : undefined,
            address: data.address ?? undefined,
            tokenHash,
            expiresAt: this.verificationExpiry(now),
            sendCount: (pending?.sendCount ?? 0) + 1,
            lastSentAt: now,
            updatedAt: now,
        });
        await this.sendVerificationEmail(email, name, token);

        return this.registerResult(email);
    }

    async verifyEmail(data: VerifyEmailInput): Promise<{ user: Omit<User, "password">; token: string }> {
        const token = this.requireString(data.token, "token");
        const password = this.requireString(data.password, "password");

        const pending = await this.pendingRepository.findValidByTokenHash(this.hashToken(token));
        if (!pending) {
            throw new BadRequestError("El enlace de verificación no es válido o ya venció. Solicita uno nuevo.");
        }

        // La contraseña confirma que quien abre el enlace es quien hizo el registro.
        if (!(await bcrypt.compare(password, pending.passwordHash))) {
            throw new BadRequestError(
                "La contraseña no coincide con la usada al registrarte. Si no reconoces este registro, vuelve a registrarte."
            );
        }

        const session = getClient().startSession();
        let user: User;
        try {
            user = await session.withTransaction(async () => {
                if (await this.authRepository.findByEmail(pending.email)) {
                    throw new BadRequestError("Esta cuenta ya fue verificada. Inicia sesión.");
                }

                const now = new Date();
                const created = await this.authRepository.create({
                    name: pending.name,
                    email: pending.email,
                    password: pending.passwordHash,
                    role: "CUSTOMER",
                    isActive: true,
                    emailVerifiedAt: now,
                    createdAt: now,
                    updatedAt: now,
                }, session);

                const customerId = await this.customersService.linkOrCreateForVerifiedUser({
                    userId: created._id as ObjectId,
                    name: pending.name,
                    email: pending.email,
                    phone: pending.phone,
                    address: pending.address,
                }, session);
                await this.authRepository.setCustomer(created._id as ObjectId, customerId, session);
                await this.pendingRepository.deleteByEmail(pending.email, session);

                return { ...created, customerId };
            });
        } catch (error) {
            if (this.isDuplicateKeyError(error)) {
                throw new BadRequestError("Esta cuenta ya fue verificada. Inicia sesión.");
            }
            throw error;
        } finally {
            await session.endSession();
        }

        const jwtToken = this.signToken({
            userId: String(user._id),
            email: user.email,
            role: user.role,
        });
        const { password: _password, ...userWithoutPassword } = user;
        return { user: userWithoutPassword, token: jwtToken };
    }

    async resendVerification(data: ResendVerificationInput): Promise<{ message: string }> {
        const message = "Si hay un registro pendiente para ese correo, te enviamos un nuevo enlace de verificación.";
        const email = this.requireEmail(data.email);

        const pending = await this.pendingRepository.findByEmail(email);
        if (!pending || !this.canSendVerification(pending)) {
            return { message };
        }

        const { token, tokenHash } = this.createVerificationToken();
        const now = new Date();
        await this.pendingRepository.upsert({
            ...this.withoutMeta(pending),
            tokenHash,
            expiresAt: this.verificationExpiry(now),
            sendCount: pending.sendCount + 1,
            lastSentAt: now,
            updatedAt: now,
        });
        await this.sendVerificationEmail(email, pending.name, token);
        return { message };
    }

    async login(data: LoginInput): Promise<{ user: Omit<User, "password">; token: string }> {
        const email = this.requireEmail(data.email);
        const password = this.requireString(data.password, "password");

        const user = await this.authRepository.findByEmail(email);
        if (!user) {
            throw new BadRequestError("Credenciales inválidas");
        }

        const isPasswordValid = await bcrypt.compare(password, user.password);
        if (!isPasswordValid) {
            throw new BadRequestError("Credenciales inválidas");
        }

        if (!user.isActive) {
            throw new BadRequestError("Este usuario está inactivo");
        }

        const token = this.signToken({
            userId: String(user._id),
            email: user.email,
            role: user.role,
        });

        const { password: _password, ...userWithoutPassword } = user;
        return { user: userWithoutPassword, token };
    }

    async me(userId: string): Promise<Omit<User, "password">> {
        const objectId = this.toObjectId(userId);
        const user = await this.authRepository.findById(objectId);
        if (!user) {
            throw new NotFoundError("Usuario no encontrado");
        }

        const { password: _password, ...userWithoutPassword } = user;
        return userWithoutPassword;
    }

    async logout(): Promise<{ message: string }> {
        return { message: "Sesión cerrada correctamente" };
    }

    private registerResult(email: string): RegisterResult {
        return {
            message: "Te enviamos un correo para verificar tu cuenta. Revisa tu bandeja de entrada y la carpeta de spam.",
            email,
        };
    }

    private canSendVerification(pending: PendingRegistration): boolean {
        const elapsed = Date.now() - pending.lastSentAt.getTime();
        return elapsed >= RESEND_COOLDOWN_MS && pending.sendCount < MAX_VERIFICATION_EMAILS;
    }

    private createVerificationToken(): { token: string; tokenHash: string } {
        const token = randomBytes(32).toString("base64url");
        return { token, tokenHash: this.hashToken(token) };
    }

    private hashToken(token: string): string {
        return createHash("sha256").update(token).digest("hex");
    }

    private verificationExpiry(from: Date): Date {
        return new Date(from.getTime() + env.emailVerificationTtlHours * 60 * 60 * 1000);
    }

    private withoutMeta(pending: PendingRegistration): Omit<PendingRegistration, "_id" | "createdAt"> {
        const { _id: _id, createdAt: _createdAt, ...rest } = pending;
        return rest;
    }

    private async sendVerificationEmail(email: string, name: string, token: string): Promise<void> {
        const link = `${env.frontendUrl}/verify-email?token=${encodeURIComponent(token)}`;
        const hours = env.emailVerificationTtlHours;
        const safeName = this.escapeHtml(name);
        await getEmailSender().send({
            to: { email, name },
            subject: "Confirma tu cuenta en Tu Stickerr",
            text: [
                `Hola ${name},`,
                "",
                "Para activar tu cuenta en Tu Stickerr abre este enlace y confirma tu contraseña:",
                link,
                "",
                `El enlace vence en ${hours} horas.`,
                "Si no creaste esta cuenta, ignora este mensaje.",
            ].join("\n"),
            html: `
                <p>Hola ${safeName},</p>
                <p>Para activar tu cuenta en Tu Stickerr abre este enlace y confirma tu contraseña:</p>
                <p><a href="${link}">Verificar mi correo</a></p>
                <p>El enlace vence en ${hours} horas.</p>
                <p>Si no creaste esta cuenta, ignora este mensaje.</p>
            `,
        });
    }

    private escapeHtml(value: string): string {
        return value
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    }

    private isDuplicateKeyError(error: unknown): boolean {
        return typeof error === "object" && error !== null && (error as { code?: unknown }).code === 11000;
    }

    private requirePassword(value: unknown): string {
        if (typeof value !== "string" || value.length < 8) {
            throw new BadRequestError("La contraseña debe tener al menos 8 caracteres");
        }
        if (value.length > 72) {
            throw new BadRequestError("La contraseña no puede superar 72 caracteres");
        }
        return value;
    }

    private signToken(payload: Record<string, string>): string {
        const secret = process.env.JWT_SECRET;
        if (!secret) {
            throw new BadRequestError("JWT_SECRET no está configurado");
        }

        return jwt.sign(payload, secret, { expiresIn: "7d" });
    }

    private requireString(value: unknown, field: string): string {
        if (typeof value !== "string" || value.trim() === "") {
            throw new BadRequestError(`El campo '${field}' es obligatorio y debe ser texto no vacío`);
        }
        return value.trim();
    }

    private requireEmail(value: unknown): string {
        const email = this.requireString(value, "email");
        const regex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!regex.test(email)) {
            throw new BadRequestError("El correo electrónico no tiene un formato válido");
        }
        return email.toLowerCase();
    }

    private requireRole(value: unknown): UserRole {
        const roles: UserRole[] = ["CUSTOMER", "ADMIN", "SALES", "DESIGNER", "PRODUCTION"];
        if (typeof value !== "string" || !roles.includes(value as UserRole)) {
            throw new BadRequestError("El rol no es válido");
        }
        return value as UserRole;
    }

    private toObjectId(id: string): ObjectId {
        if (!ObjectId.isValid(id)) {
            throw new BadRequestError(`Identificador inválido: ${id}`);
        }
        return new ObjectId(id);
    }
}
