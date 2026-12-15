import { spawn, spawnSync } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import type { AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";
import type { Pool } from "pg";
import { createApp } from "../../src/app";
import { signAccessToken } from "../../src/auth/tokens";
import { generateTestSecret } from "../helpers/app";
import {
  clearTestDatabase,
  connectTestDatabase,
  insertRoom,
  insertUser,
} from "../helpers/testDatabase";

// Usage : npm run test:perf            (tous les cas, met à jour resultats.md)
//         npm run test:perf -- TP36    (un ou plusieurs cas, sans toucher à resultats.md)

const TITLES: Record<string, string> = {
  TP30: "Référence : GET /api/health à 200 requêtes/s",
  TP31: "Vérification de disponibilité à 100 requêtes/s",
  TP32: "Historique court (5 réservations) à 100 requêtes/s",
  TP33: "Historique long (1 000 réservations) à 20 requêtes/s",
  TP34: "Réservations réparties sur 20 salles à 50 requêtes/s",
  TP35: "Réservations dans une seule salle à 50 requêtes/s",
  TP36: "50 utilisateurs en concurrence sur les 20 mêmes créneaux",
  TP37: "500 annulations par 10 utilisateurs simultanés",
  TP38: "Charge mixte jusqu'à 50 utilisateurs",
  TP39: "Pic de charge de 5 à 100 utilisateurs en 2 s",
  TP40: "Liste des 22 salles avec leur disponibilité à 100 requêtes/s",
};

const ROOM_COUNT = 20;
const USER_COUNT = 50;
const SHORT_HISTORY = 5;
const LONG_HISTORY = 1000;
const CANCELLABLE_COUNT = 500;
const HOUR = 60 * 60 * 1000;

const k6 = process.env.K6_PATH ?? "k6";
const jwtSecret = generateTestSecret();

interface Metric {
  values: Record<string, number>;
  thresholds?: Record<string, { ok: boolean }>;
}

interface CaseResult {
  id: string;
  passed: boolean;
  requests: number;
  rate: number;
  median: number;
  p95: number;
  max: number;
  thresholds: string[];
}

/** Remet la base de test dans un état identique avant chaque cas. */
async function seed(pool: Pool, caseId: string) {
  await clearTestDatabase(pool);

  const roomIds: string[] = [];
  for (let i = 0; i < ROOM_COUNT; i++) roomIds.push(await insertRoom(pool, `Salle ${i}`));
  const userIds: string[] = [];
  for (let i = 0; i < USER_COUNT; i++) userIds.push(await insertUser(pool, `perf-user-${i}`));
  const heavyUserId = await insertUser(pool, "perf-heavy-user");

  // Les historiques sont dans le passé, chacun dans sa salle, donc sans chevauchement.
  const historyRoomId = await insertRoom(pool, "Salle des historiques");
  await pool.query(
    `INSERT INTO bookings (user_id, room_id, start_at, end_at)
     SELECT u.id, $1, slot.start_at, slot.start_at + interval '1 hour'
     FROM unnest($2::uuid[]) WITH ORDINALITY AS u(id, position)
     CROSS JOIN generate_series(1, $3::int) AS n
     CROSS JOIN LATERAL (
       SELECT timestamptz '2020-01-01' + ((u.position * 100 + n) * interval '1 hour') AS start_at
     ) AS slot`,
    [historyRoomId, userIds, SHORT_HISTORY],
  );
  const heavyRoomId = await insertRoom(pool, "Salle du gros historique");
  await pool.query(
    `INSERT INTO bookings (user_id, room_id, start_at, end_at)
     SELECT $1, $2, timestamptz '2020-01-01' + n * interval '1 hour',
            timestamptz '2020-01-01' + (n + 1) * interval '1 hour'
     FROM generate_series(1, $3::int) AS n`,
    [heavyUserId, heavyRoomId, LONG_HISTORY],
  );

  // Demain à minuit UTC : tous les créneaux visés sont dans le futur.
  const firstSlot = Math.ceil(Date.now() / (24 * HOUR)) * 24 * HOUR;
  const cancellable: { id: string; owner: number }[] = [];
  // TP37 annule ces réservations ; TP40 s'en sert pour avoir une salle occupée à chaque créneau.
  if (caseId === "TP37" || caseId === "TP40") {
    const { rows } = await pool.query<{ id: string; user_id: string }>(
      `INSERT INTO bookings (user_id, room_id, start_at, end_at)
       SELECT ($1::uuid[])[1 + n % $2::int], $3,
              $4::timestamptz + n * interval '1 hour', $4::timestamptz + (n + 1) * interval '1 hour'
       FROM generate_series(1, $5::int) AS n RETURNING id, user_id`,
      [userIds, USER_COUNT, roomIds[0], new Date(firstSlot), CANCELLABLE_COUNT],
    );
    cancellable.push(...rows.map((row) => ({ id: row.id, owner: userIds.indexOf(row.user_id) })));
  }

  await pool.query("ANALYZE users, rooms, bookings");

  return {
    roomIds,
    tokens: userIds.map((id) => signAccessToken(id, jwtSecret)),
    heavyUserToken: signAccessToken(heavyUserId, jwtSecret),
    shortHistoryLength: SHORT_HISTORY,
    longHistoryLength: LONG_HISTORY,
    firstSlot,
    cancellable,
  };
}

function runK6(environment: Record<string, string>): Promise<{ code: number | null; output: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn(
      k6,
      ["run", "--quiet", "--no-usage-report", path.join(__dirname, "scenarios.js")],
      { env: { ...process.env, ...environment }, stdio: ["ignore", "pipe", "pipe"] },
    );
    let output = "";
    child.stdout.on("data", (chunk: Buffer) => (output += chunk.toString()));
    child.stderr.on("data", (chunk: Buffer) => (output += chunk.toString()));
    child.on("error", reject);
    child.on("close", (code) => resolve({ code, output }));
  });
}

async function runCase(pool: Pool, baseUrl: string, directory: string, id: string): Promise<CaseResult> {
  const dataFile = path.join(directory, `${id}-data.json`);
  const summaryFile = path.join(directory, `${id}-summary.json`);
  await writeFile(dataFile, JSON.stringify(await seed(pool, id)));

  const { code, output } = await runK6({
    BASE_URL: baseUrl,
    CASE: id,
    DATA_FILE: dataFile,
    SUMMARY_FILE: summaryFile,
  });
  // 99 = seuils non respectés ; tout autre code non nul est une erreur d'exécution.
  if (code !== 0 && code !== 99) {
    throw new Error(`k6 a échoué sur ${id} (code ${code}) :\n${output}`);
  }

  const { metrics } = JSON.parse(await readFile(summaryFile, "utf8")) as {
    metrics: Record<string, Metric>;
  };
  const thresholds = Object.entries(metrics).flatMap(([name, metric]) =>
    Object.entries(metric.thresholds ?? {}).map(
      ([rule, { ok }]) => `${ok ? "OK" : "ÉCHEC"} ${name} ${rule}`,
    ),
  );

  let passed = code === 0;
  if (id === "TP36") {
    // Vérifie en base, et pas seulement via les réponses HTTP, qu'il n'y a aucun doublon.
    const { rows } = await pool.query<{ count: number }>(
      "SELECT count(*)::int AS count FROM bookings WHERE start_at > now() AND cancelled_at IS NULL",
    );
    const ok = rows[0].count === 20;
    passed &&= ok;
    thresholds.push(`${ok ? "OK" : "ÉCHEC"} 20 réservations en base (trouvées : ${rows[0].count})`);
  }

  const duration = metrics.http_req_duration.values;
  return {
    id,
    passed,
    requests: metrics.http_reqs.values.count,
    rate: metrics.http_reqs.values.rate,
    median: duration.med,
    p95: duration["p(95)"],
    max: duration.max,
    thresholds,
  };
}

async function buildReport(pool: Pool, results: CaseResult[]): Promise<string> {
  const { rows } = await pool.query<{ server_version: string }>("SHOW server_version");
  const k6Version = spawnSync(k6, ["version"]).stdout.toString().match(/v\d+\.\d+\.\d+/)?.[0];
  const table = results.map(
    (r) =>
      `| ${r.id} | ${TITLES[r.id]} | ${r.requests} | ${r.rate.toFixed(0)} | ${r.median.toFixed(1)} | ${r.p95.toFixed(1)} | ${r.max.toFixed(1)} | ${r.passed ? "Réussi" : "Échec"} |`,
  );
  const details = results.map(
    (r) => `### ${r.id}\n\n${r.thresholds.map((threshold) => `- ${threshold}`).join("\n")}\n`,
  );

  return `# Résultats des tests de performance

Fichier généré par \`npm run test:perf\` : ne pas le modifier à la main.

- Date : ${new Date().toISOString()}
- Machine : ${os.cpus()[0].model.trim()}, ${os.cpus().length} cœurs logiques, ${Math.round(os.totalmem() / 1024 ** 3)} Go de RAM, ${os.version()}
- Versions : Node ${process.version}, PostgreSQL ${rows[0].server_version}, k6 ${k6Version}
- Conditions : k6, l'API et PostgreSQL tournent sur la même machine, sans latence réseau.

| Cas | Scénario | Requêtes | Req/s | Médiane (ms) | p95 (ms) | Max (ms) | Résultat |
|---|---|---|---|---|---|---|---|
${table.join("\n")}

## Détail des seuils

${details.join("\n")}`;
}

async function main(): Promise<void> {
  const requested = process.argv.slice(2);
  const ids = requested.length > 0 ? requested : Object.keys(TITLES);
  const unknown = ids.filter((id) => !(id in TITLES));
  if (unknown.length > 0) throw new Error(`Cas inconnus : ${unknown.join(", ")}`);
  if (spawnSync(k6, ["version"]).error) {
    throw new Error("k6 est introuvable : installez-le ou renseignez K6_PATH.");
  }

  const pool = await connectTestDatabase();
  const directory = await mkdtemp(path.join(os.tmpdir(), "moyenbooking-perf-"));
  const server = createApp({ db: pool, jwtSecret }).listen(0, "127.0.0.1");

  try {
    await new Promise<void>((resolve, reject) => {
      server.once("listening", resolve);
      server.once("error", reject);
    });
    const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

    const results: CaseResult[] = [];
    for (const id of ids) {
      const result = await runCase(pool, baseUrl, directory, id);
      results.push(result);
      console.log(
        `${result.passed ? "RÉUSSI" : "ÉCHEC "} ${id} ${TITLES[id]} - ${result.requests} requêtes, p95 ${result.p95.toFixed(1)} ms`,
      );
      for (const line of result.thresholds.filter((t) => t.startsWith("ÉCHEC"))) {
        console.log(`         ${line}`);
      }
    }

    if (requested.length === 0) {
      await writeFile(path.join(__dirname, "resultats.md"), await buildReport(pool, results));
    }
    console.log(`${results.filter((r) => r.passed).length}/${results.length} cas réussis`);
    if (results.some((result) => !result.passed)) process.exitCode = 1;
  } finally {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
    await clearTestDatabase(pool);
    await pool.end();
    await rm(directory, { recursive: true, force: true });
  }
}

void main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
