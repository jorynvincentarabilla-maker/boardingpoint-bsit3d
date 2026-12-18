import View from "./View.js";

class FormView extends View {
  _parentElement = document.querySelector(".fields");
  get isAccount() {
    return this._parentElement.id === "account-form";
  }

  prepare(register, room) {
    const form = this._parentElement;
    if (register && this.isAccount) {
      document.querySelector("h1").textContent = "Create an account";
      form.querySelector("button").textContent = "Register";
      form.elements.password.autocomplete = "new-password";
      form.querySelector("a").href = "account.html";
      form.querySelector("a").textContent = "Log in instead";
    }
    if (this.isAccount) return;
    if (room) {
      document.querySelector("h1").textContent = "Edit listing";
      const fields = {
        ...room,
        ...room.estimatedUtilities,
        amenities: room.amenities.join(", "),
      };
      for (const input of form.querySelectorAll("input")) {
        if (input.type === "checkbox") input.checked = fields[input.name];
        else input.value = fields[input.name];
      }
    }
    const toggle = () => {
      for (const field of ["electricity", "water", "internet"]) {
        form.elements[field].disabled = form.elements.utilitiesIncluded.checked;
      }
    };
    form.elements.utilitiesIncluded.addEventListener("change", toggle);
    toggle();
  }

  showPostNotice(register) {
    const link = this._parentElement.querySelector(".switch");
    link.href = "account.html?post" + (register ? "" : "&register");
    const note = document.createElement("p");
    note.textContent = "Sign in or register to list your room.";
    this._parentElement.before(note);
  }

  block(message) {
    this._parentElement.textContent = message;
  }

  read() {
    const data = Object.fromEntries(new FormData(this._parentElement));
    if (this.isAccount) return data;
    const estimatedUtilities = {};
    for (const key of ["electricity", "water", "internet"]) {
      estimatedUtilities[key] = Number(data[key] || 0);
    }
    return {
      name: data.name,
      barangay: data.barangay,
      monthlyRent: Number(data.monthlyRent),
      maxOccupants: Number(data.maxOccupants),
      distanceToCampusKm: Number(data.distanceToCampusKm),
      fareOneWay: Number(data.fareOneWay),
      estimatedUtilities,
      utilitiesIncluded: data.utilitiesIncluded === "on",
      amenities: data.amenities
        .split(",")
        .map((value) => value.trim())
        .filter(Boolean),
    };
  }

  renderError(message) {
    this._parentElement.querySelector(".error").textContent = message;
  }

  addHandlerSubmit(handler) {
    const form = this._parentElement;
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const invalid = form.querySelector(":invalid");
      if (invalid) {
        invalid.focus();
        return this.renderError(invalid.validationMessage);
      }
      const button = form.querySelector("button");
      button.disabled = true;
      try {
        await handler(this.read());
      } catch (error) {
        this.renderError(error.message);
      } finally {
        button.disabled = false;
      }
    });
  }
}
export default new FormView();
