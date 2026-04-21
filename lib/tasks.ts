import { CheckinStatus, TaskInstanceStatus, UserRole } from "@prisma/client";
import { RRule } from "rrule";
import { z } from "zod";

import { awardBadges, getCurrentPerfectDayStreak } from "@/lib/badges";
import {
  canReviewCheckin,
  canSubmitCheckin,
  canViewProfile,
  type SessionUser,
} from "@/lib/authz";
import { CATEGORIES } from "@/lib/constants";
import {
  addDays,
  describeDate,
  formatDateOnly,
  getTodayInAppTimezone,
  parseDateOnly,
  startAndEndOfDay,
} from "@/lib/date";
import { prisma } from "@/lib/prisma";

const checkinInputSchema = z.object({
  taskInstanceId: z.string().min(1),
  minutes: z.coerce.number().int().min(0).max(600),
  reflection: z.string().trim().min(1).max(1200),
});

const reviewInputSchema = z.object({
  action: z.enum(["APPROVE", "REJECT"]),
  reviewNote: z.string().trim().max(1200).optional(),
});

function occursOnDate(
  ruleText: string,
  date: string,
  assignmentStartDate: string,
) {
  const options = RRule.parseString(ruleText);
  options.dtstart = parseDateOnly(assignmentStartDate, 12);

  const rule = new RRule(options);
  const { start, end } = startAndEndOfDay(date);
  return rule.between(start, end, true).length > 0;
}

function serializeInstance(
  instance: Awaited<ReturnType<typeof getInstancesForDate>>[number],
) {
  return {
    id: instance.id,
    title: instance.titleSnapshot,
    categoryKey: instance.categoryKey,
    expectedMinutes: instance.expectedMinutes,
    dueDate: formatDateOnly(instance.dueDate),
    status: instance.status,
    submittedAt: instance.submittedAt?.toISOString() ?? null,
    approvedAt: instance.approvedAt?.toISOString() ?? null,
    checkin: instance.checkin
      ? {
          id: instance.checkin.id,
          minutes: instance.checkin.minutes,
          reflection: instance.checkin.reflection,
          status: instance.checkin.status,
          reviewNote: instance.checkin.reviewNote,
        }
      : null,
  };
}

async function getInstancesForDate(profileId: string, date: string) {
  return prisma.taskInstance.findMany({
    where: {
      profileId,
      dueDate: parseDateOnly(date),
    },
    include: {
      checkin: true,
    },
    orderBy: [
      {
        categoryKey: "asc",
      },
      {
        titleSnapshot: "asc",
      },
    ],
  });
}

export async function ensureTaskInstancesForDate(
  profileId: string,
  date: string,
) {
  const dueDate = parseDateOnly(date);
  const assignments = await prisma.assignment.findMany({
    where: {
      profileId,
      startDate: {
        lte: dueDate,
      },
      OR: [
        {
          endDate: null,
        },
        {
          endDate: {
            gte: dueDate,
          },
        },
      ],
      template: {
        active: true,
      },
    },
    include: {
      template: true,
    },
  });

  await Promise.all(
    assignments.map(async (assignment) => {
      const assignmentStartDate = formatDateOnly(assignment.startDate);
      if (
        !occursOnDate(
          assignment.template.scheduleRRule,
          date,
          assignmentStartDate,
        )
      ) {
        return;
      }

      await prisma.taskInstance.upsert({
        where: {
          profileId_assignmentId_dueDate: {
            profileId,
            assignmentId: assignment.id,
            dueDate,
          },
        },
        update: {
          titleSnapshot: assignment.template.title,
          categoryKey: assignment.template.categoryKey,
          expectedMinutes:
            assignment.overrideExpectedMinutes ??
            assignment.template.defaultExpectedMinutes,
        },
        create: {
          profileId,
          assignmentId: assignment.id,
          templateId: assignment.templateId,
          dueDate,
          titleSnapshot: assignment.template.title,
          categoryKey: assignment.template.categoryKey,
          expectedMinutes:
            assignment.overrideExpectedMinutes ??
            assignment.template.defaultExpectedMinutes,
          status: TaskInstanceStatus.PENDING,
        },
      });
    }),
  );

  return getInstancesForDate(profileId, date);
}

async function resolveProfileForUser(
  user: SessionUser,
  requestedProfileId?: string | null,
) {
  const profileId = requestedProfileId ?? user.profileId;

  if (!profileId) {
    throw new Error("No profile is linked to this account.");
  }

  if (!canViewProfile(user, profileId)) {
    throw new Error("You do not have access to this profile.");
  }

  const profile = await prisma.profile.findUnique({
    where: { id: profileId },
    select: {
      id: true,
      displayName: true,
      type: true,
    },
  });

  if (!profile) {
    throw new Error("Profile not found.");
  }

  return profile;
}

async function getProfileSummary(profileId: string, date: string) {
  const [pointAggregate, badges] = await Promise.all([
    prisma.pointEvent.aggregate({
      where: { profileId },
      _sum: {
        points: true,
      },
    }),
    prisma.profileBadge.findMany({
      where: { profileId },
      include: {
        badge: true,
      },
      orderBy: {
        awardedAt: "desc",
      },
      take: 8,
    }),
  ]);

  const perfectDayStreak = await getCurrentPerfectDayStreak(profileId, date);

  return {
    totalPoints: pointAggregate._sum.points ?? 0,
    perfectDayStreak,
    badges: badges.map((entry) => ({
      code: entry.badgeCode,
      name: entry.badge.name,
      description: entry.badge.description,
      awardedAt: entry.awardedAt.toISOString(),
      awardedForDate: entry.awardedForDate
        ? formatDateOnly(entry.awardedForDate)
        : null,
    })),
  };
}

export async function listSelectableProfiles(user: SessionUser) {
  if (user.role !== UserRole.OWNER && user.role !== UserRole.ADMIN) {
    if (!user.profileId) {
      return [];
    }

    const ownProfile = await prisma.profile.findUnique({
      where: { id: user.profileId },
      select: {
        id: true,
        displayName: true,
        type: true,
      },
    });

    return ownProfile ? [ownProfile] : [];
  }

  return prisma.profile.findMany({
    select: {
      id: true,
      displayName: true,
      type: true,
    },
    orderBy: [{ type: "asc" }, { displayName: "asc" }],
  });
}

export async function getTodayPayload(
  user: SessionUser,
  options?: {
    date?: string | null;
    profileId?: string | null;
  },
) {
  const date = options?.date ?? getTodayInAppTimezone();
  const profile = await resolveProfileForUser(user, options?.profileId);
  const instances = await ensureTaskInstancesForDate(profile.id, date);
  const summary = await getProfileSummary(profile.id, date);

  return {
    date,
    dateLabel: describeDate(date),
    profile,
    summary,
    instances: instances.map(serializeInstance),
  };
}

export async function submitCheckin(
  user: SessionUser,
  input: z.input<typeof checkinInputSchema>,
) {
  const values = checkinInputSchema.parse(input);
  const taskInstance = await prisma.taskInstance.findUnique({
    where: { id: values.taskInstanceId },
    include: {
      template: true,
      checkin: true,
    },
  });

  if (!taskInstance) {
    throw new Error("Task instance not found.");
  }

  if (!canSubmitCheckin(user, taskInstance.profileId, taskInstance.id)) {
    throw new Error("You do not have permission to submit this check-in.");
  }

  const result = await prisma.$transaction(async (tx) => {
    const checkin = await tx.checkin.upsert({
      where: {
        taskInstanceId: taskInstance.id,
      },
      update: {
        profileId: taskInstance.profileId,
        minutes: values.minutes,
        reflection: values.reflection.trim(),
        status: CheckinStatus.SUBMITTED,
        createdByUserId: user.id,
        reviewedByUserId: null,
        reviewedAt: null,
        reviewNote: null,
      },
      create: {
        taskInstanceId: taskInstance.id,
        profileId: taskInstance.profileId,
        minutes: values.minutes,
        reflection: values.reflection.trim(),
        status: CheckinStatus.SUBMITTED,
        createdByUserId: user.id,
      },
    });

    const instance = await tx.taskInstance.update({
      where: {
        id: taskInstance.id,
      },
      data: {
        status: TaskInstanceStatus.SUBMITTED,
        submittedAt: new Date(),
        approvedAt: null,
        approvedByUserId: null,
      },
      include: {
        checkin: true,
      },
    });

    return {
      checkin,
      instance,
    };
  });

  return {
    status: result.instance.status,
    instance: serializeInstance(result.instance),
  };
}

function getEditorReviewableCategories(user: SessionUser) {
  return CATEGORIES.filter((categoryKey) =>
    canReviewCheckin(user, user.profileId ?? "", categoryKey),
  );
}

export async function getReviewQueue(user: SessionUser) {
  if (user.role === UserRole.CHILD) {
    throw new Error("Children cannot review check-ins.");
  }

  const allowedCategories =
    user.role === UserRole.OWNER || user.role === UserRole.ADMIN
      ? undefined
      : getEditorReviewableCategories(user);

  if (allowedCategories && allowedCategories.length === 0) {
    return [];
  }

  const checkins = await prisma.checkin.findMany({
    where: {
      status: CheckinStatus.SUBMITTED,
      taskInstance: {
        status: TaskInstanceStatus.SUBMITTED,
        ...(allowedCategories
          ? {
              categoryKey: {
                in: allowedCategories,
              },
            }
          : {}),
      },
    },
    include: {
      taskInstance: {
        include: {
          profile: true,
          template: true,
        },
      },
    },
    orderBy: [
      {
        createdAt: "asc",
      },
    ],
  });

  return checkins
    .filter((checkin) =>
      canReviewCheckin(
        user,
        checkin.profileId,
        checkin.taskInstance.categoryKey,
      ),
    )
    .map((checkin) => ({
      id: checkin.id,
      profileId: checkin.profileId,
      profileName: checkin.taskInstance.profile.displayName,
      taskTitle: checkin.taskInstance.titleSnapshot,
      categoryKey: checkin.taskInstance.categoryKey,
      dueDate: formatDateOnly(checkin.taskInstance.dueDate),
      dueDateLabel: describeDate(formatDateOnly(checkin.taskInstance.dueDate)),
      minutes: checkin.minutes,
      reflection: checkin.reflection,
      submittedAt: checkin.createdAt.toISOString(),
      basePoints: checkin.taskInstance.template.basePoints,
    }));
}

export async function reviewCheckin(
  user: SessionUser,
  checkinId: string,
  input: z.input<typeof reviewInputSchema>,
) {
  const values = reviewInputSchema.parse(input);
  const existingCheckin = await prisma.checkin.findUnique({
    where: { id: checkinId },
    include: {
      taskInstance: {
        include: {
          template: true,
        },
      },
    },
  });

  if (!existingCheckin) {
    throw new Error("Check-in not found.");
  }

  if (
    !canReviewCheckin(
      user,
      existingCheckin.profileId,
      existingCheckin.taskInstance.categoryKey,
    )
  ) {
    throw new Error("You do not have permission to review this check-in.");
  }

  const dueDate = formatDateOnly(existingCheckin.taskInstance.dueDate);

  await prisma.$transaction(async (tx) => {
    if (values.action === "APPROVE") {
      await tx.checkin.update({
        where: { id: checkinId },
        data: {
          status: CheckinStatus.APPROVED,
          reviewedByUserId: user.id,
          reviewedAt: new Date(),
          reviewNote: values.reviewNote?.trim() || null,
        },
      });

      await tx.taskInstance.update({
        where: { id: existingCheckin.taskInstanceId },
        data: {
          status: TaskInstanceStatus.APPROVED,
          approvedAt: new Date(),
          approvedByUserId: user.id,
        },
      });

      await tx.pointEvent.upsert({
        where: {
          profileId_sourceType_sourceId: {
            profileId: existingCheckin.profileId,
            sourceType: "TASK_INSTANCE",
            sourceId: existingCheckin.taskInstanceId,
          },
        },
        update: {},
        create: {
          profileId: existingCheckin.profileId,
          points: existingCheckin.taskInstance.template.basePoints,
          sourceType: "TASK_INSTANCE",
          sourceId: existingCheckin.taskInstanceId,
        },
      });

      await awardBadges(tx, existingCheckin.profileId, dueDate);
      return;
    }

    await tx.checkin.update({
      where: { id: checkinId },
      data: {
        status: CheckinStatus.REJECTED,
        reviewedByUserId: user.id,
        reviewedAt: new Date(),
        reviewNote: values.reviewNote?.trim() || null,
      },
    });

    await tx.taskInstance.update({
      where: { id: existingCheckin.taskInstanceId },
      data: {
        status: TaskInstanceStatus.REJECTED,
        approvedAt: null,
        approvedByUserId: null,
      },
    });
  });

  return {
    ok: true,
  };
}

export async function getLastSevenDaysSummary(
  profileId: string,
  anchorDate: string,
) {
  const days = Array.from({ length: 7 }, (_, index) =>
    addDays(anchorDate, -index),
  ).reverse();
  const instances = await prisma.taskInstance.findMany({
    where: {
      profileId,
      dueDate: {
        gte: parseDateOnly(days[0]),
        lte: parseDateOnly(days[days.length - 1]),
      },
    },
    select: {
      dueDate: true,
      status: true,
    },
  });

  const byDate = new Map<string, { total: number; approved: number }>();
  for (const day of days) {
    byDate.set(day, { total: 0, approved: 0 });
  }

  for (const instance of instances) {
    const key = formatDateOnly(instance.dueDate);
    const entry = byDate.get(key);
    if (!entry) {
      continue;
    }

    entry.total += 1;
    if (instance.status === TaskInstanceStatus.APPROVED) {
      entry.approved += 1;
    }
  }

  return days.map((day) => {
    const entry = byDate.get(day)!;
    return {
      date: day,
      label: describeDate(day),
      total: entry.total,
      approved: entry.approved,
      perfect: entry.total > 0 && entry.total === entry.approved,
    };
  });
}
