import View from "./View.js";
class SearchView extends View {
  _parentElement = document.querySelector("#search-form");

  addHandlerSearch(handler) {
    const form = this._parentElement;
    const search = () => {
      const valid = form.checkValidity();
      form.querySelector(".error").textContent = valid
        ? ""
        : "Enter a non-negative whole peso amount.";
      if (valid) handler(Object.fromEntries(new FormData(form)));
    };
    form.addEventListener("input", search);
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      search();
      if (form.checkValidity())
        document.querySelector(".results").scrollIntoView();
    });
    form.addEventListener("reset", () => setTimeout(search, 0));
  }

  renderCount(count) {
    document.querySelector(".search__count").textContent =
      `${count} listing${count === 1 ? "" : "s"}`;
  }
}
export default new SearchView();
