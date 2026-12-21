# ProjectSync Chrome Extension (Manifest V3)

This extension safely autofills project forms on **Naukri**, **Internshala**, **Superset**, **Cutshort**, and **LinkedIn** from your ProjectSync dashboard. It never stores job-site passwords, never bypasses captchas, and never auto-submits forms.

## Load unpacked in Chrome
1. Open `chrome://extensions`
2. Enable **Developer mode** (top-right toggle)
3. Click **Load unpacked**
4. Select this `extension/` folder
5. Click the ProjectSync extension icon, enter your dashboard URL (e.g. `http://localhost:3000`) and sign in with your dashboard email and password.

## Updating `selectors.js` when a site changes its UI
1. Open the job portal's **Add / Edit Project** form.
2. Right-click an input field (e.g. Title or Description) and click **Inspect**.
3. Copy a stable selector such as `input#projectTitle`, `textarea[name="description"]`, or `input[placeholder*="Project" i]`.
4. Add it to the top of the matching array in `extension/selectors.js`.
5. Reload the extension in `chrome://extensions` and refresh the job portal tab.
