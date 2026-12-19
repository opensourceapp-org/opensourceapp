import { Resend } from "resend";
import { requireEmailEnv, type EmailEnv } from "@/lib/email/env";

export type SendEmailInput = {
  to: string;
  subject: string;
  html: string;
  text: string;
  idempotencyKey: string;
};

export type SendEmailResult =
  | { ok: true; id: string }
  | { ok: false; error: string; retryable: boolean };

type ResendClient = {
  emails: {
    send: (
      payload: {
        from: string;
        to: string[];
        subject: string;
        html: string;
        text: string;
        replyTo: string;
      },
      options?: { idempotencyKey?: string },
    ) => Promise<{ data: { id: string } | null; error: { message: string; name?: string } | null }>;
  };
};

let cachedClient: ResendClient | null = null;
let cachedEnv: EmailEnv | null = null;

export function resetResendClientForTests() {
  cachedClient = null;
  cachedEnv = null;
}

export function initResend(options?: {
  env?: Record<string, string | undefined>;
  client?: ResendClient;
}): { client: ResendClient; env: EmailEnv } {
  if (options?.client && options.env) {
    cachedClient = options.client;
    cachedEnv = requireEmailEnv(options.env);
    return { client: cachedClient, env: cachedEnv };
  }

  const env = requireEmailEnv(options?.env ?? process.env);
  if (cachedClient && cachedEnv && cachedEnv.RESEND_API_KEY === env.RESEND_API_KEY) {
    return { client: cachedClient, env: cachedEnv };
  }

  cachedEnv = env;
  cachedClient = options?.client ?? (new Resend(env.RESEND_API_KEY) as unknown as ResendClient);
  return { client: cachedClient, env };
}

function sanitizeProviderError(error: unknown): string {
  if (!error) return "Unknown email provider error";
  if (typeof error === "string") return error.slice(0, 500);
  if (error instanceof Error) return error.message.slice(0, 500);
  if (typeof error === "object" && "message" in error) {
    return String((error as { message: unknown }).message).slice(0, 500);
  }
  return "Unknown email provider error";
}

export async function sendTransactionalEmail(
  input: SendEmailInput,
  options?: { env?: Record<string, string | undefined>; client?: ResendClient },
): Promise<SendEmailResult> {
  let env: EmailEnv;
  let client: ResendClient;
  try {
    ({ env, client } = initResend(options));
  } catch (error) {
    return {
      ok: false,
      error: sanitizeProviderError(error),
      retryable: false,
    };
  }

  try {
    const result = await client.emails.send(
      {
        from: env.EMAIL_FROM,
        to: [input.to],
        subject: input.subject,
        html: input.html,
        text: input.text,
        replyTo: env.SUPPORT_EMAIL,
      },
      { idempotencyKey: input.idempotencyKey },
    );

    if (result.error) {
      const message = sanitizeProviderError(result.error);
      const name = result.error.name ?? "";
      const retryable =
        name === "concurrent_idempotent_requests" ||
        /timeout|temporar|unavailable|429|5\d\d/i.test(message);
      console.error("Resend send failed", {
        name,
        message,
        toDomain: input.to.split("@")[1] ?? "unknown",
      });
      return { ok: false, error: message, retryable: retryable || true };
    }

    const id = result.data?.id;
    if (!id) {
      return {
        ok: false,
        error: "Resend accepted the request without a message id",
        retryable: true,
      };
    }
    return { ok: true, id };
  } catch (error) {
    const message = sanitizeProviderError(error);
    console.error("Resend send threw", {
      message,
      toDomain: input.to.split("@")[1] ?? "unknown",
    });
    return { ok: false, error: message, retryable: true };
  }
}
