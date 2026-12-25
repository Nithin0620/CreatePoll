import test from "node:test";
import assert from "node:assert/strict";
import { verifyCaptcha } from "../lib/captcha.js";
import { decisionFromTally } from "../lib/decision.js";
import { formatSlot } from "../lib/datetime.js";
import { hashInviteToken, createInviteToken } from "../lib/invite.js";
import { hashPassword, verifyPassword } from "../lib/password.js";
import { shouldRevealResults } from "../lib/reveal.js";
import { createSignedValue, readSignedValue } from "../lib/signed-cookie.js";
import { slugify, withSuffix } from "../lib/slug.js";
import { rateLimitBucket, rateLimitKey } from "../lib/rate-limit-key.js";
import { makeRRule, nextOccurrence, parseRRule } from "../lib/rrule.js";
import { reminderKey, reminderSchedule } from "../lib/reminders.js";
import { BUILT_IN_TEMPLATES, templateOptions } from "../lib/templates.js";
import { tallyPoll } from "../lib/tally.js";
import {
  parseBoolean,
  parseClosingDate,
  parseMaxSelections,
  parsePassword,
  parseQuorum,
  parseRevealCondition,
  parseScaleMax,
  parseTimezoneOffset,
  parseVisibility,
  validateOptions,
  validateQuestion,
  validateRanks,
  validateScores,
  validateSingleOption,
  validateSlotValues,
  validateTextAnswers,
  validateType,
} from "../lib/validation.js";

test("slugify creates a shareable slug", () => {
  assert.equal(slugify("Should we goa this weekend?"), "should-we-goa-this-weekend");
  assert.equal(slugify("  What's for Lunch!!  "), "what-s-for-lunch");
  assert.equal(slugify("***"), "poll");
});

test("withSuffix keeps slugs within the limit", () => {
  const slug = withSuffix("a".repeat(60), "abcd1234");
  assert.ok(slug.length <= 60);
  assert.match(slug, /-abcd1234$/);
});

test("validateQuestion trims and enforces length", () => {
  assert.equal(validateQuestion("  Where   should we go?  "), "Where should we go?");
  assert.throws(() => validateQuestion("no"), /between 3 and 200/);
});

test("validateOptions removes blanks and rejects duplicates", () => {
  assert.deepEqual(validateOptions([" Goa ", "", "Manali", "Pondicherry "]), [
    "Goa",
    "Manali",
    "Pondicherry",
  ]);
  assert.throws(() => validateOptions(["Goa", "goa"]), /unique/);
  assert.throws(() => validateOptions(["Only one"]), /between 2 and 20/);
});

test("type and max selections are constrained", () => {
  assert.equal(validateType("RANKED"), "RANKED");
  assert.throws(() => validateType("UNKNOWN"), /valid poll type/);
  assert.equal(parseMaxSelections("3", "MULTIPLE", 4), 3);
  assert.equal(parseMaxSelections("9", "SINGLE", 4), 1);
  assert.equal(parseMaxSelections("", "RANKED", 3), 3);
  assert.throws(() => parseMaxSelections("5", "MULTIPLE", 4), /valid number/);
});

test("closing date must be in the future", () => {
  assert.equal(parseClosingDate(""), null);
  assert.throws(() => parseClosingDate("2020-01-01T00:00"), /future/);
});

test("privacy settings parse safely", () => {
  assert.equal(parseVisibility("RESTRICTED"), "RESTRICTED");
  assert.throws(() => parseVisibility("PRIVATE"), /valid visibility/);
  assert.equal(parseBoolean("on"), true);
  assert.equal(parseBoolean(null), false);
  assert.equal(parsePassword(""), null);
  assert.throws(() => parsePassword("ab"), /between 3 and 100/);
  assert.equal(validateSingleOption("  A new   option "), "A new option");
  assert.equal(
    parseRevealCondition("CLOSED", { visibility: "PUBLIC", hideResults: true }),
    "CLOSED",
  );
  assert.equal(
    parseRevealCondition("ANYTHING", { visibility: "PUBLIC", hideResults: false }),
    "IMMEDIATE",
  );
  assert.throws(
    () => parseRevealCondition("ALL_VOTED", { visibility: "PUBLIC", hideResults: true }),
    /invited group/,
  );
});

test("passwords are hashed and verified", () => {
  const stored = hashPassword("weekend-trip");
  assert.notEqual(stored, "weekend-trip");
  assert.equal(verifyPassword("weekend-trip", stored), true);
  assert.equal(verifyPassword("wrong", stored), false);
  assert.equal(verifyPassword("anything", null), false);
});

test("signed values reject tampering and expiry", () => {
  const token = createSignedValue({ pollId: "poll-1" }, 60);
  assert.deepEqual(readSignedValue(token)?.pollId, "poll-1");
  assert.equal(readSignedValue(`${token}x`), null);
  assert.equal(readSignedValue(createSignedValue({ pollId: "poll-1" }, -1)), null);
});

test("invite tokens hash consistently", () => {
  const token = createInviteToken();
  assert.equal(hashInviteToken(token), hashInviteToken(token));
  assert.notEqual(hashInviteToken(token), hashInviteToken("other-token"));
});

test("fixed and date poll inputs normalize", () => {
  assert.deepEqual(validateOptions(["ignored"], "YES_NO_MAYBE"), ["Yes", "No", "Maybe"]);
  assert.deepEqual(validateOptions(["ignored"], "OPEN"), ["Answer"]);
  assert.deepEqual(validateOptions([], "DATE_TIME"), []);

  const slots = validateSlotValues(["2026-12-01T10:00", "2026-12-02T10:00"], "DATE_TIME");
  assert.equal(slots.length, 2);
  assert.equal(slots[0].start, "2026-12-01T10:00:00.000Z");
  assert.equal(slots[0].timeZone, "UTC");
  assert.throws(() => validateSlotValues(["2026-12-01T10:00"], "DATE_TIME"), /time slots/);
  assert.equal(parseScaleMax("10", "RATING"), 10);
  assert.equal(parseScaleMax("10", "SINGLE"), 5);
  assert.throws(() => parseScaleMax("7", "RATING"), /rating scale/);
});

test("rank, rating, and open answers validate", () => {
  const ids = ["a", "b", "c"];
  assert.deepEqual(validateRanks(["1", "2", "3"], ids), [
    { optionId: "a", rank: 1 },
    { optionId: "b", rank: 2 },
    { optionId: "c", rank: 3 },
  ]);
  assert.throws(() => validateRanks(["1", "1", "3"], ids), /unique numbers/);
  assert.deepEqual(validateScores(["5", "3", "1"], ids, 5), [
    { optionId: "a", score: 5 },
    { optionId: "b", score: 3 },
    { optionId: "c", score: 1 },
  ]);
  assert.throws(() => validateScores(["11", "3", "1"], ids, 5), /between 1 and 5/);
  assert.deepEqual(validateTextAnswers(["first", "", "second"], ids), [
    { optionId: "a", textValue: "first" },
    { optionId: "b", textValue: "second" },
  ]);
  assert.throws(() => validateTextAnswers(["", ""], ids), /between 1 and 20/);
});

test("count-based tally picks leaders and detects ties", () => {
  const options = [
    { id: "a", label: "Goa" },
    { id: "b", label: "Manali" },
  ];
  const selections = [
    { optionId: "a" },
    { optionId: "a" },
    { optionId: "b" },
  ];

  const result = tallyPoll({ type: "SINGLE", options, selections, totalVotes: 3 });
  assert.equal(result.rows[0].count, 2);
  assert.deepEqual(result.winnerIds, ["a"]);
  assert.equal(result.announcement, "Goa is in the lead.");

  const tied = tallyPoll({
    type: "SINGLE",
    options,
    selections: [{ optionId: "a" }, { optionId: "b" }],
    totalVotes: 2,
  });
  assert.equal(tied.announcement, "It's a tie between Goa, Manali.");
  assert.deepEqual(tied.winnerIds, []);
});

test("ranked and rating tallies use Borda points and averages", () => {
  const options = [
    { id: "a", label: "A" },
    { id: "b", label: "B" },
    { id: "c", label: "C" },
  ];

  const ranked = tallyPoll({
    type: "RANKED",
    options,
    selections: [
      { optionId: "a", rank: 1 },
      { optionId: "b", rank: 2 },
      { optionId: "c", rank: 3 },
    ],
    totalVotes: 1,
  });
  assert.equal(ranked.rows.find((row) => row.id === "a").points, 3);
  assert.deepEqual(ranked.winnerIds, ["a"]);

  const rated = tallyPoll({
    type: "RATING",
    options: options.slice(0, 2),
    selections: [
      { optionId: "a", score: 5 },
      { optionId: "a", score: 3 },
      { optionId: "b", score: 4 },
    ],
    totalVotes: 2,
  });
  assert.equal(rated.rows.find((row) => row.id === "a").average, 4);
  assert.equal(rated.rows.find((row) => row.id === "b").average, 4);
});

test("yes/no/maybe and open answers announce correctly", () => {
  const options = [
    { id: "yes", label: "Yes" },
    { id: "no", label: "No" },
    { id: "maybe", label: "Maybe" },
  ];

  const yes = tallyPoll({
    type: "YES_NO_MAYBE",
    options,
    selections: [{ optionId: "yes" }, { optionId: "yes" }, { optionId: "no" }],
    totalVotes: 3,
  });
  assert.equal(yes.announcement, "Looks like yes.");

  const open = tallyPoll({
    type: "OPEN",
    options: [{ id: "answer", label: "Answer" }],
    selections: [{ optionId: "answer", textValue: "Trip to Goa" }],
    totalVotes: 1,
  });
  assert.equal(open.answers[0].textValue, "Trip to Goa");
});

test("date slots format across timezones and DST", () => {
  const slot = { start: "2026-11-01T09:00:00.000Z", allDay: false };
  assert.match(formatSlot(slot, "UTC"), /Nov 1, 2026, 9:00 AM UTC/);
  assert.match(formatSlot(slot, "Asia/Kolkata"), /Nov 1, 2026, 2:30 PM GMT\+5:30/);
  assert.match(formatSlot(slot, "America/Los_Angeles"), /Nov 1, 2026, 1:00 AM PST/);
  assert.match(formatSlot("2026-11-01T08:00:00.000Z", "America/Los_Angeles"), /1:00 AM PDT/);
});

test("built-in templates cover every new type", () => {
  const types = BUILT_IN_TEMPLATES.map((template) => template.type);
  assert.deepEqual(
    types.sort(),
    ["DATE_TIME", "OPEN", "RANKED", "RATING", "SINGLE", "YES_NO_MAYBE"].sort(),
  );
  assert.ok(templateOptions(BUILT_IN_TEMPLATES[0].payload).length >= 2);
});

test("decision rules produce shareable outcomes", () => {
  const base = {
    type: "SINGLE",
    quorumMet: true,
    winnerIds: ["a"],
    announcement: "Goa is in the lead.",
  };

  assert.deepEqual(decisionFromTally(base), {
    winnerOptionId: "a",
    method: "COUNT",
    announcement: "Goa is in the lead.",
  });
  assert.equal(decisionFromTally({ ...base, type: "RANKED" }).method, "BORDA");
  assert.equal(decisionFromTally({ ...base, type: "RATING" }).method, "AVERAGE");
  assert.equal(decisionFromTally({ ...base, type: "OPEN" }).announcement, "No clear decision yet.");
  assert.equal(decisionFromTally({ ...base, quorumMet: false }).winnerOptionId, null);
  assert.equal(decisionFromTally({ ...base, winnerIds: ["a", "b"] }).winnerOptionId, null);
});

test("recurrence rules advance exactly one period", () => {
  const daily = makeRRule({ frequency: "DAILY", interval: "2" });
  const weekly = makeRRule({ frequency: "WEEKLY", interval: "1", weekday: "MO" });
  const anchor = new Date("2026-11-27T10:30:00.000Z");

  assert.equal(daily, "FREQ=DAILY;INTERVAL=2");
  assert.deepEqual(parseRRule(daily), { freq: "DAILY", interval: 2, byDay: null });
  assert.equal(nextOccurrence(daily, anchor).toISOString(), "2026-11-29T10:30:00.000Z");
  assert.equal(nextOccurrence(weekly, anchor).toISOString(), "2026-11-30T10:30:00.000Z");
  assert.throws(() => makeRRule({ frequency: "HOURLY" }), /frequency/);
  assert.throws(() => parseRRule("FREQ=WEEKLY;INTERVAL=1;BYDAY=XX"), /invalid recurrence rule/);
});

test("reminder schedule allows two nudges before close", () => {
  const createdAt = new Date("2026-11-27T00:00:00.000Z");
  const now = new Date("2026-12-02T00:00:00.000Z");
  const schedule = reminderSchedule({
    createdAt,
    closesAt: new Date("2026-12-20T00:00:00.000Z"),
    now,
  });

  assert.deepEqual(
    schedule.map((item) => item.nudge),
    [1, 2],
  );
  assert.equal(schedule[0].dueAt.toISOString(), "2026-11-29T00:00:00.000Z");
  assert.equal(reminderKey("poll-1", "user-1", 2), "poll-1:user-1:2");
  assert.deepEqual(
    reminderSchedule({ createdAt, closesAt: new Date("2026-11-28T00:00:00.000Z"), now }),
    [],
  );
});

test("rate limit keys are deterministic per bucket", () => {
  const now = new Date("2026-11-27T10:30:00.000Z");
  const bucket = rateLimitBucket(now);
  const key = rateLimitKey("poll-1", "203.0.113.5", bucket);

  assert.equal(key, rateLimitKey("poll-1", "203.0.113.5", bucket));
  assert.notEqual(key, rateLimitKey("poll-1", "203.0.113.6", bucket));
  assert.notEqual(key, rateLimitKey("poll-1", "203.0.113.5", bucket + 1));
});

test("captcha verification is optional without a secret", async () => {
  const previous = process.env.TURNSTILE_SECRET_KEY;
  delete process.env.TURNSTILE_SECRET_KEY;

  try {
    assert.equal(await verifyCaptcha(null), true);
  } finally {
    if (previous === undefined) delete process.env.TURNSTILE_SECRET_KEY;
    else process.env.TURNSTILE_SECRET_KEY = previous;
  }
});

test("reveal rules respect gating", () => {
  const base = {
    hideResults: true,
    status: "OPEN",
    revealCondition: "ALL_VOTED",
    visibility: "RESTRICTED",
    resultsRevealedAt: null,
  };

  assert.equal(shouldRevealResults(base, 3, 2), false);
  assert.equal(shouldRevealResults(base, 3, 3), true);
  assert.equal(shouldRevealResults({ ...base, revealCondition: "CLOSED" }, 3, 3), false);
  assert.equal(shouldRevealResults({ ...base, status: "CLOSED" }, 3, 0), true);
  assert.equal(
    shouldRevealResults({ ...base, revealCondition: "MANUAL", resultsRevealedAt: new Date() }, 3, 0),
    true,
  );
  assert.equal(shouldRevealResults({ ...base, hideResults: false }, 0, 0), true);
});

test("quorum and timezone offset parse and shift slots accurately", () => {
  assert.equal(parseQuorum(""), 1);
  assert.equal(parseQuorum("5"), 5);
  assert.throws(() => parseQuorum("0"), /between 1 and 10,000/);

  assert.equal(parseTimezoneOffset("-330"), -330);
  assert.equal(parseTimezoneOffset("9999"), 0);

  const slots = validateSlotValues(["2026-12-01T15:30", "2026-12-02T15:30"], "DATE_TIME", -330);
  assert.equal(slots[0].start, "2026-12-01T10:00:00.000Z");

  const closeDate = parseClosingDate("2027-01-01T15:30", -330);
  assert.equal(closeDate.toISOString(), "2027-01-01T10:00:00.000Z");
});
