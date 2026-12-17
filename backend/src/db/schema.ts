import { sql } from "drizzle-orm";
import { createRequire } from "node:module";
import {
  check,
  date,
  doublePrecision,
  index,
  inet,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
  varchar,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";

import { v7 as uuid7 } from "uuid";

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

export const eventStatusEnum = pgEnum("event_status", [
  "draft",
  "published",
  "cancelled",
  "completed",
]);

export const ticketTypesEnum = pgEnum("ticket_types", [
  "general",
  "vip",
  "vvip",
  "early_bird",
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

export const discountTypeEnum = pgEnum("discount_type", [
  "percentage",
  "fixed",
]);

export const orderStatusEnum = pgEnum("order_status", [
  "pending",
  "paid",
  "expired",
  "cancelled",
  "refund_pending",
  "refunded",
  "refund_failed",
]);

export const userTicketStatusEnum = pgEnum("user_ticket_status", [
  "held",
  "valid",
  "cancelled",
  "checked_in",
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

export const categories = pgTable(
  "categories",
  {
    id: uuid("id")
      .primaryKey()
      .$defaultFn(() => uuid7()),
    name: varchar("name").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at")
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [index("idx_categories_name").on(t.name)],
);

export type Category = typeof categories.$inferSelect;
export type NewCategory = typeof categories.$inferInsert;

export const venues = pgTable(
  "venues",
  {
    id: uuid("id")
      .primaryKey()
      .$defaultFn(() => uuid7()),
    name: varchar("name").notNull(),
    description: text("description"),
    venueUrl: varchar("venue_url"),

    // Location
    streetAddress: text("street_address").notNull(), // "123 Rizal St., Bldg B"
    provinceCode: varchar("province_code", { length: 10 }).references(
      () => provinces.code,
    ),
    cityCode: varchar("city_code", { length: 10 })
      .notNull()
      .references(() => cities.code),
    barangayCode: varchar("barangay_code", { length: 10 })
      .notNull()
      .references(() => barangays.code),
    postalCode: varchar("postal_code", { length: 10 }),
    latitude: doublePrecision("latitude"),
    longitude: doublePrecision("longitude"),
    timezone: varchar("timezone").notNull().default("Asia/Manila"), // IANA, e.g. "Asia/Manila"

    capacity: integer("capacity").notNull(),

    // Contact
    contactEmail: varchar("contact_email"),
    contactPhone: varchar("contact_phone"),
    website: varchar("website"),

    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at")
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    index("idx_venues_name").on(t.name),
    index("idx_venues_location").on(t.provinceCode, t.cityCode, t.barangayCode),
    check("check_venues_capacity", sql`${t.capacity} >= 0`),
  ],
);

export type Venue = typeof venues.$inferSelect;
export type NewVenue = typeof venues.$inferInsert;

export const events = pgTable(
  "events",
  {
    id: uuid("id")
      .primaryKey()
      .$defaultFn(() => uuid7()),
    title: varchar("title").notNull(),
    description: varchar("description"),
    bannerUrl: varchar("banner_url"),
    categoryId: uuid("category")
      .notNull()
      .references(() => categories.id, { onDelete: "cascade" }),
    status: eventStatusEnum("status").notNull().default("draft"),
    venue: uuid("venue")
      .notNull()
      .references(() => venues.id, { onDelete: "cascade" }),
    datefrom: date("date_from").notNull(),
    dateto: date("date_to").notNull(),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at")
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    index("idx_events_title").on(t.title),
    index("idx_events_category").on(t.categoryId),
    index("idx_events_venue").on(t.venue),
    index("idx_events_date_range").on(t.datefrom, t.dateto),
    check("check_events_date_range", sql`${t.datefrom} <= ${t.dateto}`),
  ],
);

export type Event = typeof events.$inferSelect;
export type NewEvent = typeof events.$inferInsert;

export const eventStaffs = pgTable(
  "events_staffs",
  {
    id: uuid("id")
      .primaryKey()
      .$defaultFn(() => uuid7()),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    staffId: uuid("staff_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    addedBy: uuid("added_by")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [
    check(
      "events_staffs_added_by_not_staff",
      sql`${t.addedBy} <> ${t.staffId}`,
    ),
    unique("events_staffs_event_staff_unique").on(t.eventId, t.staffId),
  ],
);

export type VenueStaff = typeof eventStaffs.$inferSelect;
export type NewVenueStaff = typeof eventStaffs.$inferInsert;

export const eventTickets = pgTable(
  "event_tickets",
  {
    id: uuid("id")
      .primaryKey()
      .$defaultFn(() => uuid7()),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    type: ticketTypesEnum("type").default("general").notNull(),
    priceInCents: integer("price_in_cents").notNull().default(0), // 0 = free
    currency: text("currency").notNull().default("PHP"),
    totalQuantity: integer("total_quantity").notNull(),
    quantitySold: integer("quantity_sold").notNull().default(0),
    quantityHeld: integer("quantity_held").notNull().default(0),
    maxPerOrder: integer("max_per_order").notNull().default(1),
    saleStart: timestamp("sale_start", { withTimezone: true }).notNull(),
    saleEnd: timestamp("sale_end", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at")
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    index("event_tickets_event_id_idx").on(t.eventId),
    check("price_non_negative", sql`${t.priceInCents} >= 0`),
    check(
      "quantity_valid",
      sql`${t.totalQuantity} > 0
          AND ${t.quantitySold} >= 0
          AND ${t.quantityHeld} >= 0
          AND ${t.quantitySold} + ${t.quantityHeld} <= ${t.totalQuantity}`,
    ),
    check("max_per_order_valid", sql`${t.maxPerOrder} > 0`),
    check("sale_window_valid", sql`${t.saleEnd} > ${t.saleStart}`),
  ],
);

export type EventTickets = typeof eventTickets.$inferSelect;
export type NewEventTickets = typeof eventTickets.$inferInsert;

export const promoCodes = pgTable(
  "promo_codes",
  {
    id: uuid("id")
      .primaryKey()
      .$defaultFn(() => uuid7()),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    code: text("code").notNull(),
    discountType: discountTypeEnum("discount_type").notNull(),
    discountValue: integer("discount_value").notNull(), // percent (1-100) or cents
    usageLimit: integer("usage_limit"), // null = unlimited
    usedCount: integer("used_count").notNull().default(0),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
  },
  (t) => [
    unique("promo_event_code_unique").on(t.eventId, t.code),
    check(
      "discount_valid",
      sql`${t.discountValue} > 0 AND (${t.discountType} <> 'percentage' OR ${t.discountValue} <= 100)`,
    ),
  ],
);

// User Tickets
export const userTickets = pgTable("user_tickets", {
  id: uuid("id")
    .primaryKey()
    .$defaultFn(() => uuid7()),
  orderId: uuid("order_id")
    .notNull()
    .references(() => orders.id, { onDelete: "cascade" }),
  ticketId: uuid("ticket_id")
    .notNull()
    .references(() => eventTickets.id, { onDelete: "cascade" }),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  code: text("code").notNull().unique(),
  attendeeName: text("attendee_name").notNull(),
  attendeeEmail: text("attendee_email").notNull(),
  status: userTicketStatusEnum("status").notNull().default("held"),
  checkedInAt: timestamp("checked_in_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at")
    .notNull()
    .$onUpdate(() => new Date()),
});

export type UserTicket = typeof userTickets.$inferSelect;
export type NewUserTicket = typeof userTickets.$inferInsert;

// Orders
export const orders = pgTable(
  "orders",
  {
    id: uuid("id")
      .primaryKey()
      .$defaultFn(() => uuid7()),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    status: orderStatusEnum("status").notNull().default("pending"),
    totalInCents: integer("total_in_cents").notNull().default(0),
    currency: text("currency").notNull().default("PHP"),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    mayaCheckoutId: text("maya_checkout_id").unique(),
    mayaPaymentId: text("maya_payment_id"),
    refundId: text("refund_id"),
    refundAttemps: integer("refund_attemps").notNull().default(0),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
    refundedAt: timestamp("refunded_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("order_status_expires_dix").on(t.status, t.expiresAt),
    index("order_status_idx").on(t.userId),
  ],
);

// Order: price snapshot
export const orderItems = pgTable("order_items", {
  id: uuid("id")
    .primaryKey()
    .$defaultFn(() => uuid7()),
  orderId: uuid("order_id")
    .notNull()
    .references(() => orders.id, { onDelete: "cascade" }),
  ticketId: uuid("ticket_id")
    .notNull()
    .references(() => eventTickets.id, { onDelete: "cascade" }),
  quantity: integer("quantity").notNull(),
  unitPriceInCents: integer("unit_price_in_cents").notNull(),
});

// Email
export const emailOutbox = pgTable(
  "email_outbox",
  {
    id: uuid("id")
      .primaryKey()
      .$defaultFn(() => uuid7()),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(), // "order_confirmation"
    status: text("status").notNull().default("pending"), // pending | sent | failed
    attempts: integer("attempts").notNull().default(0),
    nextAttemptAt: timestamp("next_attempt_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    lastError: text("last_error"),
    sentAt: timestamp("sent_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("email_outbox_due_idx").on(t.status, t.nextAttemptAt)],
);

// Location
export const provinces = pgTable("provinces", {
  code: varchar("code", { length: 10 }).primaryKey(), // PSGC code
  name: varchar("name").notNull(),
  regionCode: varchar("region_code", { length: 10 }).notNull(),
});

export const cities = pgTable(
  "cities",
  {
    code: varchar("code", { length: 10 }).primaryKey(),
    name: varchar("name").notNull(),
    provinceCode: varchar("province_code", { length: 10 }).references(
      () => provinces.code,
    ), // nullable for NCR
    regionCode: varchar("region_code", { length: 10 }).notNull(),
  },
  (t) => [index("idx_cities_province_code").on(t.provinceCode)],
);

export const barangays = pgTable(
  "barangays",
  {
    code: varchar("code", { length: 10 }).primaryKey(),
    name: varchar("name").notNull(),
    cityCode: varchar("city_code", { length: 10 })
      .notNull()
      .references(() => cities.code),
  },
  (t) => [index("idx_barangays_city_code").on(t.cityCode)],
);
