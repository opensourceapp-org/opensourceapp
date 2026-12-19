import { z } from "zod";

const fromAddressSchema = z
  .string()
  .trim()
  .min(3)
  .refine(
    (value) => {
      const angle = value.match(/<([^>]+)>/);
      const email = (angle?.[1] ?? value).trim();
      return z.string().email().safeParse(email).success;
    },
    { message: "EMAIL_FROM must be an email or Name <email> address" },
  );

const emailEnvSchema = z.object({
  RESEND_API_KEY: z.string().trim().min(1, "RESEND_API_KEY is required"),
  EMAIL_FROM: fromAddressSchema,
  SUPPORT_EMAIL: z.string().trim().email("SUPPORT_EMAIL must be a valid email"),
  APP_URL: z.string().trim().url("APP_URL must be a valid URL"),
});

export type EmailEnv = z.infer<typeof emailEnvSchema>;

export function readEmailEnv(
  env: Record<string, string | undefined> = process.env,
): { ok: true; value: EmailEnv } | { ok: false; error: string } {
  const parsed = emailEnvSchema.safeParse({
    RESEND_API_KEY: env.RESEND_API_KEY,
    EMAIL_FROM: env.EMAIL_FROM,
    SUPPORT_EMAIL: env.SUPPORT_EMAIL,
    APP_URL: env.APP_URL,
  });
  if (!parsed.success) {
    const message = parsed.error.issues
      .map((issue) => issue.message)
      .join("; ");
    return { ok: false, error: message };
  }
  return { ok: true, value: parsed.data };
}

export function requireEmailEnv(
  env: Record<string, string | undefined> = process.env,
): EmailEnv {
  const result = readEmailEnv(env);
  if (!result.ok) {
    throw new Error(`Email is not configured: ${result.error}`);
  }
  return result.value;
}
