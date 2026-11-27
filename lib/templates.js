export const BUILT_IN_TEMPLATES = [
  {
    id: "builtin-weekend",
    name: "Weekend plan",
    type: "SINGLE",
    payload: {
      question: "Where should we go this weekend?",
      options: ["Goa", "Manali", "Pondicherry"],
    },
  },
  {
    id: "builtin-yes-no-maybe",
    name: "Yes / No / Maybe",
    type: "YES_NO_MAYBE",
    payload: { question: "Are you in?", options: [] },
  },
  {
    id: "builtin-rating",
    name: "Rate the options",
    type: "RATING",
    payload: {
      question: "How would you rate each option?",
      options: ["Option A", "Option B"],
      scaleMax: 5,
    },
  },
  {
    id: "builtin-ranked",
    name: "Ranked choice",
    type: "RANKED",
    payload: {
      question: "Rank your favorites",
      options: ["Option A", "Option B", "Option C"],
    },
  },
  {
    id: "builtin-dates",
    name: "Find a time",
    type: "DATE_TIME",
    payload: {
      question: "When works for you?",
      slots: ["2026-12-01T10:00:00.000Z", "2026-12-02T10:00:00.000Z"],
    },
  },
  {
    id: "builtin-open",
    name: "Open answers",
    type: "OPEN",
    payload: { question: "What should we do?", options: [] },
  },
];

export function templatePayloadForType(type) {
  return (
    BUILT_IN_TEMPLATES.find((template) => template.type === type)?.payload ?? {
      question: "What should we decide?",
      options: ["Option A", "Option B"],
    }
  );
}

export function templateOptions(payload) {
  return Array.isArray(payload?.options) ? payload.options : [];
}

export function templateSlots(payload) {
  return Array.isArray(payload?.slots) ? payload.slots : [];
}
