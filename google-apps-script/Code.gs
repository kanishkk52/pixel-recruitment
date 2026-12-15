// Public submission-only web app. No read, update, or delete API is exposed.
const SPREADSHEET_ID = "1MFwSImbYit2S5DfYVoTFrIpNNFM7dy5cFelKVqL6Lrs";
const ROLES = ["Technical & Digital Media","Event Operations & Coordination","Social Media Manager","Photography","PR, Marketing & Content Creation","Graphic Designer","Videography","Image & Video Editor"];
const HEADERS = ["Application ID", "Submitted At (UTC)", "Name", "Email", "Institution", "Course / Branch", "Current Year", "WhatsApp Number", "Primary Role", "Secondary Role", "Request ID", "Request Hash"];
const institutions = [
  "Sri Aurobindo Institute of Technology (SAIT)",
  "Sri Aurobindo Institute of Pharmacy (SAIP)",
  "Sri Aurobindo Institute of Management and Science (SAIMS)",
  "Arena Animation", "Centre of Design Studies (CDS)"
];
const years = ["1st Year", "2nd Year", "3rd Year", "4th Year", "Other"];
function validateApplication(payload, roles) {
  const input = payload && typeof payload === "object" ? payload : {};
  const text = key => typeof input[key] === "string" ? input[key].trim() : "";
  const name = text("name"), email = text("email").toLowerCase();
  const institution = text("institution"), course = text("course");
  const year = text("year"), whatsapp = text("whatsapp");
  const requestId = text("requestId");
  const { primary, secondary = null } = input;
  const role = value => Number.isInteger(value) && value >= 1 && value <= roles.length;
  if (!name || name.length > 100) return { error: "Enter a name of up to 100 characters." };
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Enter a valid email address." };
  if (!institutions.includes(institution)) return { error: "Choose your institution." };
  if (!course || course.length > 120) return { error: "Enter a course / branch of up to 120 characters." };
  if (!years.includes(year)) return { error: "Choose your current year." };
  if (whatsapp.length > 30 || !/^\+?[\d\s()-]+$/.test(whatsapp) || whatsapp.replace(/\D/g, "").length < 7 || whatsapp.replace(/\D/g, "").length > 15) return { error: "Enter a valid WhatsApp number (7–15 digits)." };
  if (!role(primary) || (secondary !== null && (!role(secondary) || secondary === primary))) return { error: "Choose a primary and, optionally, a different secondary position." };
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(requestId)) return { error: "Invalid submission reference. Reload the form and try again." };
  return { name, email, institution, course, year, whatsapp, primaryRole: roles[primary - 1], secondaryRole: secondary === null ? "" : roles[secondary - 1], requestId };
}

function reply(data) {
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
}
function doPost(e) {
  let lock;
  try {
    if (!e || !e.postData || e.postData.contents.length > 8192) return reply({ code: "INVALID_APPLICATION" });
    const body = JSON.parse(e.postData.contents);
    const a = body.application || {};
    const app = validateApplication({ ...a, primary: ROLES.indexOf(a.primaryRole) + 1, secondary: a.secondaryRole ? ROLES.indexOf(a.secondaryRole) + 1 : null }, ROLES);
    if (app.error) return reply({ code: "INVALID_APPLICATION" });
    const hash = Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, JSON.stringify(app)));
    lock = LockService.getScriptLock();
    lock.waitLock(20000);
    const book = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheet = book.getSheetById(0);
    if (!sheet) throw new Error("Missing target tab");
    if (sheet.getLastRow() === 0) {
      sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);
      sheet.setFrozenRows(1);
    } else if (JSON.stringify(sheet.getRange(1, 1, 1, HEADERS.length).getValues()[0]) !== JSON.stringify(HEADERS)) {
      throw new Error("Unexpected columns; refusing to overwrite data");
    }
    const rows = sheet.getLastRow() > 1 ? sheet.getRange(2, 1, sheet.getLastRow() - 1, HEADERS.length).getValues() : [];
    const prior = rows.find(row => row[10] === app.requestId);
    if (prior) return prior[11] === hash ? reply({ saved: true, id: prior[0], replayed: true }) : reply({ code: "REQUEST_CONFLICT" });
    if (rows.some(row => String(row[3]).trim().toLowerCase() === app.email)) return reply({ code: "DUPLICATE_EMAIL" });
    let id;
    do { id = "PIXEL-" + Utilities.getUuid(); } while (rows.some(row => row[0] === id));
    // Prefix formula-like input; phone numbers stay text and keep their leading +/zero.
    const safe = value => /^[=+\-@\t\r\n]/.test(value) ? "'" + value : value;
    const row = [id, new Date().toISOString(), app.name, app.email, app.institution, app.course, app.year, app.whatsapp, app.primaryRole, app.secondaryRole, app.requestId, hash].map(safe);
    const range = sheet.getRange(sheet.getLastRow() + 1, 1, 1, HEADERS.length);
    range.setNumberFormat("@");
    range.setValues([row]);
    SpreadsheetApp.flush();
    return reply({ saved: true, id, replayed: false });
  } catch (error) {
    return reply({ code: "STORAGE_UNAVAILABLE" });
  } finally {
    if (lock && lock.hasLock()) lock.releaseLock();
  }
}
