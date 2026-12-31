# NISHLAB LMS v2

Student, trainer and admin portal. Plain HTML, CSS and JavaScript, no build step. Same features and the same Firebase project (`nishlab-lms`) as the `nishlab-lms` repository, with a new design and clean addresses such as `/courses`.

**This uses the live data.** A change made here also shows in the current LMS.

- `index.html` sign in, `app.html` the portal, `verify.html` certificate check, `portfolio.html` public portfolio
- `404.html` is a copy of `app.html` so that deep links open on GitHub Pages. After changing `app.html`, make the same change there.
- `app.js` screens and logic, `style.css` all styling (colours are at the top)
- `firestore.rules` and `apps-script/` are unchanged copies. Nothing here deploys them.
- `demo/` the proposed new design, runnable as student, trainer and admin. Course content is real, people and grades are samples, nothing touches Firebase. Delete the folder once a design is chosen.

## Move lms.nishlabcreations.online here

1. In the old `nishlab-lms` repository: Settings, Pages, remove the custom domain.
2. In this repository: Settings, Pages, add `lms.nishlabcreations.online`. The DNS record stays the same.

To go back, do the same two steps the other way round. Old `app.html#/...` links keep working.
