const METHOD_BY_TYPE = {
  SINGLE: "COUNT",
  MULTIPLE: "COUNT",
  DATE_TIME: "COUNT",
  YES_NO_MAYBE: "COUNT",
  RANKED: "BORDA",
  RATING: "AVERAGE",
  OPEN: "OPEN",
};

export function decisionFromTally(tally) {
  const base = {
    winnerOptionId: null,
    method: METHOD_BY_TYPE[tally.type] ?? "COUNT",
    announcement: "No clear decision yet.",
  };

  if (tally.type === "OPEN" || !tally.quorumMet || tally.winnerIds.length !== 1) {
    return base;
  }

  return { ...base, winnerOptionId: tally.winnerIds[0], announcement: tally.announcement };
}
