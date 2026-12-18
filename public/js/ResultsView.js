import View from "./View.js";
import { peso } from "../format.js";

class ResultsView extends View {
  _parentElement = document.querySelector(".results__list");

  _generateMarkupCard(room) {
    const {
      id,
      name,
      barangay,
      monthlyRent,
      maxOccupants,
      distanceToCampusKm,
      utilitiesIncluded,
    } = room;
    const utilitiesTag = utilitiesIncluded
      ? '<span class="tag">Utilities included</span>'
      : '<span class="tag extra">Utilities extra</span>';
    return `<li>
      <button class="card" type="button" data-id="${id}" aria-pressed="false">
        <img class="card__image" alt="" src="media/home${(id.charCodeAt(id.length - 1) + 3) % 4}.svg">
        <span class="info">
          <strong class="card__name">${name}</strong>
          <span class="meta">${barangay} · ${distanceToCampusKm} km from campus</span>
          <span class="tags">${utilitiesTag}<span>Up to ${maxOccupants}</span></span>
        </span>
        <span class="price">${peso.format(monthlyRent)}<small>room / month</small></span>
      </button>
    </li>`;
  }

  _generateMarkup() {
    return this._data.map((room) => this._generateMarkupCard(room)).join("");
  }

  renderError(
    message = "No rooms match. Try another barangay or reset the rent limit.",
  ) {
    this._parentElement.innerHTML = '<li class="empty"></li>';
    this._parentElement.firstChild.textContent = message;
  }

  addHandlerSelect(handler) {
    this._parentElement.addEventListener("click", (event) => {
      const card = event.target.closest(".card");
      if (card) handler(card.dataset.id);
    });
  }

  markSelected(id) {
    this._parentElement.querySelectorAll(".card").forEach((card) => {
      card.setAttribute("aria-pressed", card.dataset.id === id);
    });
  }
}
export default new ResultsView();
