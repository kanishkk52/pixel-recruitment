export const institutions = [
  "Sri Aurobindo Institute of Technology (SAIT)",
  "Sri Aurobindo Institute of Pharmacy (SAIP)",
  "Sri Aurobindo Institute of Management and Science (SAIMS)",
  "Arena Animation", "Centre of Design Studies (CDS)"
];
export const years = ["1st Year", "2nd Year", "3rd Year", "4th Year", "Other"];
export function validateApplication(payload, roles) {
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
