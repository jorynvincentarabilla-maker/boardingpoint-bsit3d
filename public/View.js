export default class View {
  get active() {
    return Boolean(this._parentElement);
  }

  render(data) {
    if (!data || (Array.isArray(data) && !data.length))
      return this.renderError();
    this._data = data;
    this._parentElement.innerHTML = this._generateMarkup();
  }

  renderError(message = this._errorMessage) {
    this._parentElement.textContent = message;
  }

  renderSpinner() {
    this._parentElement.textContent = "Loading rooms…";
  }
}
