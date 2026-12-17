import { Router } from "express";
import { listingsDb } from "./database.js";
import { requireLogin } from "./auth.js";

const router = Router();

function clean(record) {
  if (!record) return null;
  const { _id, id, owner, ...listing } = record;
  return { ...listing, id: id || _id, owner };
}

function bad(res) {
  return res.status(400).json({ error: "Check the listing details." });
}

function validate(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) return null;
  const {
    name, barangay, monthlyRent, distanceToCampusKm, maxOccupants,
    utilitiesIncluded, estimatedUtilities, fareOneWay, amenities, createdAt,
  } = body;
  if (typeof name !== "string" || !name.trim() || name.length > 80) return null;
  if (typeof barangay !== "string" || !barangay.trim() || barangay.length > 80) return null;
  if (!Number.isInteger(monthlyRent) || monthlyRent < 0 || monthlyRent > 1_000_000) return null;
  if (typeof distanceToCampusKm !== "number" || distanceToCampusKm < 0 || distanceToCampusKm > 100) return null;
  if (!Number.isInteger(maxOccupants) || maxOccupants < 1 || maxOccupants > 20) return null;
  if (typeof utilitiesIncluded !== "boolean") return null;
  if (!estimatedUtilities || typeof estimatedUtilities !== "object") return null;
  for (const key of ["electricity", "water", "internet"]) {
    if (!Number.isInteger(estimatedUtilities[key]) || estimatedUtilities[key] < 0) return null;
  }
  if (!Number.isInteger(fareOneWay) || fareOneWay < 0 || fareOneWay > 1000) return null;
  if (!Array.isArray(amenities) || amenities.length > 20 ||
      amenities.some((item) => typeof item !== "string" || item.length > 60)) return null;
  if (createdAt !== undefined && (typeof createdAt !== "string" || Number.isNaN(Date.parse(createdAt)))) return null;
  return {
    name: name.trim(), barangay: barangay.trim(), monthlyRent, distanceToCampusKm,
    maxOccupants, utilitiesIncluded,
    estimatedUtilities: {
      electricity: estimatedUtilities.electricity,
      water: estimatedUtilities.water,
      internet: estimatedUtilities.internet,
    },
    fareOneWay, amenities: amenities.map((item) => item.trim()),
  };
}

router.get("/", async (req, res, next) => {
  try {
    const records = await listingsDb.findAsync({});
    records.sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
    res.json(records.map(clean));
  } catch (error) { next(error); }
});

router.get("/:id", async (req, res, next) => {
  try {
    const record = await listingsDb.findOneAsync({ _id: req.params.id });
    if (!record) return res.status(404).json({ error: "Listing not found." });
    res.json(clean(record));
  } catch (error) { next(error); }
});

router.post("/", requireLogin, async (req, res, next) => {
  try {
    const listing = validate(req.body);
    if (!listing) return bad(res);
    const record = await listingsDb.insertAsync({
      ...listing,
      owner: req.session.user.id,
      createdAt: new Date().toISOString(),
    });
    res.status(201).json(clean(record));
  } catch (error) { next(error); }
});

router.put("/:id", requireLogin, async (req, res, next) => {
  try {
    const record = await listingsDb.findOneAsync({ _id: req.params.id });
    if (!record) return res.status(404).json({ error: "Listing not found." });
    if (record.owner !== req.session.user.id) return res.status(403).json({ error: "Only the owner can edit this listing." });
    const listing = validate(req.body);
    if (!listing) return bad(res);
    await listingsDb.updateAsync(
      { _id: req.params.id },
      { $set: listing },
      { multi: false },
    );
    const updated = await listingsDb.findOneAsync({ _id: req.params.id });
    res.json(clean(updated));
  } catch (error) { next(error); }
});

router.delete("/:id", requireLogin, async (req, res, next) => {
  try {
    const record = await listingsDb.findOneAsync({ _id: req.params.id });
    if (!record) return res.status(404).json({ error: "Listing not found." });
    if (record.owner !== req.session.user.id) return res.status(403).json({ error: "Only the owner can delete this listing." });
    await listingsDb.removeAsync({ _id: req.params.id }, {});
    res.status(204).end();
  } catch (error) { next(error); }
});

export default router;
