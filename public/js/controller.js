import accountView from "./views/AccountView.js";
import * as model from "./model.js";
import { validateListing } from "./logic.js";
import searchView from "./views/SearchView.js";
import resultsView from "./views/ResultsView.js";
import detailView from "./views/DetailView.js";
import formView from "./views/FormView.js";

const params = new URLSearchParams(location.search);
const id = params.get("id");
const state = model.state;

function resultsController() {
  searchView.renderCount(state.filtered.length);
  resultsView.render(state.filtered);
  resultsView.markSelected(state.selectedId);
}

function breakdownController() {
  try {
    detailView.updateBreakdown(model.getBreakdown());
  } catch (error) {
    detailView.updateBreakdown(null, error.message);
  }
}

function selectController(roomId) {
  const listing = model.selectListing(roomId);
  if (!listing) return detailView.renderError();
  if (resultsView.active) resultsView.markSelected(roomId);
  detailView.render({
    listing,
    occupants: state.occupants,
    includeTransport: state.includeTransport,
    standalone: !resultsView.active,
    canEdit: listing.owner === state.user?.id,
  });
  breakdownController();
}

async function init() {
  state.user = await model.request("/auth/me");
  accountView.showUser(state.user, async () => {
    await model.request("/auth/logout", "POST");
    location.href = "index.html";
  });

  if (formView.active) {
    if (formView.isAccount) {
      const register = params.has("register");
      const post = params.has("post");
      formView.prepare(register);
      if (post) formView.showPostNotice(register);
      formView.addHandlerSubmit(async (data) => {
        await model.request(
          register ? "/auth/register" : "/auth/login",
          "POST",
          data,
        );
        location.href = post ? "listing.html" : "index.html";
      });
      return;
    }
    if (!state.user) return location.replace("account.html?post");
    if (id) {
      await model.loadRooms(id);
      if (model.state.listings[0].owner !== state.user.id)
        return formView.block("Only the owner can edit this listing.");
    }
    formView.prepare(false, id && model.selectListing(id));
    formView.addHandlerSubmit(async (data) => {
      const room = await model.saveRoom(id, validateListing(data));
      location.href = "detail.html?id=" + room.id;
    });
    return;
  }
  detailView.renderSpinner();
  await model.loadRooms(resultsView.active ? null : id);
  detailView.addHandlerSplit((key, value) => {
    state[key] = value;
    breakdownController();
  });
  detailView.addHandlerDelete(async () => {
    await model.request("/listings/" + state.selectedId, "DELETE");
    location.href = "index.html";
  });
  if (!resultsView.active) return selectController(id);
  searchView.addHandlerSearch((filters) => {
    model.applyFilters(filters);
    resultsController();
  });
  resultsView.addHandlerSelect((roomId) => {
    selectController(roomId);
    detailView.focusOnMobile();
  });
  resultsController();
  if (state.listings.length) selectController(state.listings[0].id);
  else detailView.renderError("No rooms yet. Add a listing to begin.");
}

init().catch((error) => {
  if (formView.active) formView.block(error.message);
  else detailView.renderError(error.message);
});
