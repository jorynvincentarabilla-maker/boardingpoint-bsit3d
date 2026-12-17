import View from "./View.js";
import { peso, formatDate } from "../format.js";

class DetailView extends View {
  _parentElement = document.querySelector(".detail");
  _errorMessage = "Room not found. Return to the room list to choose another.";

  _generateMarkup() {
    const { listing, occupants, includeTransport, standalone, canEdit } =
      this._data;
    const {
      id,
      name,
      barangay,
      monthlyRent,
      maxOccupants,
      fareOneWay,
      estimatedUtilities,
    } = listing;
    return `
      ${standalone ? "" : '<a href="#rooms" class="back">↑ Back to rooms</a>'}
      <div class="eyebrow">Monthly estimate</div>
      <h2 class="detail__name">${name}</h2>
      <p class="detail__where">${barangay} · ${peso.format(monthlyRent)} / room</p>
      ${
        standalone
          ? `<p>${listing.distanceToCampusKm} km from DOrSU · Up to ${maxOccupants} people</p>
      <p>${
        listing.utilitiesIncluded
          ? "Utilities included"
          : `Electricity ${peso.format(estimatedUtilities.electricity)} · Water ${peso.format(estimatedUtilities.water)} · Internet ${peso.format(estimatedUtilities.internet)} per room`
      }</p>
      <p>${listing.amenities.join(" · ")}</p>`
          : ""
      }
      <fieldset class="splitter">
        <legend class="splitter__legend">Split the cost</legend>
        <div class="splitter__row">
          <label for="occupants-demo">People including you <small>Up to ${maxOccupants}</small></label>
          <input id="occupants-demo" type="number" value="${occupants}" min="1" max="${maxOccupants}" required>
        </div>
        <div class="splitter__row">
          <label for="transport-demo">Include daily fare <small>${peso.format(fareOneWay)} × 2 rides × 22 days</small></label>
          <input id="transport-demo" type="checkbox" ${includeTransport ? "checked" : ""}>
        </div>
      </fieldset>
      <div class="breakdown" aria-live="polite"></div>
      <small>Added ${formatDate(listing.createdAt)}</small>
      ${standalone ? "" : `<a class="more" href="detail.html?id=${id}">View room details →</a>`}
      ${
        canEdit
          ? `<div class="actions"><a href="listing.html?id=${id}">Edit listing</a>
        <button class="link danger" id="delete">Delete</button></div><p role="alert" class="error"></p>`
          : ""
      }
    `;
  }

  updateBreakdown(cost, error) {
    const box = this._parentElement.querySelector(".breakdown");
    if (error) {
      box.innerHTML = '<p class="error"></p>';
      box.firstChild.textContent = error;
      return;
    }
    box.innerHTML = `
      <p class="breakdown__line"><span>Rent share</span>${peso.format(cost.rentPerHead)}</p>
      <p class="breakdown__line"><span>Utilities</span>${peso.format(cost.utilitiesPerHead)}</p>
      <p class="breakdown__line"><span>Transport</span>${peso.format(cost.transportPerHead)}</p>
      <p class="breakdown__total"><span>Per person <small>per month</small></span>${peso.format(cost.totalPerHead)}</p>`;
  }

  addHandlerDelete(handler) {
    this._parentElement.addEventListener("click", async (event) => {
      if (event.target.id !== "delete" || !confirm("Delete this room listing?"))
        return;
      try {
        await handler();
      } catch (error) {
        this._parentElement.querySelector(".error").textContent = error.message;
      }
    });
  }

  focusOnMobile() {
    if (window.matchMedia("(max-width: 850px)").matches) {
      this._parentElement.focus();
      this._parentElement.scrollIntoView({ block: "start" });
    }
  }

  addHandlerSplit(handler) {
    this._parentElement.addEventListener("input", (event) => {
      const input = event.target;
      if (input.id === "occupants-demo")
        handler("occupants", Number(input.value));
      if (input.id === "transport-demo")
        handler("includeTransport", input.checked);
    });
  }
}
export default new DetailView();
