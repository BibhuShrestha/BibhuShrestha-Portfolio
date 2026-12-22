# Bibhu Shrestha’s portfolio

A responsive portfolio built with HTML, CSS, and vanilla JavaScript. The homepage features a GitHub profile photo, filterable project cards, a theme toggle, and a contact form.

## Run locally

Open `index.html` in a browser for a quick preview. To load `profile.json`, sync public GitHub repositories, and use the hosted contact form, serve the folder over HTTP. For example, with Python 3 installed, run `python -m http.server 8000` from this folder and open `http://localhost:8000`.

## Update content

- Edit `profile.json` to change the roles, introduction, or education. Separate roles with a middle dot and keep the matching HTML current for visitors who open the site offline.
- Edit `index.html` to change the featured projects, skills, and contact links. The project grid adds recent public repositories from GitHub and keeps the featured cards when the API is unavailable.
- **Download CV** builds a PDF from the current page, including the profile, education, skills, and public project list. The bundled PDF is available when browser generation fails. Only public GitHub and LinkedIn links are included as contact details.
- Edit `styles.css` for the layout and color themes.

## Deploy

Publish the repository root through GitHub Pages. Open the repository’s Pages settings, choose the `main` branch and `/ (root)`, and save.

The contact form uses FormSubmit. Activate the recipient address with FormSubmit when setting it up for the first time. The visit counter uses CountAPI and appears when a valid total is available.
