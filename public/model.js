import { calculateCostPerHead } from "./js/logic.js";

export const state = {
  listings: [],
  filtered: [],
  selectedId: null,
  occupants: 1,
  includeTransport: false,
  user: null,
};

export function applyFilters({ query, maxRent, sort }) {
  const term = query.toLowerCase().trim();
  state.filtered = state.listings.filter((room) => {
    const matches =
      room.name.toLowerCase().includes(term) ||
      room.barangay.toLowerCase().includes(term);
    return matches && (maxRent === "" || room.monthlyRent <= Number(maxRent));
  });
  if (sort) state.filtered.sort((a, b) => a[sort] - b[sort]);
}

export const selectedListing = () =>
  state.listings.find((room) => room.id === state.selectedId);

export function selectListing(id) {
  state.selectedId = id;
  const listing = selectedListing();
  if (listing) state.occupants = listing.maxOccupants;
  return listing;
}

export function getBreakdown() {
  return calculateCostPerHead(
    selectedListing(),
    state.occupants,
    state.includeTransport,
  );
}

export async function request(path, method = "GET", body) {
  const response = await fetch("/api" + path, {
    method,
    headers: body ? { "Content-Type": "application/json" } : {},
    body: JSON.stringify(body),
  });
  if (response.status === 204) return;
  const result = await response.json();
  if (!response.ok) throw new Error(result.error);
  return result;
}

export async function loadRooms(id) {
  state.listings = id
    ? [await request("/listings/" + encodeURIComponent(id))]
    : await request("/listings");
  state.filtered = state.listings;
}

export function saveRoom(id, data) {
  return id
    ? request("/listings/" + encodeURIComponent(id), "PUT", data)
    : request("/listings", "POST", data);
}
