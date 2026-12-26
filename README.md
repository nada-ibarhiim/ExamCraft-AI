<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/29a99cdb-4d3e-4cf6-ad68-6abfc387abdf

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`

## OWL ontology data

The backend reads `data/ExamCraft (4).owl` and serves its students, courses, rooms, time slots, and exam assignments from `GET /api/ontology`. Open **OWL Data** in the app to view the returned data. Choose **Use OWL as app data** to replace the browser-stored students, courses, rooms, and time slots with the OWL records. To use a different file, set `EXAMCRAFT_OWL_PATH` to its full path before starting the server.

The ontology does not include student names, room buildings, or exam calendar dates; the app displays identifiers and marks those missing values as not specified.
