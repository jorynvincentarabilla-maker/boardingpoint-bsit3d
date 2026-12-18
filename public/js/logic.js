export const SCHOOL_DAYS_PER_MONTH = 22;

export const sumUtilities = ({ electricity = 0, water = 0, internet = 0 }) => {
  if (
    ![electricity, water, internet].every(
      (value) => Number.isFinite(value) && value >= 0,
    )
  )
    throw new Error("Utility estimates must be non-negative numbers.");
  return electricity + water + internet;
};

export const calculateCostPerHead = (listing, people, withTransport) => {
  if (!Number.isInteger(people) || people < 1 || people > listing.maxOccupants)
    throw new Error(
      `Enter 1 to ${listing.maxOccupants} people, including yourself.`,
    );
  if (
    !Number.isFinite(listing.monthlyRent) ||
    listing.monthlyRent <= 0 ||
    !Number.isFinite(listing.fareOneWay) ||
    listing.fareOneWay < 0
  )
    throw new Error("Check the rent and fare.");
  const rentPerHead = listing.monthlyRent / people;
  const utilitiesPerHead = listing.utilitiesIncluded
    ? 0
    : sumUtilities(listing.estimatedUtilities) / people;
  // Each student pays both ways, regardless of room size.
  const transportPerHead = withTransport
    ? listing.fareOneWay * 2 * SCHOOL_DAYS_PER_MONTH
    : 0;
  return {
    rentPerHead,
    utilitiesPerHead,
    transportPerHead,
    totalPerHead: rentPerHead + utilitiesPerHead + transportPerHead,
  };
};

export function cleanText(value, limit) {
  if (
    typeof value !== "string" ||
    value.trim().length < 2 ||
    value.trim().length > limit ||
    /[<>]/.test(value)
  )
    throw new Error(`Use 2–${limit} characters without angle brackets.`);
  return value.trim();
}

function whole(value, min, max, field) {
  if (!Number.isInteger(value) || value < min || value > max)
    throw new Error(`${field} must be a whole number from ${min} to ${max}.`);
  return value;
}

// Build a new record with just the public, editable fields.
export function validateListing(data) {
  if (!data || typeof data.utilitiesIncluded !== "boolean")
    throw new Error("Choose whether utilities are included.");
  const {
    distanceToCampusKm: km,
    utilitiesIncluded,
    estimatedUtilities,
    amenities,
  } = data;
  if (!Number.isFinite(km) || km < 0 || km > 500 || !Number.isInteger(km * 10))
    throw new Error(
      "Enter a distance from 0 to 500 km with at most one decimal.",
    );
  if (
    !Array.isArray(amenities) ||
    amenities.length > 12 ||
    amenities.some(
      (item) => typeof item !== "string" || !item.trim() || /[<>,]/.test(item),
    ) ||
    amenities.join(", ").length > 140
  )
    throw new Error("Use up to 12 amenities and 140 characters in total.");
  const costs = {};
  for (const key of ["electricity", "water", "internet"]) {
    costs[key] = utilitiesIncluded
      ? 0
      : whole(estimatedUtilities?.[key], 0, 100000, key);
  }
  return {
    name: cleanText(data.name, 70),
    barangay: cleanText(data.barangay, 60),
    monthlyRent: whole(data.monthlyRent, 1, 1000000, "Rent"),
    maxOccupants: whole(data.maxOccupants, 1, 30, "Capacity"),
    fareOneWay: whole(data.fareOneWay, 0, 5000, "Fare"),
    distanceToCampusKm: km,
    utilitiesIncluded,
    estimatedUtilities: costs,
    amenities: amenities.map((item) => item.trim()),
  };
}
