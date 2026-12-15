// Disposable synthetic PostgreSQL only. Never loads repository dotenv/config.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const temp = mkdtempSync(path.join(tmpdir(), 'datalyst-pg-smoke-'));
const socket = path.join(temp, 'socket');
mkdirSync(socket, { mode: 0o700 });
const cluster = path.join(temp, 'cluster');
const url = `postgresql://datalyst_smoke@localhost:55439/datalyst_smoke?host=${encodeURIComponent(socket)}`;
// Allowlist instead of inheriting DB URLs, PG service/passfiles or app secrets.
const env = { PATH: process.env.PATH, HOME: temp, TMPDIR: temp, LANG: 'C.UTF-8', DATABASE_URL: url, DATALYST_LOCAL_PG_URL: url, NODE_ENV: 'test', NO_COLOR: '1', FORCE_COLOR: '0' };
let started = false;
function run(command, args, input, cwd = temp) {
  const result = spawnSync(command, args, { cwd, env, input, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
  if (result.error || result.status !== 0) throw new Error(`${command} failed: ${result.error ?? ''}\n${result.stderr}\n${result.stdout}`);
  return result.stdout;
}
function sql(input) { return run('psql', ['-X', '-v', 'ON_ERROR_STOP=1', '-h', socket, '-p', '55439', '-U', 'datalyst_smoke', '-d', 'datalyst_smoke'], input); }
try {
  run('initdb', ['-D', cluster, '-U', 'datalyst_smoke', '--auth=trust', '--no-locale']);
  run('pg_ctl', ['-D', cluster, '-l', path.join(temp, 'server.log'), '-o', `-c listen_addresses='' -c unix_socket_directories='${socket}' -c unix_socket_permissions=0700 -p 55439`, '-w', 'start']);
  started = true;
  run('createdb', ['-h', socket, '-p', '55439', '-U', 'datalyst_smoke', 'datalyst_smoke']);
  const config = path.join(temp, 'prisma.config.ts');
  writeFileSync(config, `import { defineConfig } from ${JSON.stringify(path.join(root, 'node_modules/prisma/config.js'))};\nexport default defineConfig({ schema: ${JSON.stringify(path.join(root, 'prisma/schema.prisma'))}, engine: 'classic', datasource: { url: ${JSON.stringify(url)} } });\n`);
  const baseline = run(process.execPath, [path.join(root, 'node_modules/prisma/build/index.js'), 'migrate', 'diff', '--config', config, '--from-empty', '--to-schema', path.join(root, 'prisma/schema.prisma'), '--script']);
  run(process.execPath, [path.join(root, 'node_modules/prisma/build/index.js'), 'generate', '--config', config]);
  sql(baseline);
  // Render current schema offline, then simulate the pre-study baseline.
  sql('DROP TABLE "StudyFreeze", "StudyAuditEvent", "StudyReceipt", "StudyConsent", "StudyParticipant", "StudyMember", "Study" CASCADE; DROP TYPE "StudyReceiptState", "StudyRole", "StudyStatus"; CREATE ROLE anon; CREATE ROLE authenticated; ALTER DEFAULT PRIVILEGES GRANT ALL ON TABLES TO anon, authenticated;');
  const migration = readFileSync(path.join(root, 'prisma/migrations/20261007120000_add_studies/migration.sql'), 'utf8');
  sql(migration);
  sql(migration);
  const v2Migration = readFileSync(path.join(root, 'prisma/migrations/20261130120000_study_v2_contract/migration.sql'), 'utf8');
  sql(v2Migration);
  sql('GRANT SELECT ON "StudyFreeze" TO PUBLIC; GRANT SELECT ("actorRef") ON "StudyAuditEvent" TO anon;');
  sql(v2Migration);
  const generationsMigration = readFileSync(path.join(root, 'prisma/migrations/20261130180000_study_receipt_generations/migration.sql'), 'utf8');
  sql(generationsMigration);
  sql(generationsMigration);
  const nonceMigration = readFileSync(path.join(root, 'prisma/migrations/20261130200000_study_receipt_nonce_index/migration.sql'), 'utf8');
  sql(nonceMigration);
  sql(nonceMigration);
  const retryMigration = readFileSync(path.join(root, 'prisma/migrations/20261130210000_study_receipt_retry_attempts/migration.sql'), 'utf8');
  sql(retryMigration);
  sql(retryMigration);
  for (const name of ['20261201000000_study_lifecycle_state', '20261201010000_study_audit_restricted_text', '20261201020000_habit_entry_study_evidence_index', '20261201050000_study_retention_purge_index', '20261201060000_study_freeze_enrolment_index']) {
    const migration = readFileSync(path.join(root, `prisma/migrations/${name}/migration.sql`), 'utf8');
    sql(migration);
    sql(migration);
  }
  sql(`DO $$ BEGIN
    IF has_table_privilege('anon', '"StudyFreeze"', 'SELECT') OR has_column_privilege('anon', '"StudyAuditEvent"', 'actorRef', 'SELECT')
      THEN RAISE EXCEPTION 'V2 grants not revoked'; END IF;
  END $$;`);
  const proofMigration = readFileSync(path.join(root, 'prisma/migrations/20261007153000_experiment_attestations/migration.sql'), 'utf8');
  sql('GRANT ALL ON "ExperimentAttestation" TO anon, authenticated;');
  sql(proofMigration);
  sql(proofMigration);
  sql(`DO $$ BEGIN
    IF NOT (SELECT relrowsecurity FROM pg_class WHERE relname = 'ExperimentAttestation')
      OR has_table_privilege('anon', '"ExperimentAttestation"', 'SELECT')
      OR has_table_privilege('authenticated', '"ExperimentAttestation"', 'SELECT')
      THEN RAISE EXCEPTION 'Frozen evidence must be server-only'; END IF;
    END $$;`);
  const checks = sql(`SELECT count(*) FROM pg_class WHERE relname IN ('Study','StudyMember','StudyParticipant','StudyConsent','StudyFreeze','StudyAuditEvent','StudyReceipt') AND relrowsecurity;
    SELECT has_table_privilege('anon', '"StudyParticipant"', 'SELECT'), has_table_privilege('authenticated', '"StudyConsent"', 'SELECT');`);
  console.log('Migration first application + replay succeeded; RLS/grants:', checks.trim());
  const result = run(process.execPath, [path.join(root, 'node_modules/vitest/vitest.mjs'), 'run', '--no-file-parallelism', 'src/studies/postgres.integration.test.ts', 'src/cloud/research/receipts.postgres.test.ts', 'src/cloud/research/report.postgres.test.ts'], undefined, root);
  console.log(result);
  if (!/Tests\s+10 passed/.test(result)) throw new Error('The isolated PostgreSQL integration tests did not all execute');
  // A4 hot paths: public report receipt, freeze read, reviewer export audit keyset, retention purge scan.
  sql(`INSERT INTO "Study" ("id","name","joinCode","protocol","protocolHash","status","updatedAt")
    SELECT 'a4-fill-'||g,'fill','a4-fill-'||g,'{}'::jsonb,'fill-hash',
      CASE WHEN g <= 5 THEN 'REPORTED'::"StudyStatus" ELSE 'DRAFT'::"StudyStatus" END, now()
    FROM generate_series(1,400) g ON CONFLICT DO NOTHING;
    INSERT INTO "StudyReceipt" ("id","studyId","kind",sequence,generation,state,record,commitment,"refUid","chainId",signer,"updatedAt")
    SELECT 'a4-r-'||g,'a4-fill-'||((g % 5) + 1),'report',0,0,'FINAL','{}'::jsonb,'${'c'.repeat(64)}','0x${'00'.repeat(32)}',84532,'0x${'11'.repeat(20)}',now()
    FROM generate_series(1,5) g ON CONFLICT DO NOTHING;
    INSERT INTO "StudyFreeze" ("id","studyId",pseudonym,"participantDigest")
    SELECT 'a4-f-'||g,'a4-fill-'||((g % 100) + 1),'P-'||g,'${'d'.repeat(64)}' FROM generate_series(1,20000) g ON CONFLICT DO NOTHING;
    INSERT INTO "StudyAuditEvent" ("id","studyId",seq,type,"actorRole","actorKind","actorDigest",payload,"prevHash",hash)
    SELECT 'a4-a-'||g,'a4-fill-1',g,'SYNTHETIC','OWNER','human','${'e'.repeat(64)}','{}'::jsonb,'${'00'.repeat(32)}','${'f'.repeat(64)}'
    FROM generate_series(1,2000) g ON CONFLICT DO NOTHING;
    ANALYZE "Study", "StudyReceipt", "StudyFreeze", "StudyAuditEvent";`);
  const explain = (query, indexNames) => {
    const plan = sql(`EXPLAIN ${query}`);
    const allowed = Array.isArray(indexNames) ? indexNames : [indexNames];
    if (!allowed.some(name => plan.includes(name))) throw new Error(`A4 hot query did not use ${allowed.join(' or ')}:\n${plan}`);
  };
  explain(`SELECT "id" FROM "StudyReceipt" WHERE "studyId" = 'a4-fill-1' AND "kind" = 'report' AND state <> 'INVALIDATED_BY_REORG' ORDER BY sequence DESC, generation DESC LIMIT 1`, 'StudyReceipt_studyId_kind_sequence_generation_key');
  explain(`SELECT pseudonym FROM "StudyFreeze" WHERE "studyId" = 'a4-fill-1' ORDER BY pseudonym LIMIT 500`, 'StudyFreeze_studyId_pseudonym_key');
  explain(`SELECT seq FROM "StudyAuditEvent" WHERE "studyId" = 'a4-fill-1' AND seq > 0 ORDER BY seq LIMIT 500`, 'StudyAuditEvent_studyId_seq_key');
  explain(`SELECT id FROM "Study" WHERE "purgedAt" IS NULL AND "supersedingReportDue" = false AND status IN ('REPORTED','STOPPED') ORDER BY id LIMIT 50`, ['Study_status_purgedAt_id_idx', 'Study_status_purgedAt_idx']);
  console.log('A4 hot-path index plans verified');
} finally {
  if (started) {
    try { run('pg_ctl', ['-D', cluster, '-m', 'immediate', '-w', 'stop']); }
    catch (error) { console.error(error.message); process.exitCode = 1; }
  }
  rmSync(temp, { recursive: true, force: true });
}
