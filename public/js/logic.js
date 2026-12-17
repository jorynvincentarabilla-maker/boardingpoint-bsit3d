export function calculateCostPerHead(listing, occupants, includeTransport) {
  if (!listing) throw new Error("Select a room to calculate the cost.");
  const people = Number(occupants);
  if (!Number.isInteger(people) || people < 1 || people > listing.maxOccupants)
    throw new Error(`Enter 1–${listing.maxOccupants} people.`);
  const rentPerHead = listing.monthlyRent / people;
  const utilitiesPerHead = listing.utilitiesIncluded
    ? 0
    : (listing.estimatedUtilities.electricity +
        listing.estimatedUtilities.water +
        listing.estimatedUtilities.internet) / people;
  const transportPerHead = includeTransport
    ? (listing.fareOneWay * 2 * 22) / people
    : 0;
  return {
    rentPerHead: Math.round(rentPerHead),
    utilitiesPerHead: Math.round(utilitiesPerHead),
    transportPerHead: Math.round(transportPerHead),
    totalPerHead: Math.round(rentPerHead + utilitiesPerHead + transportPerHead),
  };
}

export function validateListing(body) {
  if (!body || typeof body !== "object") throw new Error("Enter the listing details.");
  const fields = [
    ["name", "Enter a room name."],
    ["barangay", "Enter a barangay."],
  ];
  for (const [key, message] of fields) {
    if (typeof body[key] !== "string" || !body[key].trim()) throw new Error(message);
  }
  for (const key of ["monthlyRent", "distanceToCampusKm", "maxOccupants", "fareOneWay"]) {
    if (typeof body[key] !== "number" || !Number.isFinite(body[key]) || body[key] < 0)
      throw new Error("Enter valid non-negative room details.");
  }
  if (!Number.isInteger(body.maxOccupants) || body.maxOccupants < 1)
    throw new Error("Enter at least one occupant.");
  if (!body.estimatedUtilities) throw new Error("Enter utility estimates.");
  return {
    name: body.name.trim(),
    barangay: body.barangay.trim(),
    monthlyRent: Math.round(body.monthlyRent),
    distanceToCampusKm: body.distanceToCampusKm,
    maxOccupants: body.maxOccupants,
    utilitiesIncluded: Boolean(body.utilitiesIncluded),
    estimatedUtilities: {
      electricity: Math.max(0, Math.round(body.estimatedUtilities.electricity || 0)),
      water: Math.max(0, Math.round(body.estimatedUtilities.water || 0)),
      internet: Math.max(0, Math.round(body.estimatedUtilities.internet || 0)),
    },
    fareOneWay: Math.round(body.fareOneWay),
    amenities: Array.isArray(body.amenities)
      ? body.amenities.map((item) => String(item).trim()).filter(Boolean)
      : [],
  };
}
