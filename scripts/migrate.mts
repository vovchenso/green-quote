import { pool } from "../src/lib/db/client";
import { runMigrations } from "../src/lib/db/migrate";

try {
  await runMigrations();
  console.log("Migrations applied");
} catch (error) {
  console.error("Migration failed", error);
  process.exitCode = 1;
} finally {
  await pool.end();
}
