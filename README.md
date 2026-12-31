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

## New in this version

- White and orange design for every page. The approved demo stays in `demo/`.
- A quiz after every lecture. ANSYS has all 18 (`ansys-days.js`, `practice.js`). For any other course or day, write one in Course content, open the day, "Quiz for day N".
- Weekly challenge: a new week opens after every 3 classes. ANSYS has 6. Others are written on the Weekly challenge page.
- Student portfolio with photo, projects, certificates and a public page (`portfolio?u=<id>`), public only when the student turns it on.

New data only adds to what is there: `progress` gets `quiz`, `seen` and `challenge`; `courses/<id>/resources` gets records with section `dayquiz`, `challenge` or `board`; `portfolio` gets one `me_<uid>` record per student. The database rules did not change.
