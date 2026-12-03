import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Client, Pool } from "pg";

/** Creates the database at `url` if it doesn't exist yet and applies the migrations. */
export async function prepareDatabase(url: string): Promise<void> {
  const target = new URL(url);
  const databaseName = target.pathname.slice(1);
  const adminUrl = new URL(url);
  adminUrl.pathname = "/postgres";

  const admin = new Client({ connectionString: adminUrl.toString() });
  await admin.connect();
  const { rowCount } = await admin.query("select 1 from pg_database where datname = $1", [
    databaseName,
  ]);
  if (!rowCount) await admin.query(`create database "${databaseName}"`);
  await admin.end();

  const pool = new Pool({ connectionString: url });
  // The same migrator `pnpm db:migrate` (drizzle-kit migrate) uses.
  await migrate(drizzle(pool), { migrationsFolder: "drizzle" });
  await pool.end();
}
