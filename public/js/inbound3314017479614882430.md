# BoardingPoint walkthrough

## 1. What happens when the page opens?

Express serves public/index.html. Its module script starts controller.js. ES modules run after parsing. The imports supply the model and one object per view. Each view points at a part of the document. The active getter checks which parts exist on this particular page.

init first requests the current session. AccountView changes the menu when there is a user. The controller prepares forms on the account and listing pages, then returns early. On browsing pages, the model fetches the list or a single room. The controller subscribes to events and displays the initial selection.

## 2. Search for Sainz

- SearchView collects the current form fields. A blank rent limit means any amount. A negative or fractional limit gives an inline message.
- When the input changes, the view calls the function supplied to addHandlerSearch. That is the publisher–subscriber pattern. The view knows nothing about model.js.
- applyFilters trims the text and compares lowercase names and barangays. filter creates a separate array. Sorting that array keeps the full list in its original order.
- resultsController updates the match count, re-renders the cards and restores the selected border. The base View calls the subclass markup method. Empty arrays go to renderError.
- A click bubbles up to the list. closest finds the button even for an image click. dataset.id identifies the listing. selectListing sets the default occupant count to capacity.

## 3. Calculate one person's cost

Search for Casa Amihan. Four people share ₱6,500 rent and ₱2,950 utilities. Each pays ₱1,625 plus ₱737.50. Turn on transport to add ₱15 × 2 × 22, or ₱660 per student. The sum is ₱3,022.50. Intl rounds the final display to ₱3,023. Changing to two people produces ₱5,385 including transport. Calculations use unrounded numbers, so rounded rows can sometimes differ from the rounded total by one peso.

logic.js contains pure calculations and validation. It has no page selectors. A zero, fractional or over-capacity headcount throws an error. breakdownController catches it and DetailView replaces only the breakdown. The input keeps keyboard focus. format.js handles display and Manila dates.

## 4. Create a listing

Select List a room as a guest. The controller redirects to the account page and preserves the intention to post. The register flag changes the labels. FormView prevents the normal submit, finds the first invalid input, reads FormData and converts number strings into numbers. Disabled utility inputs become zero. Amenities are split at commas and trimmed.

The model sends JSON using fetch. Express parses the body. requireLogin checks the session before checkRoom validates the submitted fields. validateListing builds a new object, leaving out any client-supplied owner, ID or posting date. The server supplies those fields and saves the room. HTTP 201 means the new listing was created. The browser opens its detail URL.

## 5. Explain login and ownership

server/setup.js creates a random secret on the local machine. server/database.js opens two NeDB files and creates unique indexes. server/seed.js loads two demonstration owners and alternates ownership across 16 rooms on an empty database.

Registration normalizes email and hashes the password with bcrypt. The unique email index catches a duplicate registration. Login compares the submitted password against the stored hash. A successful login regenerates the session and stores the ID and email. The browser receives a signed session cookie. Logging out destroys the session and clears the cookie.

During an edit, findRoom loads the record by ID. An unknown room returns 404. If the owner is different, it returns 403 before any changes. A successful PUT updates editable fields and returns the room. A successful DELETE sends 204, so request skips JSON parsing. The model throws for unsuccessful responses and the view displays the message. A request without a login gets 401 on write routes.

## 6. Demonstrate evidence

- tests/logic.test.js covers classroom amounts, impossible occupancy, included utilities and validation.
- tests/model.test.js keeps an estimate across a filter and checks distance sorting.
- tests/api.test.js starts a disposable server on an assigned port, creates two users, checks ownership and errors, restarts the server and verifies both persistence and logout. It removes only its own temporary directory.
- The browser, server and database have different jobs. To demonstrate this, stop the server, restart it and find the room you created. The listing remains, but you must log in again.
