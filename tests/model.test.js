import test from "node:test";
import assert from "node:assert/strict";
import { listings } from "../server/data.js";
import {
  state,
  applyFilters,
  selectListing,
  getBreakdown,
} from "../public/js/model.js";

test("filtering keeps the selected room and sorts a separate list", () => {
  state.listings = listings;
  selectListing("1");
  applyFilters({ query: " SAINZ ", maxRent: "3000", sort: "monthlyRent" });
  assert.deepEqual(
    state.filtered.map((room) => room.id),
    ["2"],
  );
  assert.equal(getBreakdown().totalPerHead, 625);
  applyFilters({ query: "", maxRent: "", sort: "distanceToCampusKm" });
  assert.equal(state.filtered.length, 16);
  assert.ok(
    state.filtered.every(
      (r, i, a) =>
        i === 0 || r.distanceToCampusKm >= a[i - 1].distanceToCampusKm,
    ),
  );
  assert.equal(listings[0].id, "1");
});
