import { db } from "../config/db";
import {
  categories,
  events,
  eventStaffs,
  eventTickets,
  userProfiles,
  users,
  venues,
} from "../db/schema";
import {
  and,
  asc,
  between,
  count,
  desc,
  eq,
  gte,
  ilike,
  inArray,
  lte,
  or,
  SQL,
} from "drizzle-orm";
import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from "../utils/AppError";
import {
  toPublicEventSchema,
  type CreateEventInput,
  type ListEventsQuery,
  type ListPublicEventsQuery,
  type PublicEvent,
  type UpdateEventInput,
} from "../schema/events.schema";
import type { AddStaffResult, PaginatedEvents } from "../types/events.types";
import { sanitizeFullName } from "../utils/Sanitizer";

const SORT_COLUMNS = {
  createdAt: events.createdAt,
  title: events.title,
  dateFrom: events.datefrom,
  dateTo: events.dateto,
} as const;

// stop users' "%" and "_" from acting as wildcards in LIKE
export const escapeLike = (s: string) => s.replace(/[\\%_]/g, "\\$&");

export class EventService {
  static listPublic(q: ListPublicEventsQuery): Promise<PaginatedEvents> {
    return this.list(q, eq(events.status, "published"));
  }

  static listForOrganizer(
    q: ListEventsQuery,
    userId: string,
  ): Promise<PaginatedEvents> {
    return this.list(q, eq(events.createdBy, userId));
  }

  static listForAdmin(q: ListEventsQuery): Promise<PaginatedEvents> {
    return this.list(q);
  }

  private static async list(
    q: ListEventsQuery,
    visibilityFilter?: SQL,
  ): Promise<PaginatedEvents> {
    const filters: SQL[] = [
      visibilityFilter,
      q.status ? eq(events.status, q.status) : undefined,
    ].filter((filter): filter is SQL => filter !== undefined);

    // Search for event name, venue, or category
    if (q.search) {
      const term = `%${escapeLike(q.search)}%`;
      filters.push(
        or(
          ilike(events.title, term),
          ilike(categories.name, term),
          ilike(venues.name, term),
        )!,
      );
    }

    if (q.category) filters.push(eq(events.categoryId, q.category));
    if (q.venue) filters.push(eq(events.venue, q.venue));
    if (q.dateFrom) filters.push(gte(events.datefrom, q.dateFrom));
    if (q.dateTo) filters.push(lte(events.dateto, q.dateTo));

    const where = and(...filters); // undefined when there are no filters
    const sortColumn = SORT_COLUMNS[q.sortBy];

    // Tiebreaker on id keeps pagination stable
    const orderBy = [
      q.order === "asc" ? asc(sortColumn) : desc(sortColumn),
      asc(events.id),
    ];
    const offset = (q.page - 1) * q.limit;

    const [items, countResult] = await Promise.all([
      db
        .select({
          id: events.id,
          title: events.title,
          description: events.description,
          bannerUrl: events.bannerUrl,
          status: events.status,
          dateFrom: events.datefrom,
          dateTo: events.dateto,
          category: { name: categories.name },
          venue: { name: venues.name },
          remainingTickets: eventTickets.totalQuantity,
          createdBy: {
            firstName: userProfiles.firstName,
            lastName: userProfiles.lastName,
          },
        })
        .from(events)
        .innerJoin(venues, eq(events.venue, venues.id))
        .innerJoin(categories, eq(events.categoryId, categories.id))
        .innerJoin(userProfiles, eq(events.createdBy, userProfiles.userId))
        .innerJoin(eventTickets, eq(events.id, eventTickets.eventId ))
        .where(where)
        .orderBy(...orderBy)
        .limit(q.limit)
        .offset(offset),
      db
        .select({ total: count() })
        .from(events)
        .innerJoin(venues, eq(events.venue, venues.id))
        .innerJoin(categories, eq(events.categoryId, categories.id))
        .innerJoin(userProfiles, eq(events.createdBy, userProfiles.userId))
        .where(where),
    ]);

    const countRow = countResult[0];
    if (!countRow) throw new Error("Event count query returned no result");
    const { total } = countRow;

    const totalPages = Math.max(1, Math.ceil(total / q.limit));
    return {
      items: items.map((item) => ({
        ...item,
        description: item.description ?? "",
      })),
      meta: {
        page: q.page,
        limit: q.limit,
        total,
        totalPages,
        hasNext: q.page < totalPages,
        hasPrev: q.page > 1,
      },
    };
  }

  static async getEventById(id: string): Promise<PublicEvent> {
    const [event] = await db
      .select()
      .from(events)
      .innerJoin(venues, eq(events.venue, venues.id))
      .innerJoin(categories, eq(events.categoryId, categories.id))
      .innerJoin(userProfiles, eq(events.createdBy, userProfiles.userId))
      .where(and(eq(events.id, id), eq(events.status, "published")))
      .limit(1);

    if (!event) throw new NotFoundError("Event not found", "EVENT_NOT_FOUND");

    return toPublicEventSchema.parse({
      ...event.events,
      category: event.categories,
      venue: event.venues,
      createdBy: event.user_profiles,
    });
  }

  static async addStaff(
    eventId: string,
    addedBy: string,
    staffEmails: string[],
  ): Promise<AddStaffResult> {
    // normalize + dedupe emails
    const emails = [
      ...new Set(
        staffEmails.map((e) => e.trim().toLowerCase()).filter(Boolean),
      ),
    ];

    const [[event], [adder]] = await Promise.all([
      db
        .select({ id: events.id, title: events.title })
        .from(events)
        .where(eq(events.id, eventId))
        .limit(1),
      db
        .select({
          firstName: userProfiles.firstName,
          lastName: userProfiles.lastName,
        })
        .from(userProfiles)
        .where(eq(userProfiles.userId, addedBy))
        .limit(1),
    ]);

    if (!event) throw new NotFoundError("Event does not exist");
    if (!adder) throw new NotFoundError("User does not exist");

    const staffUsers = emails.length
      ? await db
          .select({
            userId: users.id,
            email: users.email,
            firstName: userProfiles.firstName,
            lastName: userProfiles.lastName,
          })
          .from(users)
          .leftJoin(userProfiles, eq(userProfiles.userId, users.id))
          .where(inArray(users.email, emails))
      : [];

    // any email with no matching user?
    const foundEmails = new Set(staffUsers.map((u) => u.email.toLowerCase()));
    const missing = emails.filter((e) => !foundEmails.has(e));
    if (missing.length) {
      throw new NotFoundError(`No user found for: ${missing.join(", ")}`);
    }

    // self-add check now compares IDs, not emails
    if (staffUsers.some((u) => u.userId === addedBy)) {
      throw new ConflictError("You cannot add yourself as a staff");
    }

    const inserted = staffUsers.length
      ? await db
          .insert(eventStaffs)
          .values(
            staffUsers.map((u) => ({ eventId, staffId: u.userId, addedBy })),
          )
          .onConflictDoNothing()
          .returning({ staffId: eventStaffs.staffId }) // fixed: same table as insert
      : [];

    const insertedIds = new Set(inserted.map((row) => row.staffId));

    return {
      eventId: event.id,
      title: event.title,
      addedBy: sanitizeFullName(adder),
      staff: staffUsers
        .filter((u) => insertedIds.has(u.userId))
        .map((u) => ({
          staffId: u.userId,
          email: u.email,
          name: sanitizeFullName(u),
        })),
    };
  }

  static async createEvent(data: CreateEventInput, userId: string) {
    const { dateFrom, dateTo, ...eventData } = data;
    try {
      // Check if the event already exists with the same title and date range
      const [existingEvent] = await db
        .select()
        .from(events)
        .where(
          and(
            eq(events.title, eventData.title),
            between(events.datefrom, dateFrom, dateTo),
            between(events.dateto, dateFrom, dateTo),
          ),
        )
        .limit(1);

      if (existingEvent)
        throw new ValidationError(
          "Event already exists with the same title and date range",
          "EVENT_ALREADY_EXISTS",
        );

      const [event] = await db
        .insert(events)
        .values({
          ...eventData,
          datefrom: dateFrom,
          dateto: dateTo,
          createdBy: userId,
        })
        .returning();

      if (!event)
        throw new ValidationError(
          "Failed to create event",
          "CREATE_EVENT_FAILED",
        );

      return event;
    } catch (err) {
      console.table(err);
    }
  }

  static async updateEvent(id: string, data: UpdateEventInput, userId: string) {
    const { dateFrom, dateTo, ...eventData } = data;
    const [existingEvent] = await db
      .select({
        dateFrom: events.datefrom,
        dateTo: events.dateto,
      })
      .from(events)
      .where(and(eq(events.id, id), eq(events.createdBy, userId)));
    if (!existingEvent)
      throw new NotFoundError("Event does not exist", "MISSING_EVENT");

    const nextDateFrom = dateFrom ?? existingEvent.dateFrom;
    const nextDateTo = dateTo ?? existingEvent.dateTo;
    if (nextDateFrom > nextDateTo)
      throw new ValidationError(
        "Starting date must not be after ending date",
        "INVALID_EVENT_DATE_RANGE",
      );

    const [updated] = await db
      .update(events)
      .set({
        ...eventData,
        ...(dateFrom !== undefined ? { datefrom: dateFrom } : {}),
        ...(dateTo !== undefined ? { dateto: dateTo } : {}),
      })
      .where(and(eq(events.id, id), eq(events.createdBy, userId)))
      .returning();
    if (!updated)
      throw new ValidationError(
        "Failed to update event",
        "FAILED_UPDATE_EVENT",
      );
    return updated;
  }

  static async deleteEvent(id: string) {
    const [exists] = await db
      .select()
      .from(events)
      .where(eq(events.id, id))
      .limit(1);
    if (!exists)
      throw new NotFoundError("Event does not exist", "MISSING_EVENT");
    const [event] = await db
      .delete(events)
      .where(eq(events.id, id))
      .returning();
    return event!;
  }
}
