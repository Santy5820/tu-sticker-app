import { env } from "../../config/env";
import { AppError } from "../errors/AppError";

export interface EmailMessage {
    to: { email: string; name?: string };
    subject: string;
    html: string;
    text: string;
}

export interface EmailSender {
    send(message: EmailMessage): Promise<void>;
}

/**
 * Solo para desarrollo: imprime el correo en consola en lugar de enviarlo.
 */
class ConsoleEmailSender implements EmailSender {
    async send(message: EmailMessage): Promise<void> {
        console.log(
            `\n[email:console] Para: ${message.to.email}\nAsunto: ${message.subject}\n${message.text}\n`
        );
    }
}

/**
 * Envío mediante la API transaccional de Brevo usando fetch nativo.
 * Funciona con un remitente individual verificado (no requiere dominio propio).
 */
class BrevoEmailSender implements EmailSender {
    constructor(
        private readonly apiKey: string,
        private readonly fromAddress: string,
        private readonly fromName: string,
    ) { }

    async send(message: EmailMessage): Promise<void> {
        let response: Response;
        try {
            response = await fetch("https://api.brevo.com/v3/smtp/email", {
                method: "POST",
                headers: {
                    "api-key": this.apiKey,
                    "content-type": "application/json",
                    accept: "application/json",
                },
                body: JSON.stringify({
                    sender: { email: this.fromAddress, name: this.fromName },
                    to: [{ email: message.to.email, name: message.to.name }],
                    subject: message.subject,
                    htmlContent: message.html,
                    textContent: message.text,
                }),
                signal: AbortSignal.timeout(10_000),
            });
        } catch (error) {
            console.error("[email:brevo] Error de red al enviar el correo", error);
            throw new AppError("No fue posible enviar el correo. Inténtalo nuevamente.", 502);
        }

        if (!response.ok) {
            const detail = await response.text().catch(() => "");
            console.error(`[email:brevo] Respuesta ${response.status}: ${detail}`);
            throw new AppError("No fue posible enviar el correo. Inténtalo nuevamente.", 502);
        }
    }
}

let sender: EmailSender | undefined;

export const getEmailSender = (): EmailSender => {
    if (sender) return sender;

    if (env.emailProvider === "brevo") {
        if (!env.brevoApiKey || !env.emailFromAddress) {
            throw new AppError("El envío de correos no está configurado", 503);
        }
        sender = new BrevoEmailSender(env.brevoApiKey, env.emailFromAddress, env.emailFromName);
        return sender;
    }

    if (env.emailProvider === "console" && env.nodeEnv !== "production") {
        sender = new ConsoleEmailSender();
        return sender;
    }

    throw new AppError("El envío de correos no está configurado", 503);
};
