# Authorized Faces (Project-File Enrollment)

Persona Gate reads authorized people **directly from this folder**—no UI photo upload is needed.

## How to grant access to someone

1. Copy a clear, front-facing photo (`.jpg`, `.jpeg`, `.png`, or `.webp`) into:
   ```
   public/authorized-faces/
   ```
   For best recognition accuracy:
   - Single face looking straight at the camera
   - Even lighting without harsh shadows
   - Neutral or relaxed expression
   - Filename becomes the default name (e.g. `alex_rivera.jpg` → **Alex Rivera**)

2. *(Optional)* Customize their display name, role, clearance label, greeting, or personal emotion messages inside `public/authorized-faces/roster.json`.

3. Click **Reload Files** in the app (or refresh the page). The browser extracts a 128-point face descriptor directly from each image file in this folder.

## Remove access

Delete the person's photo file from `public/authorized-faces/` and click **Reload Files**.
