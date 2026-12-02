import { json, parseJson, withLogging } from "@/lib/http";
import { logger } from "@/lib/logger";
import { createUser } from "@/lib/users/service";
import { registerSchema } from "@/lib/validation";

export const POST = withLogging(async (req) => {
  const input = await parseJson(req, registerSchema);
  const user = await createUser(input);
  logger.info({ userId: user.id }, "user.registered");
  return json({ user }, 201);
});
