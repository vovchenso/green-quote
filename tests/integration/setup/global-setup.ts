import { prepareDatabase } from "../../setup/prepare-database";

/** Creates the test database if needed and applies migrations once per test run. */
export default async function setup() {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) throw new Error("TEST_DATABASE_URL is not set (see .env.example)");
  await prepareDatabase(url);
}
