import crypto from "node:crypto";
import {
  refreshTokens,
  sessions,
  userProfiles,
  users,
  type User,
} from "../db/schema";
import type { RegisterInput } from "../schema/auth.schema";
import AppError, { ConflictError, UnauthorizedError } from "../utils/AppError";
import {
  fakeVerify,
  hashPassword,
  randomToken,
  sha256,
  signAccessToken,
  verifyPassword,
} from "../utils/Crypto";
import { db } from "../config/db";
import { and, eq, isNull } from "drizzle-orm";
import { env } from "../config/env";

const MAX_FAILED_LOGINS = 5;
const LOCK_MS = 15 * 60 * 1000;

export type SessionMeta = {
  userAgent: string | null;
  ipAddress: string | null;
};

const addSeconds = (d: Date, s: number) => new Date(d.getTime() + s * 1000);
const isUniqueViolation = (e: any) => (e?.code ?? e?.cause?.code) === "23505";
const verifyLegacyPassword = async (stored: string, candidate: string) => {
  await fakeVerify(candidate);
  const storedBytes = Buffer.from(stored);
  const candidateBytes = Buffer.from(candidate);
  return (
    storedBytes.length === candidateBytes.length &&
    crypto.timingSafeEqual(storedBytes, candidateBytes)
  );
};
class TokenReuse extends Error {}

const invalidCreds = () =>
  new UnauthorizedError("Invalid email or password", "INVALID_CREDENTIALS");
const invalidRefresh = () =>
  new UnauthorizedError("Invalid refresh token", "INVALID_REFRESH_TOKEN");

export const toPublicUser = (u: User) => ({
  id: u.id,
  username: u.username,
  email: u.email,
  role: u.role,
});

export class AuthService {
  // Register the user
  static async register(data: RegisterInput) {
    const password = await hashPassword(data.password);
    try {
      return await db.transaction(async (tx) => {
        const [user] = await tx
          .insert(users)
          .values({
            username: data.username,
            email: data.email,
            password,
          })
          .returning();
        await tx.insert(userProfiles).values({
          userId: user!.id,
          firstName: data.firstName,
          lastName: data.lastName,
        });
        return user;
      });
    } catch (err) {
      if (isUniqueViolation(err)) {
        throw new ConflictError(
          "Email or username already in use",
          "USER_EXISTS",
        );
      }
      throw err;
    }
  }
  //   login user
  static async login(identifier: string, password: string) {
    const isEmail = identifier.includes("@");

    const [user] = await db
      .select()
      .from(users)
      .where(
        isEmail ? eq(users.email, identifier) : eq(users.username, identifier),
      )
      .limit(1);

    if (!user) {
      await fakeVerify(password);
      throw invalidCreds();
    }

    // Check if the user is locked
    if (user.lockedUntil && user.lockedUntil > new Date()) {
      throw new AppError(
        "Too many attempts. Try again later",
        429,
        "ACCOUNT_LOCKED",
      );
    }

    const isLegacyPassword = !user.password.startsWith("$argon2");
    const ok = isLegacyPassword
      ? await verifyLegacyPassword(user.password, password)
      : await verifyPassword(user.password, password).catch(() => false);

    // Add failed attempts and locked account if it exceeded the limit
    if (!ok) {
      const failed = user.failedLogins + 1;
      const lock = failed >= MAX_FAILED_LOGINS;
      await db
        .update(users)
        .set({
          failedLogins: lock ? 0 : failed,
          lockedUntil: lock ? new Date(Date.now() + LOCK_MS) : null,
        })
        .where(eq(users.id, user.id));
      throw invalidCreds();
    }

    // On successful login, reset the failed login attempts and lockedUntil fields
    if (isLegacyPassword) {
      await db
        .update(users)
        .set({
          password: await hashPassword(password),
          failedLogins: 0,
          lockedUntil: null,
        })
        .where(eq(users.id, user.id));
    } else if (user.failedLogins > 0 || user.lockedUntil) {
      await db
        .update(users)
        .set({ failedLogins: 0, lockedUntil: null })
        .where(eq(users.id, user.id));
    }

    return user;
  }

  //   Creates a session row and first refrest token, return both tokens
  static async issueSession(
    user: Pick<User, "id" | "role" | "tokenVersion">,
    meta: SessionMeta,
  ) {
    const now = new Date();
    const sessionExpires = addSeconds(now, env.SESSION_MAX_TTL_SEC);
    const refreshExpires = new Date(
      Math.min(
        addSeconds(now, env.REFRESH_TTL_SEC).getTime(),
        sessionExpires.getTime(),
      ),
    );
    const refreshToken = randomToken();

    await db.transaction(async (tx) => {
      const [session] = await tx
        .insert(sessions)
        .values({
          userId: user.id,
          userAgent: meta.userAgent,
          ipAddress: meta.ipAddress,
          expiresAt: sessionExpires,
        })
        .returning({ id: sessions.id });

      await tx.insert(refreshTokens).values({
        sessionId: session!.id,
        userId: user.id,
        tokenHash: sha256(refreshToken),
        expiresAt: refreshExpires,
      });
    });

    return { accessToken: signAccessToken(user), refreshToken, refreshExpires };
  }

  /** Rotate: old token becomes "used", a new one is issued. Reuse kills the session. */
  static async refresh(rawToken: string | undefined) {
    if (!rawToken)
      throw new UnauthorizedError(
        "Missing refresh token",
        "MISSING_REFRESH_TOKEN",
      );

    const [row] = await db
      .select({ token: refreshTokens, session: sessions })
      .from(refreshTokens)
      .innerJoin(sessions, eq(refreshTokens.sessionId, sessions.id))
      .where(eq(refreshTokens.tokenHash, sha256(rawToken)))
      .limit(1);

    if (!row) throw invalidRefresh();
    const { token, session } = row;
    const now = new Date();

    if (token.usedAt) {
      // An already-rotated token came back: likely stolen. Kill the session.
      await this.revokeSession(session.id, "reuse_detected");
      throw invalidRefresh();
    }
    if (
      token.revokedAt ||
      session.revokedAt ||
      token.expiresAt <= now ||
      session.expiresAt <= now
    )
      throw invalidRefresh();

    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.id, token.userId))
      .limit(1);
    if (!user) throw invalidRefresh();

    const newRaw = randomToken();
    const newExpires = new Date(
      Math.min(
        addSeconds(now, env.REFRESH_TTL_SEC).getTime(),
        session.expiresAt.getTime(),
      ),
    );

    try {
      await db.transaction(async (tx) => {
        const [next] = await tx
          .insert(refreshTokens)
          .values({
            sessionId: session.id,
            userId: user.id,
            tokenHash: sha256(newRaw),
            expiresAt: newExpires,
          })
          .returning({ id: refreshTokens.id });

        // Atomic claim: only one concurrent request can flip usedAt from NULL
        const claimed = await tx
          .update(refreshTokens)
          .set({ usedAt: now, replacedBy: next!.id })
          .where(
            and(eq(refreshTokens.id, token.id), isNull(refreshTokens.usedAt)),
          )
          .returning({ id: refreshTokens.id });
        if (claimed.length === 0) throw new TokenReuse();

        await tx
          .update(sessions)
          .set({ lastUsedAt: now })
          .where(eq(sessions.id, session.id));
      });
    } catch (err) {
      if (err instanceof TokenReuse) {
        await this.revokeSession(session.id, "reuse_detected");
        throw invalidRefresh();
      }
      throw err;
    }

    return {
      user,
      accessToken: signAccessToken(user),
      refreshToken: newRaw,
      refreshExpires: newExpires,
    };
  }

  static async logout(rawToken: string | undefined) {
    if (!rawToken) return;
    const [token] = await db
      .select({ sessionId: refreshTokens.sessionId })
      .from(refreshTokens)
      .where(eq(refreshTokens.tokenHash, sha256(rawToken)))
      .limit(1);
    if (token) await this.revokeSession(token.sessionId, "logout");
  }

  static async revokeSession(sessionId: string, reason: string) {
    const now = new Date();
    await db.transaction(async (tx) => {
      await tx
        .update(sessions)
        .set({ revokedAt: now, revokedReason: reason })
        .where(and(eq(sessions.id, sessionId), isNull(sessions.revokedAt)));
      await tx
        .update(refreshTokens)
        .set({ revokedAt: now })
        .where(
          and(
            eq(refreshTokens.sessionId, sessionId),
            isNull(refreshTokens.revokedAt),
          ),
        );
    });
  }

  /** Used by requireAuth. */
  static async findAuthUser(id: string) {
    const [user] = await db
      .select({
        id: users.id,
        email: users.email,
        role: users.role,
        tokenVersion: users.tokenVersion,
      })
      .from(users)
      .where(eq(users.id, id))
      .limit(1);
    return user ?? null;
  }
}
