import { Prisma, TaskInstanceStatus } from "@prisma/client";

import { BADGE_DEFINITIONS } from "@/lib/constants";
import { addDays, formatDateOnly, parseDateOnly } from "@/lib/date";
import { prisma } from "@/lib/prisma";

async function createBadgeAward(
  tx: Prisma.TransactionClient,
  profileId: string,
  badgeCode: keyof typeof BADGE_DEFINITIONS,
  awardedForDate: string,
  meta?: Prisma.JsonObject,
) {
  const existing = await tx.profileBadge.findFirst({
    where: {
      profileId,
      badgeCode,
      awardedForDate: parseDateOnly(awardedForDate),
    },
  });

  if (existing) {
    return existing;
  }

  const definition = BADGE_DEFINITIONS[badgeCode];
  const badgeAward = await tx.profileBadge.create({
    data: {
      profileId,
      badgeCode,
      awardedForDate: parseDateOnly(awardedForDate),
      meta,
    },
  });

  await tx.pointEvent.upsert({
    where: {
      profileId_sourceType_sourceId: {
        profileId,
        sourceType: "BADGE",
        sourceId: `${badgeCode}:${awardedForDate}`,
      },
    },
    update: {},
    create: {
      profileId,
      points: definition.points,
      sourceType: "BADGE",
      sourceId: `${badgeCode}:${awardedForDate}`,
    },
  });

  return badgeAward;
}

export async function awardBadges(
  tx: Prisma.TransactionClient,
  profileId: string,
  dueDate: string,
) {
  const dueDateObject = parseDateOnly(dueDate);
  const allInstances = await tx.taskInstance.findMany({
    where: {
      profileId,
      dueDate: dueDateObject,
    },
    select: {
      id: true,
      status: true,
    },
  });

  if (
    allInstances.length > 0 &&
    allInstances.every(
      (instance) => instance.status === TaskInstanceStatus.APPROVED,
    )
  ) {
    await createBadgeAward(tx, profileId, "PERFECT_DAY", dueDate, {
      approvedTaskCount: allInstances.length,
    });
  }

  const streakWindow = Array.from({ length: 7 }, (_, index) =>
    addDays(dueDate, -index),
  ).reverse();
  const perfectDays = await tx.profileBadge.findMany({
    where: {
      profileId,
      badgeCode: "PERFECT_DAY",
      awardedForDate: {
        gte: parseDateOnly(streakWindow[0]),
        lte: dueDateObject,
      },
    },
    select: {
      awardedForDate: true,
    },
  });

  const perfectDaySet = new Set(
    perfectDays
      .map((badge) => badge.awardedForDate)
      .filter((value): value is Date => Boolean(value))
      .map((value) => formatDateOnly(value)),
  );

  const hasStreak = streakWindow.every((date) => perfectDaySet.has(date));
  if (hasStreak) {
    const existingStreak = await tx.profileBadge.findFirst({
      where: {
        profileId,
        badgeCode: "STREAK_7",
      },
    });

    if (!existingStreak) {
      await createBadgeAward(tx, profileId, "STREAK_7", dueDate, {
        streakLength: 7,
        dates: streakWindow,
      });
    }
  }

  const approvedPianoCount = await tx.taskInstance.count({
    where: {
      profileId,
      categoryKey: "piano",
      status: TaskInstanceStatus.APPROVED,
    },
  });

  if (approvedPianoCount >= 10) {
    const existingPianoBadge = await tx.profileBadge.findFirst({
      where: {
        profileId,
        badgeCode: "PIANO_10",
      },
    });

    if (!existingPianoBadge) {
      await createBadgeAward(tx, profileId, "PIANO_10", dueDate, {
        approvedPianoCount,
      });
    }
  }
}

export async function getCurrentPerfectDayStreak(
  profileId: string,
  asOfDate: string,
) {
  const badges = await prisma.profileBadge.findMany({
    where: {
      profileId,
      badgeCode: "PERFECT_DAY",
      awardedForDate: {
        lte: parseDateOnly(asOfDate),
      },
    },
    select: {
      awardedForDate: true,
    },
    orderBy: {
      awardedForDate: "desc",
    },
  });

  const perfectDaySet = new Set(
    badges
      .map((badge) => badge.awardedForDate)
      .filter((value): value is Date => Boolean(value))
      .map((value) => formatDateOnly(value)),
  );

  let streak = 0;
  let cursor = asOfDate;

  while (perfectDaySet.has(cursor)) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }

  return streak;
}
