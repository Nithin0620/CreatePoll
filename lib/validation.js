export function validateQuestion(value) {
  const question = String(value ?? "").trim().replace(/\s+/g, " ");

  if (question.length < 3 || question.length > 200) {
    throw new Error("Question must be between 3 and 200 characters.");
  }

  return question;
}

export const POLL_TYPES = [
  "SINGLE",
  "MULTIPLE",
  "DATE_TIME",
  "RANKED",
  "RATING",
  "YES_NO_MAYBE",
  "OPEN",
];

export function validateType(value) {
  if (!POLL_TYPES.includes(String(value))) {
    throw new Error("Choose a valid poll type.");
  }

  return String(value);
}

export function validateOptions(values, type = "SINGLE") {
  if (type === "DATE_TIME") return [];
  if (type === "YES_NO_MAYBE") return ["Yes", "No", "Maybe"];
  if (type === "OPEN") return ["Answer"];

  return validateTextOptions(values);
}

function validateTextOptions(values) {
  const seen = new Set();
  const options = [];

  for (const raw of values) {
    const label = String(raw ?? "").trim().replace(/\s+/g, " ");
    if (!label) continue;
    if (label.length > 120) {
      throw new Error("Each option must be 120 characters or fewer.");
    }

    const key = label.toLowerCase();
    if (seen.has(key)) {
      throw new Error("Options must be unique.");
    }

    seen.add(key);
    options.push(label);
  }

  if (options.length < 2 || options.length > 20) {
    throw new Error("Add between 2 and 20 options.");
  }

  return options;
}

export function parseTimezoneOffset(value) {
  const parsed = Number.parseInt(String(value ?? "0"), 10);
  if (Number.isInteger(parsed) && parsed >= -840 && parsed <= 840) {
    return parsed;
  }

  return 0;
}

export function validateSlotValues(values, type, offsetMinutes = 0) {
  if (type !== "DATE_TIME") return [];

  const offset = parseTimezoneOffset(offsetMinutes);
  const slots = [];
  for (const raw of values) {
    const text = String(raw ?? "").trim();
    if (!text) continue;

    const utcMs = Date.parse(`${text}:00Z`);
    const date = new Date(utcMs + offset * 60_000);
    if (Number.isNaN(date.getTime())) {
      throw new Error("Enter valid date and time slots.");
    }

    slots.push({
      start: date.toISOString(),
      end: null,
      timeZone: "UTC",
      allDay: false,
    });
  }

  if (slots.length < 2 || slots.length > 20) {
    throw new Error("Add between 2 and 20 time slots.");
  }

  return slots;
}

export function parseScaleMax(value, type) {
  if (type !== "RATING") return 5;

  const parsed = Number.parseInt(String(value ?? "5"), 10);
  if (parsed !== 5 && parsed !== 10) {
    throw new Error("Choose a 5-point or 10-point rating scale.");
  }

  return parsed;
}

export function parseMaxSelections(value, type, optionCount) {
  if (type === "SINGLE" || type === "YES_NO_MAYBE" || type === "OPEN") return 1;
  if (type === "RANKED" || type === "RATING") return optionCount;

  const parsed = Number.parseInt(String(value ?? "1"), 10);
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > optionCount) {
    throw new Error("Select a valid number of choices.");
  }

  return parsed;
}

export function parseBoolean(value) {
  return value === "on" || value === "true" || value === "1";
}

export function parseVisibility(value) {
  if (value !== "PUBLIC" && value !== "RESTRICTED") {
    throw new Error("Choose a valid visibility setting.");
  }

  return value;
}

export function parseRevealCondition(value, { visibility, hideResults }) {
  if (!hideResults) return "IMMEDIATE";

  if (!["ALL_VOTED", "CLOSED", "MANUAL"].includes(String(value))) {
    throw new Error("Choose when results should be revealed.");
  }

  if (value === "ALL_VOTED" && visibility !== "RESTRICTED") {
    throw new Error("Reveal after everyone votes requires an invited group.");
  }

  return value;
}

export function parsePassword(value) {
  if (!value || !String(value).trim()) return null;

  const password = String(value).trim();
  if (password.length < 3 || password.length > 100) {
    throw new Error("Password must be between 3 and 100 characters.");
  }

  return password;
}

export function validateSingleOption(value) {
  const label = String(value ?? "").trim().replace(/\s+/g, " ");

  if (!label || label.length > 120) {
    throw new Error("Enter an option of 120 characters or fewer.");
  }

  return label;
}

export function validateRanks(values, optionIds) {
  if (values.length !== optionIds.length) {
    throw new Error("Give every option a rank.");
  }

  const ranks = values.map((value) => Number.parseInt(String(value ?? ""), 10));
  const unique = new Set(ranks);

  if (
    ranks.some((rank) => !Number.isInteger(rank) || rank < 1 || rank > optionIds.length) ||
    unique.size !== optionIds.length
  ) {
    throw new Error("Ranks must be unique numbers from 1 to the option count.");
  }

  return optionIds.map((optionId, index) => ({ optionId, rank: ranks[index] }));
}

export function validateScores(values, optionIds, scaleMax) {
  if (values.length !== optionIds.length) {
    throw new Error("Rate every option.");
  }

  const scores = values.map((value) => Number.parseInt(String(value ?? ""), 10));

  if (scores.some((score) => !Number.isInteger(score) || score < 1 || score > scaleMax)) {
    throw new Error(`Scores must be between 1 and ${scaleMax}.`);
  }

  return optionIds.map((optionId, index) => ({ optionId, score: scores[index] }));
}

export function validateTextAnswers(values, optionIds) {
  const answers = values
    .map((value) => String(value ?? "").trim().replace(/\s+/g, " "))
    .filter(Boolean);

  if (answers.length === 0 || answers.length > optionIds.length) {
    throw new Error("Add between 1 and 20 answers.");
  }

  if (answers.some((answer) => answer.length > 500)) {
    throw new Error("Each answer must be 500 characters or fewer.");
  }

  return optionIds.slice(0, answers.length).map((optionId, index) => ({
    optionId,
    textValue: answers[index],
  }));
}

export function parseQuorum(value) {
  if (value === null || value === undefined || String(value).trim() === "") {
    return 1;
  }

  const parsed = Number.parseInt(String(value), 10);
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 10000) {
    throw new Error("Quorum must be between 1 and 10,000.");
  }

  return parsed;
}

export function parseClosingDate(value, offsetMinutes = 0) {
  if (!value || !String(value).trim()) return null;

  const text = String(value).trim();
  const offset = parseTimezoneOffset(offsetMinutes);
  const hasZone = /([zZ]|[+-]\d{2}:\d{2})$/.test(text);
  const date = hasZone
    ? new Date(text)
    : new Date(Date.parse(text.length === 16 ? `${text}:00Z` : `${text}Z`) + offset * 60_000);

  if (Number.isNaN(date.getTime()) || date.getTime() <= Date.now()) {
    throw new Error("Closing time must be in the future.");
  }

  return date;
}
