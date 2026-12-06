export const INTEREST_OPTIONS = [
  "Joining an existing chapter",
  "Starting a new chapter",
  "Volunteering as a coordinator",
  "Partnering or supporting I-GYM",
];

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_FORMAT_REGEX = /^(?:\+[\s(]*)?[0-9(][0-9\s\-().]*[0-9]$/;

/**
 * @typedef {Object} ApplicationData
 * @property {string} name
 * @property {string} email
 * @property {string} phone
 * @property {string} location
 * @property {string} interest
 * @property {string} message
 */

/**
 * @typedef {Object} FieldError
 * @property {keyof ApplicationData} field
 * @property {string} message
 */

/**
 * Check that parentheses in a phone string are balanced and non-nested.
 * @param {string} value
 * @returns {boolean}
 */
function hasBalancedParens(value) {
  let depth = 0;
  for (const ch of value) {
    if (ch === "(") {
      if (depth > 0) return false;
      depth += 1;
    } else if (ch === ")") {
      if (depth === 0) return false;
      depth -= 1;
    }
  }
  return depth === 0;
}

/**
 * Validate a contact phone number (international-friendly E.164 digit bounds).
 * Returns an error message string when invalid, or null when valid.
 * @param {string} rawPhone
 * @returns {string | null}
 */
export function validatePhone(rawPhone) {
  const phone = String(rawPhone ?? "").trim();
  if (!phone) {
    return "Please enter a contact number.";
  }
  if (phone.length > 25) {
    return "Please enter a contact number under 25 characters.";
  }
  if (!PHONE_FORMAT_REGEX.test(phone) || !hasBalancedParens(phone)) {
    return "Please enter a valid contact number (digits, spaces, hyphens, parentheses, or a leading +).";
  }
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 7 || digits.length > 15) {
    return "Please enter a contact number with 7–15 digits.";
  }
  return null;
}

/**
 * Validate all fields of a /get-involved application submission.
 * @param {ApplicationData} data
 * @returns {FieldError[]}
 */
export function validateApplication(data) {
  /** @type {FieldError[]} */
  const errors = [];

  const name = String(data.name ?? "").trim();
  const email = String(data.email ?? "").trim();
  const location = String(data.location ?? "").trim();
  const interest = String(data.interest ?? "");
  const message = String(data.message ?? "").trim();

  if (!name || name.length < 2 || name.length > 120) {
    errors.push({ field: "name", message: "Please enter your full name (2–120 characters)." });
  }
  if (!email || email.length > 254 || !EMAIL_REGEX.test(email)) {
    errors.push({ field: "email", message: "Please enter a valid email address." });
  }
  const phoneError = validatePhone(data.phone);
  if (phoneError) {
    errors.push({ field: "phone", message: phoneError });
  }
  if (!location || location.length < 2 || location.length > 160) {
    errors.push({ field: "location", message: "Please enter your city or country (2–160 characters)." });
  }
  if (!INTEREST_OPTIONS.includes(interest)) {
    errors.push({ field: "interest", message: "Please select what you're interested in." });
  }
  if (message.length > 1000) {
    errors.push({ field: "message", message: "Please keep your message under 1000 characters." });
  }
  return errors;
}
