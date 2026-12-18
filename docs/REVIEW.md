# Activity 4 review
- The first layout squeezed names, rent and distance together. The revised card uses a separate price column and a mobile row.
- The old generic error message was a paragraph in a list. ResultsView now inserts one list item on an empty search.
- Filtering used to change which illustration a room showed. The room ID now picks a consistent illustration.
- On a phone the estimate sat beneath every result. A selection now focuses it and offers a return link.
- The original detail class calculated the cost. Activity 2 moved the arithmetic to logic.js. Activity 3 put state in model.js and left display work in the views.
- Manual regression: select Casa Amihan, type another barangay, then change the number of people. The calculator should still refer to the named room. Clear the query and verify its selected border.
