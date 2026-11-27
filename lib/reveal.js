export function shouldRevealResults(poll, memberCount = 0, ballotCount = 0) {
  if (!poll.hideResults || poll.status === "CLOSED") return true;

  if (poll.revealCondition === "MANUAL") {
    return Boolean(poll.resultsRevealedAt);
  }

  if (poll.revealCondition === "ALL_VOTED") {
    return (
      poll.visibility === "RESTRICTED" &&
      memberCount > 0 &&
      ballotCount >= memberCount
    );
  }

  if (poll.revealCondition === "CLOSED") {
    return poll.status === "CLOSED";
  }

  return true;
}

export function revealText(poll) {
  if (!poll.hideResults) return "Results appear as votes come in.";

  if (poll.revealCondition === "ALL_VOTED") {
    return "Results appear when everyone invited has voted.";
  }

  if (poll.revealCondition === "CLOSED") {
    return "Results appear when the poll closes.";
  }

  if (poll.revealCondition === "MANUAL") {
    return "Results appear when the creator reveals them.";
  }

  return "Results are hidden.";
}
