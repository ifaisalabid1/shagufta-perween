import { S3Client } from "bun";
import { mkdirSync, readdirSync, rmSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { createSqliteConnection } from "#lib/server/db/client.ts";

export interface BackupResult {
  destination: "r2" | "local";
  location: string;
  sizeBytes: number;
  prunedCount: number;
}

function formatBackupStamp(date: Date): { year: string; month: string; stamp: string } {
  const year = String(date.getUTCFullYear());
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  const hour = String(date.getUTCHours()).padStart(2, "0");
  const minute = String(date.getUTCMinutes()).padStart(2, "0");
  const second = String(date.getUTCSeconds()).padStart(2, "0");
  return {
    year,
    month,
    stamp: `${year}${month}${day}-${hour}${minute}${second}`
  };
}

function pruneOldLocalBackups(localDir: string, retentionDays: number, nowMs: number): number {
  if (!Number.isFinite(retentionDays) || retentionDays <= 0) {
    return 0;
  }

  const cutoffMs = nowMs - retentionDays * 86_400_000;
  let prunedCount = 0;

  for (const entry of readdirSync(localDir)) {
    if (!entry.startsWith("app-") || !entry.endsWith(".db.gz")) {
      continue;
    }

    const filePath = join(localDir, entry);
    try {
      const stats = statSync(filePath);
      if (stats.isFile() && stats.mtimeMs < cutoffMs) {
        rmSync(filePath, { force: true });
        prunedCount += 1;
      }
    } catch {
      // Ignore concurrent deletion or stat failures during retention cleanup
    }
  }

  return prunedCount;
}

export async function runBackup(): Promise<BackupResult> {
  const dbPath = process.env.DATABASE_URL?.trim() || "./data/app.db";
  const now = new Date();
  const { year, month, stamp } = formatBackupStamp(now);

  // Store temp snapshot on disk next to the database instead of /tmp (tmpfs in RAM on Debian 13)
  const tempDir = process.env.BACKUP_TMP_DIR?.trim() || dirname(dbPath);
  mkdirSync(tempDir, { recursive: true });
  const tempSnapshotPath = join(
    tempDir,
    `.backup-tmp-${stamp}-${crypto.randomUUID().slice(0, 8)}.db`
  );

  const { sqlite } = createSqliteConnection(dbPath);

  try {
    sqlite.query("VACUUM INTO ?").run(tempSnapshotPath);
    const rawBytes = await Bun.file(tempSnapshotPath).bytes();
    const gzBytes = Bun.gzipSync(rawBytes);

    const accountId = process.env.R2_ACCOUNT_ID?.trim() ?? "";
    const accessKeyId = process.env.R2_ACCESS_KEY_ID?.trim() ?? "";
    const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY?.trim() ?? "";
    const privateBucket = process.env.R2_PRIVATE_BUCKET?.trim() ?? "";

    if (accountId && accessKeyId && secretAccessKey && privateBucket) {
      const objectKey = `backups/${year}/${month}/app-${stamp}.db.gz`;
      const client = new S3Client({
        accessKeyId,
        secretAccessKey,
        bucket: privateBucket,
        endpoint: `https://${accountId}.r2.cloudflarestorage.com`
      });

      await client.file(objectKey).write(gzBytes, { type: "application/gzip" });
      console.log(
        `Uploaded SQLite backup (${gzBytes.byteLength} bytes) to r2://${privateBucket}/${objectKey}`
      );
      return {
        destination: "r2",
        location: objectKey,
        sizeBytes: gzBytes.byteLength,
        prunedCount: 0
      };
    }

    const localDir = process.env.BACKUP_LOCAL_DIR?.trim() || "./data/backups";
    mkdirSync(localDir, { recursive: true });
    const localPath = join(localDir, `app-${stamp}.db.gz`);
    await Bun.write(localPath, gzBytes);

    const rawRetention = process.env.BACKUP_LOCAL_RETENTION_DAYS?.trim();
    const retentionDays =
      rawRetention !== undefined && rawRetention !== "" ? Number(rawRetention) : 14;
    const prunedCount = pruneOldLocalBackups(localDir, retentionDays, now.getTime());

    console.log(
      `Saved SQLite backup locally (${gzBytes.byteLength} bytes) to ${localPath}${prunedCount > 0 ? ` (pruned ${prunedCount} expired backup(s))` : ""}`
    );
    return {
      destination: "local",
      location: localPath,
      sizeBytes: gzBytes.byteLength,
      prunedCount
    };
  } finally {
    rmSync(tempSnapshotPath, { force: true });
    sqlite.close();
  }
}

if (import.meta.main) {
  await runBackup();
}
