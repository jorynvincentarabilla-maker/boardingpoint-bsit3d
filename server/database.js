import { mkdirSync } from "node:fs";
import { join } from "node:path";
import Datastore from "@seald-io/nedb";
import bcrypt from "bcryptjs";
import { listings } from "./data.js";

const folder =
  process.env.DATABASE_URL || (process.env.VERCEL ? "/tmp/store" : "store");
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

// On Vercel serverless cold starts, /tmp starts empty. Seed sample data automatically
// when running on Vercel (or when AUTO_SEED=1) so the demo displays rooms right away.
if (process.env.VERCEL || process.env.AUTO_SEED === "1") {
  const [userCount, listingCount] = await Promise.all([
    users.countAsync({}),
    listingsDb.countAsync({}),
  ]);
  if (!userCount && !listingCount) {
    try {
      const owner = await users.insertAsync({
        email: "owner@mati.test",
        passwordHash: await bcrypt.hash("SampleRoom22!", 12),
      });
      const second = await users.insertAsync({
        email: "second@mati.test",
        passwordHash: await bcrypt.hash("SampleRoom22!", 12),
      });
      for (const [index, listing] of listings.entries()) {
        const { id, ...data } = listing;
        await listingsDb.insertAsync({
          _id: id,
          ...data,
          owner: index % 2 === 0 ? owner._id : second._id,
        });
      }
    } catch (error) {
      if (error?.errorType !== "uniqueViolated") throw error;
    }
  }
}
