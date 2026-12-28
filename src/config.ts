export type Config = {
  port: number;
  databaseUrl: string;
  sessionDays: number;
  partnerKey: string;
};

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  return {
    port: positiveInt(env.PORT, 3000),
    databaseUrl: env.DATABASE_URL ?? 'postgres://catraca:catraca@localhost:5432/catraca',
    sessionDays: positiveInt(env.SESSION_DAYS, 7),
    partnerKey: env.PARTNER_KEY ?? 'catraca-parceiro-local',
  };
}

function positiveInt(value: string | undefined, fallback: number): number {
  if (value === undefined) return fallback;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 1) {
    throw new Error(`Expected a positive integer in the environment, got "${value}"`);
  }
  return parsed;
}
