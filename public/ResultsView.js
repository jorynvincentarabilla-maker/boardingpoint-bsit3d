import View from "./View.js";

class ResultsView extends View {
  _parentElement = document.querySelector("#rooms");
  _generateMarkup() {
    return this._data.map((listing) => `
      <li>
        <button type="button" data-room-id="${listing.id}">
          <strong>${listing.name}</strong>
          <span>${listing.barangay} · ₱${listing.monthlyRent.toLocaleString("en-PH")}/month</span>
        </button>
      </li>
    `).join("");
  }
  markSelected(id) {
    this._parentElement.querySelectorAll("[data-room-id]").forEach((button) => {
      button.classList.toggle("selected", button.dataset.roomId === id);
    });
  }
  addHandlerSelect(handler) {
    this._parentElement.addEventListener("click", (event) => {
      const button = event.target.closest("[data-room-id]");
      if (button) handler(button.dataset.roomId);
    });
  }
}
export default new ResultsView();
