# Reforge — GitHub Pages edition

This folder is a completely static edition of Reforge. It requires no server, build command, database, private API key, or package installation.

## AI Coach with Puter

The coach uses the official Puter.js browser SDK when it is available. Puter handles the model access and user authorization in the browser, so do **not** paste an OpenAI, Anthropic, or Puter secret key into `app.js`, `index.html`, GitHub, or GitHub Pages. The app keeps the local rule-based coach as a fallback if Puter is unavailable.

Puter's browser SDK is loaded from `https://js.puter.com/v2/`. Visitors may be asked to authorize Puter when they first send a coach message. See the official documentation at https://docs.puter.com/llms.txt.

If you need to use your own private provider key, use the original full-stack Bun edition with a server-side environment variable. A static GitHub Pages site cannot keep that key secret.

## Publish this folder as its own repository

1. Create a new empty GitHub repository.
2. Upload `index.html`, `styles.css`, `app.js`, and `.nojekyll` from this folder to the repository root.
3. Open **Settings → Pages** in GitHub.
4. Under **Build and deployment**, choose **Deploy from a branch**.
5. Choose the `main` branch and `/ (root)`, then save.

GitHub will show the public website link after deployment finishes.

## Publish from the full Reforge repository

The workflow at `.github/workflows/pages.yml` automatically publishes this `github-pages` folder. In GitHub, open **Settings → Pages** and set **Source** to **GitHub Actions**.

## How data works

- Habits, tasks, journal entries, settings, and coach conversations are stored in the visitor's browser using `localStorage`.
- The Settings page can export or import a JSON backup.
- Clearing browser website data also clears the locally stored Reforge data unless it was exported first.
- The built-in coach is a local rule-based reflection tool. It does not contact an external AI provider.
