import { mkdirSync } from "node:fs";
import { join } from "node:path";
import Datastore from "@seald-io/nedb";

const folder = process.env.DATABASE_URL || "store";
mkdirSync(folder, { recursive: true });

export const users = new Datastore({
  filename: join(folder, "users.db"),
  autoload: true,
});
export const listingsDb = new Datastore({
  filename: join(folder, "listings.db"),
  autoload: true,
});

await users.ensureIndexAsync({ fieldName: "email", unique: true });
