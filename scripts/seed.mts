import { db, pool } from "../src/lib/db/client";
import { seed } from "../src/lib/db/seed";

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set (see .env.example)`);
  return value;
}

try {
  await seed(db, {
    adminEmail: required("ADMIN_EMAIL"),
    adminPassword: required("ADMIN_PASSWORD"),
    demoPassword: required("DEMO_PASSWORD"),
  });
  console.log("Seed complete");
} catch (error) {
  console.error("Seed failed", error);
  process.exitCode = 1;
} finally {
  await pool.end();
}
