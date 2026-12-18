import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import Datastore from "@seald-io/nedb";
import bcrypt from "bcryptjs";
import { listings } from "./data.js";

const supabaseUrl = process.env.SUPABASE_URL?.replace(/\/$/, "");
const supabaseKey =
  process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
const useSupabase = Boolean(supabaseUrl && supabaseKey);

function supabaseHeaders(extra = {}) {
  return {
    apikey: supabaseKey,
    "Content-Type": "application/json",
    ...(supabaseKey.startsWith("sb_")
      ? {}
      : { Authorization: `Bearer ${supabaseKey}` }),
    ...extra,
  };
}

async function sbFetch(path, options = {}) {
  const response = await fetch(`${supabaseUrl}/rest/v1/${path}`, {
    ...options,
    headers: supabaseHeaders(options.headers),
  });
  if (response.ok) return response;

  let detail = "";
  let code = "";
  try {
    const body = await response.json();
    code = body?.code || "";
    detail = body?.message || JSON.stringify(body);
  } catch {
    detail = response.statusText;
  }

  if (response.status === 409 || code === "23505") {
    const error = new Error(detail || "Unique constraint violated.");
    error.errorType = "uniqueViolated";
    throw error;
  }
  throw new Error(
    `Supabase request failed (${response.status}): ${detail || path}`,
  );
}

const fromUserRow = (row) =>
  row
    ? { _id: row.id, email: row.email, passwordHash: row.password_hash }
    : null;

const fromListingRow = (row) =>
  row
    ? {
        _id: row.id,
        owner: row.owner,
        name: row.name,
        barangay: row.barangay,
        monthlyRent: row.monthly_rent,
        distanceToCampusKm: row.distance_to_campus_km,
        maxOccupants: row.max_occupants,
        utilitiesIncluded: row.utilities_included,
        estimatedUtilities: row.estimated_utilities,
        fareOneWay: row.fare_one_way,
        amenities: row.amenities,
        createdAt: row.created_at,
      }
    : null;

const toListingRow = (doc) => ({
  ...(doc._id !== undefined ? { id: doc._id } : {}),
  ...(doc.owner !== undefined ? { owner: doc.owner } : {}),
  ...(doc.name !== undefined ? { name: doc.name } : {}),
  ...(doc.barangay !== undefined ? { barangay: doc.barangay } : {}),
  ...(doc.monthlyRent !== undefined ? { monthly_rent: doc.monthlyRent } : {}),
  ...(doc.distanceToCampusKm !== undefined
    ? { distance_to_campus_km: doc.distanceToCampusKm }
    : {}),
  ...(doc.maxOccupants !== undefined
    ? { max_occupants: doc.maxOccupants }
    : {}),
  ...(doc.utilitiesIncluded !== undefined
    ? { utilities_included: doc.utilitiesIncluded }
    : {}),
  ...(doc.estimatedUtilities !== undefined
    ? { estimated_utilities: doc.estimatedUtilities }
    : {}),
  ...(doc.fareOneWay !== undefined ? { fare_one_way: doc.fareOneWay } : {}),
  ...(doc.amenities !== undefined ? { amenities: doc.amenities } : {}),
  ...(doc.createdAt !== undefined ? { created_at: doc.createdAt } : {}),
});

function createQuery(table, filter = {}) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filter)) {
    const column = key === "_id" ? "id" : key;
    params.set(column, `eq.${value}`);
  }
  const qs = params.toString();
  return qs ? `${table}?${qs}` : table;
}

function createSupabaseStore(table, fromRow, toRow) {
  return {
    async countAsync(filter = {}) {
      const response = await sbFetch(`${createQuery(table, filter)}${Object.keys(filter).length ? "&" : "?"}select=id`, {
        method: "HEAD",
        headers: { Prefer: "count=exact" },
      });
      const range = response.headers.get("content-range") || "";
      const total = Number(range.split("/")[1]);
      return Number.isFinite(total) ? total : 0;
    },
    async findAsync(filter = {}) {
      const response = await sbFetch(createQuery(table, filter));
      const rows = await response.json();
      return rows.map(fromRow);
    },
    async findOneAsync(filter = {}) {
      const response = await sbFetch(
        `${createQuery(table, filter)}${Object.keys(filter).length ? "&" : "?"}limit=1`,
      );
      const rows = await response.json();
      return fromRow(rows[0] || null);
    },
    async insertAsync(doc) {
      const payload = toRow({ _id: doc._id || randomUUID(), ...doc });
      const response = await sbFetch(table, {
        method: "POST",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify(payload),
      });
      const rows = await response.json();
      return fromRow(rows[0]);
    },
    async updateAsync(filter, update) {
      const patch = toRow(update.$set || update);
      await sbFetch(createQuery(table, filter), {
        method: "PATCH",
        headers: { Prefer: "return=minimal" },
        body: JSON.stringify(patch),
      });
    },
    async removeAsync(filter) {
      await sbFetch(createQuery(table, filter), {
        method: "DELETE",
        headers: { Prefer: "return=minimal" },
      });
    },
  };
}

let users;
let listingsDb;

if (useSupabase) {
  users = createSupabaseStore(
    "users",
    fromUserRow,
    (doc) => ({
      ...(doc._id !== undefined ? { id: doc._id } : {}),
      ...(doc.email !== undefined ? { email: doc.email } : {}),
      ...(doc.passwordHash !== undefined
        ? { password_hash: doc.passwordHash }
        : {}),
    }),
  );
  listingsDb = createSupabaseStore("listings", fromListingRow, toListingRow);
} else {
  const folder =
    process.env.DATABASE_URL || (process.env.VERCEL ? "/tmp/store" : "store");
  mkdirSync(folder, { recursive: true });
  users = new Datastore({
    filename: join(folder, "users.db"),
    autoload: true,
  });
  listingsDb = new Datastore({
    filename: join(folder, "listings.db"),
    autoload: true,
  });
  await users.ensureIndexAsync({ fieldName: "email", unique: true });
}

export { users, listingsDb };

// Auto-seed sample rooms when running on Vercel or with Supabase if both tables are empty.
if (useSupabase || process.env.VERCEL || process.env.AUTO_SEED === "1") {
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
