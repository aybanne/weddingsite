# Connecting a Google Sheet

This makes your guest list and RSVP replies live in a Google Sheet instead of just the browser — the couple can manage guests and see replies directly in the spreadsheet, from any device.

Since this is a static site (no server of its own), the bridge is a small, free **Google Apps Script Web App** attached to your Sheet. It's Google's own tool for exactly this — no hosting, billing, or extra accounts needed.

## 1. Create the Sheet

Make a new Google Sheet with two tabs, named exactly:

**`Guests`** — header row:
```
id | label | names | maxPax
```
(`names` holds a comma-separated list, e.g. `Maria Santos, Juan Santos`)

**`Responses`** — header row:
```
timestamp | label | attendingNames | attending | guestCount | message
```

You can leave both tabs otherwise empty — the site fills them in.

## 2. Add the script

In the Sheet: **Extensions > Apps Script**. Delete the placeholder code and paste in the full contents of `google-apps-script.gs` (included in this project). Save.

## 3. Deploy it as a Web App

**Deploy > New deployment**
- Type: **Web app**
- Execute as: **Me**
- Who has access: **Anyone**

Click **Deploy**, then authorize it (you'll see a Google warning screen since it's your own unverified script — click through **Advanced > Go to project (unsafe)**, this is normal and expected for a script you wrote yourself).

Copy the **Web app URL** it gives you — it ends in `/exec`.

## 4. Connect it to the site

Open `src/App.jsx`, find this line near the top:

```js
const GOOGLE_SCRIPT_URL = "";
```

Paste your URL in:

```js
const GOOGLE_SCRIPT_URL = "https://script.google.com/macros/s/AKfycb.../exec";
```

Rebuild (`npm run build`) and redeploy your site. The admin guest manager will now show **"Connected to Google Sheet"**, and:

- Guests you add in the admin page get written to the `Guests` tab
- Deleting a guest in the admin page removes that row
- RSVP replies get appended to the `Responses` tab as guests submit

## Updating the script later

If you ever edit `google-apps-script.gs`, you need to create a new version for the change to go live: **Deploy > Manage deployments > (pencil icon) > New version > Deploy**. The URL stays the same.

## Testing the script

Don't use the ▶ **Run** button in the Apps Script editor to test `doGet`/`doPost` directly — that runs the function with no real web request, so it'll throw an error about `e` being undefined (this is expected, not a bug).

Instead:
- To test reading guests, run **`testReadGuests`** from the editor (Run button, then check **View > Logs** for the output) — this calls the underlying logic safely without needing a request.
- To test the actual web endpoint, open your deployed URL directly in a browser tab with `?action=guests` on the end, e.g. `https://script.google.com/macros/s/AKfycb.../exec?action=guests`. You should get back JSON like `{"guests":[...]}`.


## Notes & limits

- Apps Script has generous free quotas (way more than a wedding needs), but it's not built for high-traffic production apps — fine here.
- The web app URL is unauthenticated (anyone with it can call it), which matches the model of a personal wedding site. Don't publish the URL itself publicly — it's for the site's code to use, not for guests to see.
- If guests submit while offline or the request fails, the RSVP still shows a thank-you locally but flags that it may not have saved — worth occasionally checking the sheet against your invite list.
