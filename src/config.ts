export type Range = [min: number, max: number];

export type Config = {
  port: number;
  databaseUrl: string;
  sessionDays: number;
  partnerKey: string;
  gatewayFastMs: Range;
  gatewaySlowMs: Range;
  runWorker: boolean;
};

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  return {
    port: positiveInt(env.PORT, 3000),
    databaseUrl: env.DATABASE_URL ?? 'postgres://catraca:catraca@localhost:5432/catraca',
    sessionDays: positiveInt(env.SESSION_DAYS, 7),
    partnerKey: env.PARTNER_KEY ?? 'catraca-parceiro-local',
    // Folga até os limites de 5 s e 40 s, para caber o intervalo do worker.
    gatewayFastMs: range(env.GATEWAY_FAST_MS, [2000, 4000]),
    gatewaySlowMs: range(env.GATEWAY_SLOW_MS, [31_000, 38_000]),
    runWorker: true,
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

function range(value: string | undefined, fallback: Range): Range {
  if (value === undefined) return fallback;
  const [, min, max] = (/^(\d+)-(\d+)$/.exec(value) ?? []).map(Number);
  if (min === undefined || max === undefined || min > max) {
    throw new Error(`Expected a range like "2000-4000" in the environment, got "${value}"`);
  }
  return [min, max];
}
