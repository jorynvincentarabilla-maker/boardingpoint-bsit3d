import View from "./View.js";

class FormView extends View {
  _parentElement =
    document.querySelector("#listing-form") ||
    document.querySelector("#account-form");
  get isAccount() {
    return Boolean(document.querySelector("#account-form"));
  }
  prepare(_register, listing) {
    if (!listing || !this._parentElement) return;
    for (const [key, value] of Object.entries({
      name: listing.name,
      barangay: listing.barangay,
      monthlyRent: listing.monthlyRent,
      distanceToCampusKm: listing.distanceToCampusKm,
      maxOccupants: listing.maxOccupants,
      fareOneWay: listing.fareOneWay,
      amenities: listing.amenities.join(", "),
    })) {
      const input = this._parentElement.elements[key];
      if (input) input.value = value;
    }
  }
  showPostNotice(register) {}
  block(message) {
    if (this._parentElement) {
      const error = this._parentElement.querySelector(".error");
      if (error) error.textContent = message;
    }
  }
  addHandlerSubmit(handler) {
    if (!this._parentElement) return;
    this._parentElement.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (!this._parentElement.checkValidity()) return;
      const data = Object.fromEntries(new FormData(this._parentElement));
      if (data.monthlyRent !== undefined) {
        data.monthlyRent = Number(data.monthlyRent);
        data.distanceToCampusKm = Number(data.distanceToCampusKm);
        data.maxOccupants = Number(data.maxOccupants);
        data.fareOneWay = Number(data.fareOneWay);
        data.utilitiesIncluded = data.utilitiesIncluded === "on";
        data.estimatedUtilities = {
          electricity: Number(data.electricity || 0),
          water: Number(data.water || 0),
          internet: Number(data.internet || 0),
        };
        data.amenities = String(data.amenities || "").split(",").map((item) => item.trim()).filter(Boolean);
      }
      try {
        await handler(data);
      } catch (error) {
        this.block(error.message);
      }
    });
  }
}
export default new FormView();
