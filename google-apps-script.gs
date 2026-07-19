/**
 * Google Apps Script Web App — bridges the wedding site to a Google Sheet.
 *
 * SETUP:
 * 1. Create a Google Sheet with two tabs (exact names matter):
 *
 *    "Guests" — header row: id | label | names | maxPax
 *      (the "names" column holds a comma-separated list, e.g. "Maria Santos, Juan Santos")
 *
 *    "Responses" — header row: timestamp | label | attendingNames | attending | guestCount | message
 *
 * 2. In the Sheet: Extensions > Apps Script. Delete the default code and
 *    paste in this entire file. Save.
 *
 * 3. Click Deploy > New deployment.
 *    - Select type: Web app
 *    - Execute as: Me
 *    - Who has access: Anyone
 *    Click Deploy, then authorize when prompted.
 *
 * 4. Copy the Web app URL it gives you (ends in /exec).
 *
 * 5. Paste that URL into GOOGLE_SCRIPT_URL near the top of src/App.jsx, e.g.:
 *      const GOOGLE_SCRIPT_URL = "https://script.google.com/macros/s/AKfycb.../exec";
 *
 * 6. Rebuild/redeploy the site. The admin page will show "Connected to Google Sheet".
 *
 * Whenever you edit this script later, you must create a NEW deployment (or
 * "Manage deployments" > edit > new version) for changes to take effect.
 */

const GUESTS_SHEET = "Guests";
const RESPONSES_SHEET = "Responses";

function doGet(e) {
  if (!e || !e.parameter) {
    return respond({ error: "This function expects a real web request. Test it by opening your deployed /exec URL directly, not by clicking Run in the editor." });
  }
  const action = e.parameter.action;
  if (action === "guests") {
    return respond({ guests: readGuests() });
  }
  return respond({ error: "Unknown action" });
}

function doPost(e) {
  if (!e || !e.postData) {
    return respond({ ok: false, error: "This function expects a real web request. Test it by sending a POST to your deployed /exec URL, not by clicking Run in the editor." });
  }
  let data;
  try {
    data = JSON.parse(e.postData.contents);
  } catch (err) {
    return respond({ ok: false, error: "Bad request body" });
  }

  if (data.action === "addGuest") {
    addGuest(data);
    return respond({ ok: true });
  }
  if (data.action === "deleteGuest") {
    deleteGuest(data.id);
    return respond({ ok: true });
  }
  if (data.action === "rsvp") {
    addResponse(data);
    return respond({ ok: true });
  }
  return respond({ ok: false, error: "Unknown action" });
}

function readGuests() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(GUESTS_SHEET);
  const values = sheet.getDataRange().getValues();
  const [headers, ...rows] = values;
  return rows
    .filter((row) => row[0] !== "")
    .map((row) => {
      const obj = {};
      headers.forEach((h, i) => (obj[h] = row[i]));
      obj.names = obj.names ? String(obj.names).split(",").map((n) => n.trim()).filter(Boolean) : [];
      obj.maxPax = Number(obj.maxPax) || obj.names.length;
      return obj;
    });
}

function addGuest(guest) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(GUESTS_SHEET);
  sheet.appendRow([guest.id, guest.label, (guest.names || []).join(", "), guest.maxPax]);
}

function deleteGuest(id) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(GUESTS_SHEET);
  const values = sheet.getDataRange().getValues();
  for (let i = 1; i < values.length; i++) {
    if (String(values[i][0]) === String(id)) {
      sheet.deleteRow(i + 1);
      break;
    }
  }
}

function addResponse(data) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(RESPONSES_SHEET);
  sheet.appendRow([
    new Date(),
    data.label || "",
    (data.attendingNames || []).join(", "),
    data.attending || "",
    data.guestCount || "",
    data.message || "",
  ]);
}

function respond(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/**
 * Run THIS function (not doGet) from the editor's ▶ Run button to safely
 * test reading guests without a real web request. Check the "Execution log"
 * (View > Logs, or Ctrl+Enter) for the output.
 */
function testReadGuests() {
  Logger.log(JSON.stringify(readGuests()));
}
