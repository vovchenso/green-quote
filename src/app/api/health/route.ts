import { sql } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { json, withLogging } from "@/lib/http";
import { logger } from "@/lib/logger";

export const GET = withLogging(async () => {
  try {
    await db.execute(sql`select 1`);
    return json({ status: "ok", db: "ok" });
  } catch (error) {
    logger.warn({ err: error }, "health.db_unreachable");
    return json({ status: "degraded", db: "down" }, 503);
  }
});
