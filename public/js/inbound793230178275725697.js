import test from "node:test";
import assert from "node:assert/strict";
import {
  calculateCostPerHead,
  sumUtilities,
  validateListing,
} from "../public/js/logic.js";
import { listings } from "../server/data.js";
import { peso } from "../public/js/format.js";
const casa = listings.find((room) => room.id === "bh-001");

test("Casa Amihan matches both classroom examples", () => {
  assert.equal(
    peso.format(calculateCostPerHead(casa, 4, false).totalPerHead),
    "₱2,363",
  );
  assert.equal(
    peso.format(calculateCostPerHead(casa, 4, true).totalPerHead),
    "₱3,023",
  );
  assert.equal(calculateCostPerHead(casa, 1, true).transportPerHead, 660);
});
test("invalid occupants never produce a bill", () => {
  for (const n of [0, -1, 5, NaN, 2.1])
    assert.throws(() => calculateCostPerHead(casa, n, false));
});
test("included utilities and zero fares", () => {
  assert.equal(calculateCostPerHead(listings[3], 2, true).totalPerHead, 2500);
  assert.throws(() => sumUtilities({ internet: -1 }));
});
test("all rooms pass the same validations as posted data", () => {
  listings.forEach(validateListing);
  assert.throws(() => validateListing({ ...casa, name: "<>" }));
  assert.throws(() => validateListing({ ...casa, monthlyRent: 0 }));
});
