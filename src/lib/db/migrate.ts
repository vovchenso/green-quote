import "server-only";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { db, type Database } from "./client";

export async function runMigrations(database: Database = db): Promise<void> {
  await migrate(database, { migrationsFolder: "drizzle" });
}
