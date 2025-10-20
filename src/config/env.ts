// src/config/env.ts
import { z } from "zod";

const EnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().default(3000),
  LOG_LEVEL: z.string().default("info"),

  // Auth
  JWT_SECRET: z.string().min(32, "JWT_SECRET deve ter pelo menos 32 caracteres"),

  // Forma 1 (URL única)
  DATABASE_URL: z.string().url().optional(),

  // Forma 2 (campos separados)
  PGHOST: z.string().optional(),
  PGPORT: z.coerce.number().optional(),
  PGUSER: z.string().optional(),
  PGPASSWORD: z.string().optional(),
  PGDATABASE: z.string().optional(),
  PGSSL: z.string().optional(), // "true" / "false"
})
.superRefine((val, ctx) => {
  const hasUrl = !!val.DATABASE_URL;
  const hasFields =
    !!val.PGHOST && !!val.PGPORT && !!val.PGUSER && !!val.PGPASSWORD && !!val.PGDATABASE;

  if (!hasUrl && !hasFields) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message:
        "Defina DATABASE_URL OU todos PGHOST, PGPORT, PGUSER, PGPASSWORD, PGDATABASE.",
    });
  }
});

export type Env = z.infer<typeof EnvSchema>;

export function loadEnv(): Env {
  const parsed = EnvSchema.safeParse(process.env);
  if (!parsed.success) {
    // Não usar process.exit em testes — deixe o erro subir
    console.error(parsed.error.format());
    throw new Error("Variáveis de ambiente inválidas.");
  }
  return parsed.data;
}

/** Helper para saber se estamos usando URL única */
export function usingDatabaseUrl(env: Env) {
  return !!env.DATABASE_URL;
}

/** Converte PGSSL string -> boolean */
export function parsePgSsl(env: Env): boolean {
  return String(env.PGSSL ?? "false").toLowerCase() === "true";
}
