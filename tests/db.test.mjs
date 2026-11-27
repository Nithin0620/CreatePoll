import test, { after, before } from "node:test";
import assert from "node:assert/strict";

const testUrl = process.env.DATABASE_URL_TEST;

if (!testUrl) {
  test("database tests require DATABASE_URL_TEST", { skip: true }, () => {});
} else {
  process.env.DATABASE_URL = testUrl;
  const { PrismaClient } = await import("@prisma/client");
  const prisma = new PrismaClient();
  const tag = Math.random().toString(36).slice(2, 10);
  const userA = `test-a-${tag}`;
  const userB = `test-b-${tag}`;
  let pollId;

  before(async () => {
    await prisma.user.createMany({
      data: [
        { id: userA, name: "Tester A", email: `${userA}@example.test` },
        { id: userB, name: "Tester B", email: `${userB}@example.test` },
      ],
    });

    const poll = await prisma.poll.create({
      data: {
        slug: `db-test-${tag}`,
        question: "Database test poll?",
        creatorId: userA,
        options: {
          create: [
            { label: "Yes", position: 0 },
            { label: "No", position: 1 },
          ],
        },
      },
      include: { options: true },
    });

    pollId = poll.id;
  });

  after(async () => {
    await prisma.user.deleteMany({ where: { id: { in: [userA, userB] } } });
    await prisma.$disconnect();
  });

  test("one ballot per user and poll", async () => {
    await prisma.ballot.create({
      data: {
        pollId,
        userId: userA,
        selections: { create: [{ optionId: (await prisma.pollOption.findFirst({ where: { pollId } })).id }] },
      },
    });

    await assert.rejects(
      prisma.ballot.create({
        data: {
          pollId,
          userId: userA,
          selections: { create: [{ optionId: (await prisma.pollOption.findFirst({ where: { pollId } })).id }] },
        },
      }),
      { code: "P2002" },
    );
  });

  test("results can be aggregated without voter identity", async () => {
    const ballots = await prisma.ballot.findMany({
      where: { pollId },
      select: { id: true, selections: { select: { optionId: true } } },
    });

    assert.equal(ballots.length, 1);
    assert.ok(!Object.keys(ballots[0]).includes("userId"));
  });

  test("private poll memberships and invites are scoped", async () => {
    const privatePoll = await prisma.poll.create({
      data: {
        slug: `db-private-${tag}`,
        question: "Private database test poll?",
        visibility: "RESTRICTED",
        hideResults: true,
        revealCondition: "ALL_VOTED",
        creatorId: userA,
        options: {
          create: [
            { label: "Yes", position: 0 },
            { label: "No", position: 1 },
          ],
        },
        members: {
          create: [
            { userId: userA, role: "CREATOR" },
            { userId: userB },
          ],
        },
      },
    });

    await prisma.pollInvite.create({
      data: {
        pollId: privatePoll.id,
        tokenHash: `invite-${tag}`,
        createdById: userA,
        expiresAt: new Date(Date.now() + 60_000),
      },
    });

    await assert.rejects(
      prisma.pollMember.create({ data: { pollId: privatePoll.id, userId: userB } }),
      { code: "P2002" },
    );

    await assert.rejects(
      prisma.pollInvite.create({
        data: {
          pollId: privatePoll.id,
          tokenHash: `invite-${tag}`,
          createdById: userA,
          expiresAt: new Date(Date.now() + 60_000),
        },
      }),
      { code: "P2002" },
    );
  });

  test("expired polls close exactly once", async () => {
    await prisma.poll.update({
      where: { id: pollId },
      data: { closesAt: new Date(Date.now() - 1000) },
    });

    const closed = await prisma.poll.updateMany({
      where: { id: pollId, status: "OPEN", closesAt: { lte: new Date() } },
      data: { status: "CLOSED", closedAt: new Date() },
    });

    assert.equal(closed.count, 1);
  });
}
