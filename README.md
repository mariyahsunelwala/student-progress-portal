# Student Progress Portal

A parent-facing weekly progress portal for four subjects:
- Hifzul Quran
- Taleemul Quran
- Kitabat
- Tadrees

## Files
- `index.html` — login and dashboard structure
- `style.css` — responsive visual design
- `app.js` — frontend login and dashboard flow
- `config.js` — Apps Script Web App endpoint configuration

## Deployment
1. Deploy the Google Apps Script backend as a Web App.
2. Add the deployed `/exec` URL to `API_URL` in `config.js`.
3. Publish this repository using GitHub Pages from the `main` branch and `/ (root)`.

## Important backend integration check
The current Apps Script `doGet`/`doPost` implementation returns JSON using `ContentService`. A GitHub Pages site on a different origin needs a browser-readable cross-origin response. Test login from the actual hosted page before sharing it with parents. If the browser blocks the response due to CORS/redirect behavior, do not use `mode: "no-cors"` (the response becomes unreadable); instead put the frontend behind a same-origin Apps Script HTML service or use a backend/API host configured to return appropriate CORS headers.

## Security
- Never commit student records, password lists, password hashes, spreadsheet IDs, credentials, or service secrets.
- The frontend does not store session tokens in localStorage.
- The backend must enforce the authenticated session and student-specific data access.
- Test with two different parent accounts before public launch.
