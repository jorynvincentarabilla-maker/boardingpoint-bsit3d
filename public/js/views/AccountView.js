import View from "./View.js";
class AccountView extends View {
  _parentElement = document.querySelector("nav");

  showUser(user, logout) {
    if (!user) return;
    const button = document.createElement("button");
    button.className = "button account";
    button.textContent = "Log out";
    button.title = user.email;
    button.addEventListener("click", async () => {
      try {
        await logout();
      } catch (error) {
        alert(error.message);
      }
    });
    this._parentElement.querySelector(".account").replaceWith(button);
  }
}
export default new AccountView();
