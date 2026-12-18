/**
 * Google Apps Script Web App — bridges the wedding site to a Google Sheet.
 *
 * SETUP:
 * 1. Create a Google Sheet with these tabs (exact names matter):
 *
 *    "Guests" — header row: id | label | names | maxPax
 *      (the "names" column holds a comma-separated list, e.g. "Maria Santos, Juan Santos")
 *
 *    "Responses" — header row: id | timestamp | label | attendingNames | attending | guestCount | message | locked
 *      (the "id" column links a response back to a specific guest, so the site
 *      can detect a repeat visit and lock their form instead of letting them resubmit.
 *      "locked" holds TRUE/FALSE — new replies are locked by default; the admin
 *      page can unlock one to let that guest resubmit, which locks it again automatically)
 *
 *    "Gallery" (optional) — header row: url
 *      One image URL per row, in display order. Add this tab any time to
 *      swap the placeholder gallery for real photos without redeploying —
 *      the site checks this tab live. Leave it out entirely and the site
 *      just uses the local placeholders/public/gallery folder instead.
 *
 *    "GuestList" — header row: name | type | table | invitation | seat
 *      One person per row, for the admin's Guest management page. Run
 *      setupGuestList() once from the editor to create it with a dropdown on
 *      the type column. "invitation" is optional: the invitation label from
 *      the Guests tab, used to look up that person's RSVP status. Columns are
 *      found by header, so you can reorder them or add your own. "seat" is
 *      added automatically the first time someone is given a seat.
 *
 *    "Tables" — header row: table | name | seats
 *      One row per reception table, managed from the admin's Tables page
 *      (created automatically on first save). "table" is its number,
 *      "name" an optional label (e.g. "Family"), "seats" how many chairs.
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
 * Whenever you edit this script later, use Deploy > Manage deployments >
 * edit (pencil) > Version: New version > Deploy. That keeps the same /exec URL.
 */

const GUESTS_SHEET = "Guests";
const RESPONSES_SHEET = "Responses";
const GALLERY_SHEET = "Gallery";

function doGet(e) {
  if (!e || !e.parameter) {
    return respond({ error: "This function expects a real web request. Test it by opening your deployed /exec URL directly, not by clicking Run in the editor." });
  }
  const action = e.parameter.action;
  if (action === "guests") {
    return respond({ guests: readGuests() });
  }
  if (action === "guest") {
    return respond({ guest: findGuest(e.parameter.id) });
  }
  if (action === "response") {
    return respond({ response: findResponse(e.parameter.id) });
  }
  if (action === "responses") {
    return respond({ responses: readResponses() });
  }
  if (action === "gallery") {
    return respond({ photos: readGallery() });
  }
  if (action === "guestList") {
    return respond({ guests: readGuestList() });
  }
  if (action === "tables") {
    return respond({ tables: readTables() });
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
  if (data.action === "updateGuest") {
    updateGuest(data);
    return respond({ ok: true });
  }
  if (data.action === "rsvp") {
    upsertResponse(data);
    return respond({ ok: true });
  }
  if (data.action === "setLock") {
    setLock(data.id, data.locked);
    return respond({ ok: true });
  }
  if (data.action === "updateGuestListRow") {
    return respond(updateGuestListRow(data));
  }
  if (data.action === "addGuestListRows") {
    return respond(addGuestListRows(data));
  }
  if (data.action === "deleteGuestListRow") {
    return respond(deleteGuestListRow(data));
  }
  if (data.action === "saveTables") {
    return respond(saveTables(data));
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

function findGuest(id) {
  if (!id) return null;
  const guests = readGuests();
  return guests.find((g) => String(g.id) === String(id)) || null;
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

function updateGuest(guest) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(GUESTS_SHEET);
  const values = sheet.getDataRange().getValues();
  for (let i = 1; i < values.length; i++) {
    if (String(values[i][0]) === String(guest.id)) {
      sheet.getRange(i + 1, 1, 1, 4).setValues([[guest.id, guest.label, (guest.names || []).join(", "), guest.maxPax]]);
      return;
    }
  }
  // Guest wasn't found (shouldn't normally happen) — add it so the edit isn't lost.
  addGuest(guest);
}

function upsertResponse(data) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(RESPONSES_SHEET);
  const values = sheet.getDataRange().getValues();
  const headers = values[0];
  const idCol = headers.indexOf("id");
  const row = [
    data.id || "",
    new Date(),
    data.label || "",
    (data.attendingNames || []).join(", "),
    data.attending || "",
    data.guestCount || "",
    data.message || "",
    true, // always re-lock on (re)submit
  ];

  if (idCol !== -1 && data.id) {
    for (let i = 1; i < values.length; i++) {
      if (String(values[i][idCol]) === String(data.id)) {
        sheet.getRange(i + 1, 1, 1, row.length).setValues([row]);
        return;
      }
    }
  }
  sheet.appendRow(row);
}

function readResponses() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(RESPONSES_SHEET);
  const values = sheet.getDataRange().getValues();
  const [headers, ...rows] = values;
  return rows
    .filter((row) => row.some((cell) => cell !== ""))
    .map((row) => {
      const obj = {};
      headers.forEach((h, i) => (obj[h] = row[i]));
      obj.locked = obj.locked === false ? false : true;
      return obj;
    });
}

function setLock(id, locked) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(RESPONSES_SHEET);
  const values = sheet.getDataRange().getValues();
  const headers = values[0];
  const idCol = headers.indexOf("id");
  const lockedCol = headers.indexOf("locked");
  if (idCol === -1 || lockedCol === -1) return;
  for (let i = 1; i < values.length; i++) {
    if (String(values[i][idCol]) === String(id)) {
      sheet.getRange(i + 1, lockedCol + 1).setValue(locked === true || locked === "true");
      return;
    }
  }
}

function findResponse(id) {
  if (!id) return null;
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(RESPONSES_SHEET);
  const values = sheet.getDataRange().getValues();
  const [headers, ...rows] = values;
  const idCol = headers.indexOf("id");
  if (idCol === -1) return null;
  const row = rows.find((r) => String(r[idCol]) === String(id));
  if (!row) return null;
  const obj = {};
  headers.forEach((h, i) => (obj[h] = row[i]));
  obj.locked = obj.locked === false ? false : true;
  return obj;
}

function respond(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function readGallery() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(GALLERY_SHEET);
  if (!sheet) return []; // Gallery tab hasn't been added yet — that's fine, site falls back to local placeholders.
  const values = sheet.getDataRange().getValues();
  const [headers, ...rows] = values;
  const urlCol = headers.indexOf("url");
  if (urlCol === -1) return [];
  return rows.map((r) => r[urlCol]).filter((v) => v && String(v).trim());
}

/**
 * Run THIS function (not doGet) from the editor's ▶ Run button to safely
 * test reading guests without a real web request. Check the "Execution log"
 * (View > Logs, or Ctrl+Enter) for the output.
 */
function testReadGuests() {
  Logger.log(JSON.stringify(readGuests()));
}

/**
 * Same idea for the GuestList tab: Run this to see what the site will get.
 */
function testReadGuestList() {
  Logger.log(JSON.stringify(readGuestList()));
}

// --- GuestList tab (admin Guest management) --------------------------------

const GUEST_LIST_SHEET = "GuestList";
const GUEST_LIST_HEADERS = ["name", "type", "table", "invitation", "seat"];
const GUEST_TYPES = [
  "Bride",
  "Groom",
  "Family of bride",
  "Family of groom",
  "Sponsor (bride)",
  "Sponsor (groom)",
  "Ninong & Ninang (bride)",
  "Ninong & Ninang (groom)",
  "Entourage (bride)",
  "Entourage (groom)",
  "Bride guest",
  "Groom guest",
];

function setupGuestList() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(GUEST_LIST_SHEET);
  if (!sheet) sheet = ss.insertSheet(GUEST_LIST_SHEET);
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(GUEST_LIST_HEADERS);
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, GUEST_LIST_HEADERS.length).setFontWeight("bold");
  }
  const cols = guestListColumns_(sheet);
  ensureGuestListColumn_(sheet, cols, "seat");
  if (cols.type) {
    const rule = SpreadsheetApp.newDataValidation()
      .requireValueInList(GUEST_TYPES, true)
      .setAllowInvalid(true)
      .build();
    sheet.getRange(2, cols.type, sheet.getMaxRows() - 1, 1).setDataValidation(rule);
  }
  if (cols.table) {
    // Plain text, so "TBD" and "5" are stored as typed.
    sheet.getRange(2, cols.table, sheet.getMaxRows() - 1, 1).setNumberFormat("@");
  }
  if (cols.seat) sheet.getRange(2, cols.seat, sheet.getMaxRows() - 1, 1).setNumberFormat("@");
}

// Adds a missing column header (e.g. "seat" on an older GuestList tab) at the
// end of row 1 and records its position in cols.
function ensureGuestListColumn_(sheet, cols, field) {
  if (cols[field]) return cols[field];
  const col = Math.max(sheet.getLastColumn(), 1) + 1;
  sheet.getRange(1, col).setValue(field).setFontWeight("bold");
  cols[field] = col;
  return col;
}

// Header name -> 1-based column number, case-insensitive.
function guestListColumns_(sheet) {
  const lastCol = Math.max(sheet.getLastColumn(), 1);
  const headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
  const cols = {};
  headers.forEach((h, i) => {
    const key = String(h).trim().toLowerCase();
    if (GUEST_LIST_HEADERS.indexOf(key) !== -1 && !cols[key]) cols[key] = i + 1;
  });
  return cols;
}

function readGuestList() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(GUEST_LIST_SHEET);
  if (!sheet || sheet.getLastRow() < 2) return [];
  const cols = guestListColumns_(sheet);
  if (!cols.name) return [];
  const values = sheet.getRange(2, 1, sheet.getLastRow() - 1, sheet.getLastColumn()).getValues();
  const cell = (row, col) => (col ? String(row[col - 1]).trim() : "");
  const guests = [];
  values.forEach((row, i) => {
    const name = cell(row, cols.name);
    if (!name) return;
    guests.push({
      row: i + 2,
      name: name,
      type: cell(row, cols.type),
      table: cell(row, cols.table),
      invitation: cell(row, cols.invitation),
      seat: cell(row, cols.seat),
    });
  });
  return guests;
}

// Finds a person's row. The site sends the row number it last saw plus the
// name; if rows were sorted, inserted or deleted since, it finds the person by
// name instead, so it never touches the wrong person. Returns 0 if not found.
function findGuestListRow_(sheet, cols, data) {
  const wanted = String(data.name || "").trim().toLowerCase();
  if (!wanted) return 0;
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return 0;
  const names = sheet.getRange(2, cols.name, lastRow - 1, 1).getValues();
  const at = (r) => String(names[r - 2][0]).trim().toLowerCase();
  const hinted = Number(data.row);
  if (hinted >= 2 && hinted <= lastRow && at(hinted) === wanted) return hinted;
  for (let r = 2; r <= lastRow; r++) {
    if (at(r) === wanted) return r;
  }
  return 0;
}

function withGuestList_(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(GUEST_LIST_SHEET);
    if (!sheet) return { ok: false, error: "No GuestList tab" };
    const cols = guestListColumns_(sheet);
    if (!cols.name) return { ok: false, error: "GuestList has no name column" };
    return fn(sheet, cols);
  } finally {
    lock.releaseLock();
  }
}

// Updates type, table and/or invitation for one person (only the fields sent).
// data.newName renames them; refused if blank or already used by someone else,
// since names are how rows are found.
function updateGuestListRow(data) {
  return withGuestList_((sheet, cols) => {
    const row = findGuestListRow_(sheet, cols, data);
    if (!row) return { ok: false, error: "Guest not found" };
    if (data.newName !== undefined) {
      const newName = String(data.newName).replace(/\s+/g, " ").trim();
      if (!newName) return { ok: false, error: "Name can't be empty" };
      const names = sheet.getRange(2, cols.name, sheet.getLastRow() - 1, 1).getValues();
      const taken = names.some((n, i) => i + 2 !== row && String(n[0]).trim().toLowerCase() === newName.toLowerCase());
      if (taken) return { ok: false, error: "Name already used" };
      sheet.getRange(row, cols.name).setValue(newName);
    }
    if (data.seat !== undefined) ensureGuestListColumn_(sheet, cols, "seat");
    ["type", "table", "invitation", "seat"].forEach((field) => {
      if (cols[field] && data[field] !== undefined) {
        const cell = sheet.getRange(row, cols[field]);
        if (field === "table" || field === "seat") cell.setNumberFormat("@");
        cell.setValue(data[field]);
      }
    });
    return { ok: true, row: row, renamed: data.newName !== undefined };
  });
}

// Appends people: data.guests = [{ name, type, table, invitation }, ...].
// Fills only the known columns, so any extra columns you added stay blank.
function addGuestListRows(data) {
  return withGuestList_((sheet, cols) => {
    const guests = (data.guests || []).filter((g) => g && String(g.name || "").trim());
    if (!guests.length) return { ok: true, added: 0 };
    const width = Math.max(sheet.getLastColumn(), GUEST_LIST_HEADERS.length);
    const rows = guests.map((g) => {
      const row = new Array(width).fill("");
      GUEST_LIST_HEADERS.forEach((field) => {
        if (cols[field]) row[cols[field] - 1] = String(g[field] || "").trim();
      });
      return row;
    });
    const start = sheet.getLastRow() + 1;
    if (cols.table) sheet.getRange(start, cols.table, rows.length, 1).setNumberFormat("@");
    sheet.getRange(start, 1, rows.length, width).setValues(rows);
    return { ok: true, added: rows.length };
  });
}

function deleteGuestListRow(data) {
  return withGuestList_((sheet, cols) => {
    const row = findGuestListRow_(sheet, cols, data);
    if (!row) return { ok: false, error: "Guest not found" };
    sheet.deleteRow(row);
    return { ok: true };
  });
}

// --- Tables tab (admin Tables page) -----------------------------------------

const TABLES_SHEET = "Tables";
const TABLES_HEADERS = ["table", "name", "seats"];

function readTables() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(TABLES_SHEET);
  if (!sheet || sheet.getLastRow() < 2) return [];
  return sheet
    .getRange(2, 1, sheet.getLastRow() - 1, 3)
    .getValues()
    .filter((r) => String(r[0]).trim() !== "")
    .map((r) => ({ table: String(r[0]).trim(), name: String(r[1]).trim(), seats: Number(r[2]) || 0 }));
}

// Replaces the whole table list: data.tables = [{ table, name, seats }, ...].
function saveTables(data) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    let sheet = ss.getSheetByName(TABLES_SHEET);
    if (!sheet) {
      sheet = ss.insertSheet(TABLES_SHEET);
      sheet.appendRow(TABLES_HEADERS);
      sheet.setFrozenRows(1);
      sheet.getRange(1, 1, 1, 3).setFontWeight("bold");
    }
    if (sheet.getLastRow() > 1) sheet.getRange(2, 1, sheet.getLastRow() - 1, 3).clearContent();
    const rows = (data.tables || []).map((t) => [String(t.table), String(t.name || ""), Number(t.seats) || 0]);
    if (rows.length) {
      sheet.getRange(2, 1, rows.length, 1).setNumberFormat("@");
      sheet.getRange(2, 1, rows.length, 3).setValues(rows);
    }
    return { ok: true, saved: rows.length };
  } finally {
    lock.releaseLock();
  }
}
