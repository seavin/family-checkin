export const CATEGORIES = ["piano", "reading", "exercise", "chore"] as const;

export const BADGE_DEFINITIONS = {
  PERFECT_DAY: {
    code: "PERFECT_DAY",
    name: "Perfect Day",
    description: "All required tasks were approved for the day.",
    icon: "sparkles",
    points: 25,
  },
  STREAK_7: {
    code: "STREAK_7",
    name: "Seven Day Streak",
    description: "Seven consecutive perfect days.",
    icon: "flame",
    points: 100,
  },
  PIANO_10: {
    code: "PIANO_10",
    name: "Piano Ten",
    description: "Ten approved piano check-ins.",
    icon: "music",
    points: 50,
  },
} as const;

export const CATEGORY_REVIEWER_ENV_KEYS: Record<string, string> = {
  piano: "PIANO_REVIEWER_EMAILS",
  reading: "READING_REVIEWER_EMAILS",
  exercise: "EXERCISE_REVIEWER_EMAILS",
  chore: "CHORE_REVIEWER_EMAILS",
};

export const APP_TIMEZONE = process.env.APP_TIMEZONE ?? "America/Los_Angeles";
