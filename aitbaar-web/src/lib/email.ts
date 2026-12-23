import nodemailer, { type Transporter } from "nodemailer";

interface Mail {
  to: string;
  subject: string;
  text: string;
}

let transport: Transporter | null = null;

function getTransport() {
  const host = process.env.EMAIL_SERVER_HOST;
  if (!host) return null;
  transport ??= nodemailer.createTransport({
    host,
    port: Number(process.env.EMAIL_SERVER_PORT ?? 587),
    secure: Number(process.env.EMAIL_SERVER_PORT ?? 587) === 465,
    auth: process.env.EMAIL_SERVER_USER
      ? { user: process.env.EMAIL_SERVER_USER, pass: process.env.EMAIL_SERVER_PASSWORD }
      : undefined,
  });
  return transport;
}

export async function sendEmail(mail: Mail): Promise<void> {
  const t = getTransport();
  if (!t) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("Email is not configured (EMAIL_SERVER_HOST missing)");
    }
    // Development only: surface the message in the server console.
    console.info(`[email:dev] to=${mail.to} subject="${mail.subject}"\n${mail.text}`);
    return;
  }
  await t.sendMail({
    from: process.env.EMAIL_FROM ?? "Aitbaar <no-reply@localhost>",
    to: mail.to,
    subject: mail.subject,
    text: mail.text,
  });
}
