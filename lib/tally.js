function rowsFor(options) {
  return options.map((option) => ({
    id: option.id,
    label: option.label,
    count: 0,
    points: 0,
    scoreTotal: 0,
    scoreCount: 0,
    average: 0,
  }));
}

function topRows(rows, metric) {
  if (rows.length === 0) return [];

  const best = Math.max(...rows.map(metric));
  return rows.filter((row) => metric(row) === best).sort((a, b) => a.id.localeCompare(b.id));
}

function names(rows) {
  return rows.map((row) => row.label).join(", ");
}

export function tallyPoll({
  type,
  options,
  selections = [],
  scaleMax = 5,
  quorum = 1,
  totalVotes = 0,
  invitedVoterCount = 0,
}) {
  const rows = rowsFor(options);
  const byId = new Map(rows.map((row) => [row.id, row]));
  const answers = [];

  for (const selection of selections) {
    const row = byId.get(selection.optionId);
    if (!row) continue;

    row.count += 1;

    if (type === "RANKED" && Number.isInteger(selection.rank)) {
      row.points += options.length - selection.rank + 1;
    }

    if (type === "RATING" && Number.isInteger(selection.score)) {
      row.scoreTotal += selection.score;
      row.scoreCount += 1;
      row.average = row.scoreTotal / row.scoreCount;
    }

    if (type === "OPEN" && selection.textValue) {
      answers.push({ id: selection.id ?? selection.optionId, textValue: selection.textValue });
    }
  }

  for (const row of rows) {
    row.average = Number(row.average.toFixed(2));
  }

  if (type === "OPEN") {
    return {
      type,
      totalVotes,
      quorumMet: totalVotes >= quorum,
      rows: [],
      answers,
      winnerIds: [],
      announcement: answers.length ? `${answers.length} open answer${answers.length === 1 ? "" : "s"} collected.` : "No answers yet.",
    };
  }

  const metric =
    type === "RANKED"
      ? (row) => row.points
      : type === "RATING"
        ? (row) => row.average
        : (row) => row.count;

  const leaders = topRows(rows, metric);
  const quorumMet = totalVotes >= quorum;
  const winnerIds = quorumMet && leaders.length === 1 ? [leaders[0].id] : [];
  let announcement = "No clear decision yet.";

  if (quorumMet && totalVotes > 0) {
    if (leaders.length > 1) {
      announcement = `It's a tie between ${names(leaders)}.`;
    } else if (type === "YES_NO_MAYBE") {
      announcement = leaders[0].label === "Yes" ? "Looks like yes." : "No clear decision yet.";
    } else if (
      type === "DATE_TIME" &&
      invitedVoterCount > 0 &&
      totalVotes >= invitedVoterCount &&
      leaders[0].count === totalVotes
    ) {
      announcement = `${leaders[0].label} works for everyone.`;
    } else {
      announcement = `${leaders[0].label} is in the lead.`;
    }
  }

  return {
    type,
    totalVotes,
    quorumMet,
    rows: rows.sort((a, b) => metric(b) - metric(a) || a.id.localeCompare(b.id)),
    answers: [],
    winnerIds,
    announcement,
  };
}
