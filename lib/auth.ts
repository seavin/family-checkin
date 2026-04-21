import { PrismaAdapter } from "@next-auth/prisma-adapter";
import { UserRole } from "@prisma/client";
import type { NextAuthOptions } from "next-auth";
import { getServerSession } from "next-auth";
import GoogleProvider from "next-auth/providers/google";

import { prisma } from "@/lib/prisma";

const googleConfigured = Boolean(
  process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET,
);

export const authOptions: NextAuthOptions = {
  adapter: PrismaAdapter(prisma),
  session: {
    strategy: "database",
  },
  pages: {
    signIn: "/sign-in",
  },
  providers: googleConfigured
    ? [
        GoogleProvider({
          clientId: process.env.GOOGLE_CLIENT_ID!,
          clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
        }),
      ]
    : [],
  callbacks: {
    async signIn({ user }) {
      if (!user.email) {
        return false;
      }

      const existingUser = await prisma.user.findUnique({
        where: { email: user.email },
      });

      return Boolean(existingUser);
    },
    async session({ session, user }) {
      if (!session.user) {
        return session;
      }

      const databaseUser = await prisma.user.findUnique({
        where: { id: user.id },
        include: {
          profile: true,
        },
      });

      session.user.id = user.id;
      session.user.role = databaseUser?.role ?? UserRole.CHILD;
      session.user.profileId = databaseUser?.profile?.id ?? null;
      session.user.displayName =
        databaseUser?.profile?.displayName ?? session.user.name ?? null;

      return session;
    },
  },
};

export async function getSession() {
  return getServerSession(authOptions);
}

export async function requireSessionUser() {
  const session = await getSession();

  if (!session?.user?.id || !session.user.email || !session.user.role) {
    return null;
  }

  return {
    id: session.user.id,
    email: session.user.email,
    role: session.user.role,
    profileId: session.user.profileId ?? null,
    name: session.user.displayName ?? session.user.name,
  };
}

export function isGoogleConfigured() {
  return googleConfigured;
}
