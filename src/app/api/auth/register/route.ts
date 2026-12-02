import { json, parseJson, withLogging } from "@/lib/http";
import { logger } from "@/lib/logger";
import { createUser } from "@/features/auth/users";
import { registerSchema } from "@/features/auth/schema";

export const POST = withLogging(async (req) => {
  const input = await parseJson(req, registerSchema);
  const user = await createUser(input);
  logger.info({ userId: user.id }, "user.registered");
  return json({ user }, 201);
});
