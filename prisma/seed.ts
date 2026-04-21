import { PrismaClient, ProfileType, UserRole } from "@prisma/client";

const prisma = new PrismaClient();

function envEmail(key: string, fallback: string) {
  return process.env[key] ?? fallback;
}

function dateOnly(value: string) {
  return new Date(`${value}T12:00:00.000Z`);
}

async function main() {
  const family = [
    {
      displayName: "Leona",
      profileType: ProfileType.ADULT,
      role: UserRole.OWNER,
      email: envEmail("LEONA_EMAIL", "leona@example.com"),
    },
    {
      displayName: "Leon",
      profileType: ProfileType.ADULT,
      role: UserRole.ADMIN,
      email: envEmail("LEON_EMAIL", "leon@example.com"),
    },
    {
      displayName: "Iris",
      profileType: ProfileType.CHILD,
      role: UserRole.CHILD,
      email: envEmail("IRIS_EMAIL", "iris@example.com"),
    },
    {
      displayName: "Ilan",
      profileType: ProfileType.CHILD,
      role: UserRole.CHILD,
      email: envEmail("ILAN_EMAIL", "ilan@example.com"),
    },
  ];

  const usersByName = new Map<string, { id: string; email: string }>();
  const profilesByName = new Map<string, string>();

  for (const member of family) {
    const user = await prisma.user.upsert({
      where: { email: member.email },
      update: {
        name: member.displayName,
        role: member.role,
      },
      create: {
        email: member.email,
        name: member.displayName,
        role: member.role,
      },
    });

    const profile = await prisma.profile.upsert({
      where: { userId: user.id },
      update: {
        displayName: member.displayName,
        type: member.profileType,
      },
      create: {
        displayName: member.displayName,
        type: member.profileType,
        userId: user.id,
      },
    });

    usersByName.set(member.displayName, { id: user.id, email: member.email });
    profilesByName.set(member.displayName, profile.id);
  }

  const badges = [
    {
      code: "PERFECT_DAY",
      name: "Perfect Day",
      description: "All required tasks were approved for a day.",
      icon: "sparkles",
    },
    {
      code: "STREAK_7",
      name: "Seven Day Streak",
      description: "Seven consecutive perfect days.",
      icon: "flame",
    },
    {
      code: "PIANO_10",
      name: "Piano Ten",
      description: "Ten approved piano task completions.",
      icon: "music",
    },
  ];

  for (const badge of badges) {
    await prisma.badge.upsert({
      where: { code: badge.code },
      update: badge,
      create: badge,
    });
  }

  const templates = [
    {
      key: "iris-piano-daily",
      title: "Piano Practice",
      categoryKey: "piano",
      scheduleRRule: "FREQ=DAILY",
      defaultExpectedMinutes: 30,
      basePoints: 15,
      assignee: "Iris",
    },
    {
      key: "iris-reading-daily",
      title: "Reading Time",
      categoryKey: "reading",
      scheduleRRule: "FREQ=DAILY",
      defaultExpectedMinutes: 20,
      basePoints: 10,
      assignee: "Iris",
    },
    {
      key: "ilan-piano-daily",
      title: "Piano Practice",
      categoryKey: "piano",
      scheduleRRule: "FREQ=DAILY",
      defaultExpectedMinutes: 30,
      basePoints: 15,
      assignee: "Ilan",
    },
    {
      key: "ilan-reading-daily",
      title: "Reading Time",
      categoryKey: "reading",
      scheduleRRule: "FREQ=DAILY",
      defaultExpectedMinutes: 20,
      basePoints: 10,
      assignee: "Ilan",
    },
  ];

  for (const templateSeed of templates) {
    const template = await prisma.taskTemplate.upsert({
      where: { id: templateSeed.key },
      update: {
        title: templateSeed.title,
        categoryKey: templateSeed.categoryKey,
        scheduleRRule: templateSeed.scheduleRRule,
        defaultExpectedMinutes: templateSeed.defaultExpectedMinutes,
        basePoints: templateSeed.basePoints,
        active: true,
      },
      create: {
        id: templateSeed.key,
        title: templateSeed.title,
        categoryKey: templateSeed.categoryKey,
        scheduleRRule: templateSeed.scheduleRRule,
        defaultExpectedMinutes: templateSeed.defaultExpectedMinutes,
        basePoints: templateSeed.basePoints,
        active: true,
      },
    });

    await prisma.assignment.upsert({
      where: {
        id: `${templateSeed.key}-assignment`,
      },
      update: {
        profileId: profilesByName.get(templateSeed.assignee)!,
        templateId: template.id,
        startDate: dateOnly("2026-01-01"),
        overrideExpectedMinutes: null,
      },
      create: {
        id: `${templateSeed.key}-assignment`,
        profileId: profilesByName.get(templateSeed.assignee)!,
        templateId: template.id,
        startDate: dateOnly("2026-01-01"),
      },
    });
  }
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
