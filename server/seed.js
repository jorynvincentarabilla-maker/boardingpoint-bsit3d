import bcrypt from "bcryptjs";
import { users, listingsDb } from "./database.js";
import { listings } from "./data.js";

const userCount = await users.countAsync({});
const listingCount = await listingsDb.countAsync({});
if (userCount || listingCount) {
  console.log("Database already contains data. Skipping seed.");
  process.exit(0);
}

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

console.log(`Seeded ${listings.length} rooms and 2 demo accounts.`);
