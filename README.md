# Grutto 4 — 3D Web Walkthrough

Interactive 1:1 scale WebGL architectural walkthrough of **Grutto 4** exported directly from SolidCraft (`models/grutto4.glb`) and rendered with Three.js. Zero build step required — ready for GitHub Pages.

## Host on GitHub Pages
1. Create a new GitHub repository and push the contents of this folder (`index.html`, `style.css`, `app.js`, `models/grutto4.glb`).
2. In your repository, go to **Settings → Pages**.
3. Under **Build and deployment**, set **Source** to **Deploy from a branch**, select `main` and `/ (root)`, and click **Save**.

## Preview Locally
```bash
python -m http.server 8000
```
Then open `http://localhost:8000` in your browser.

## Controls
- **Walk Mode:** Click viewport to lock mouse · `WASD` / Arrows move · `Shift` fast · `C` crouch · `Esc` unlock cursor
- **Orbit / Dollhouse Mode:** Press `Tab` or click **Walk / Orbit**
- **Toggles:** `E` Doors · `R` Roof cutaway · `L` Daylight / Evening · `1`–`7` Room jump
