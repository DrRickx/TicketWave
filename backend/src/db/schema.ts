import { sql } from "drizzle-orm";
import {
  date,
  index,
  inet,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";
import { uuidv7 as uuid7 } from "uuidv7";

export const userRoleEnum = pgEnum("user_roles", [
  "organizer",
  "attendee",
  "staff",
  "admin",
]);

export const userStatusEnum = pgEnum("user_status", [
  "active",
  "pending",
  "disabled",
  "deleted",
]);

export const authMethodEnum = pgEnum("auth_method", [
  "password",
  "google",
  "facebook",
  "apple",
  "magic_link",
]);

export const registrationStatusEnum = pgEnum("registration_status", [
  "pending",
  "verified",
  "expired",
  "cancelled",
]);

export const signInFailureEnum = pgEnum("sign_in_failure_reason", [
  "bad_password",
  "unknown_user",
  "locked",
  "unverified",
  "suspended",
  "mfa_failed",
]);

export const oneTimePurposeEnum = pgEnum("one_time_purpose", [
  "password_reset",
  "magic_link",
  "email_change",
]);

// User Identity (User)
export const users = pgTable("users", {
  id: uuid("id")
    .primaryKey()
    .$defaultFn(() => uuid7()),
  username: varchar("username", { length: 255 }).notNull().unique(),
  email: varchar("email").notNull().unique(),
  password: varchar("password", { length: 255 }).notNull(),
  role: userRoleEnum().default("attendee").notNull(),
  tokenVersion: integer("token_version").notNull().default(0), // bump = kill all access tokens
  failedLogins: integer("failed_logins").notNull().default(0),
  lockedUntil: timestamp("locked_until"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at")
    .defaultNow()
    .$onUpdate(() => new Date()),
});

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type Role = User["role"];

// User Identity (User Details)
export const userProfiles = pgTable("user_profiles", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  firstName: varchar("first_name", { length: 255 }).notNull(),
  middleName: varchar("middle_name", { length: 255 }),
  lastName: varchar("last_name", { length: 255 }).notNull(),
  gender: integer("gender").notNull().default(4), // 1 = Male, 2 = Female, 3 = Other, 4 = Prefer not to say
  birthDate: date("birth_date"),
  phoneNumber: varchar("phone_number", { length: 255 }),
  imageUrl: varchar("image_url"),
  addressLine1: text("address_line_1"),
  addressLine2: text("address_line_2"),
  //   city: text("city"),
  //   stateProvince: text("state_province"),
  //   postalCode: text("postal_code"),
  //   countryCode: char("country_code", { length: 2 }), // ISO 3166-1 alpha-2, e.g. "PH"
});

export type UserProfile = typeof userProfiles.$inferSelect;
export type NewUserProfile = typeof userProfiles.$inferInsert;

// User Identity (Auth Details)
export const sessions = pgTable(
  "sessions",
  {
    id: uuid("id")
      .primaryKey()
      .$defaultFn(() => uuid7()),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    deviceName: text("device_name"),
    userAgent: text("user_agent"),
    ipAddress: inet("ip_address"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    lastUsedAt: timestamp("last_used_at").notNull().defaultNow(),
    expiresAt: timestamp("expires_at").notNull(), // absolute cap, e.g. +90 days
    revokedAt: timestamp("revoked_at"),
    revokedReason: text("revoked_reason"), // logout | reuse_detected | password_change
  },
  (t) => [
    index("idx_sessions_user_active")
      .on(t.userId)
      .where(sql`${t.revokedAt} IS NULL`),
  ],
);

export type Session = typeof sessions.$inferSelect;

export const refreshTokens = pgTable(
  "refresh_tokens",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    sessionId: uuid("session_id")
      .notNull()
      .references(() => sessions.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull().unique(), // sha256(raw cookie value)
    issuedAt: timestamp("issued_at").notNull().defaultNow(),
    expiresAt: timestamp("expires_at").notNull(),
    usedAt: timestamp("used_at"), // set on rotation; reuse => revoke whole session
    replacedBy: uuid("replaced_by").references(
      (): AnyPgColumn => refreshTokens.id,
    ),
    revokedAt: timestamp("revoked_at"),
  },
  (t) => [
    index("idx_refresh_session").on(t.sessionId),
    index("idx_refresh_expires").on(t.expiresAt),
  ],
);

export type RefreshToken = typeof refreshTokens.$inferSelect;

export const oneTimeTokens = pgTable(
  "one_time_tokens",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    purpose: oneTimePurposeEnum("purpose").notNull(),
    tokenHash: text("token_hash").notNull().unique(),
    expiresAt: timestamp("expires_at").notNull(),
    consumedAt: timestamp("consumed_at"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [index("idx_ott_user_purpose").on(t.userId, t.purpose)],
);
