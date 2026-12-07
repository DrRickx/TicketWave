import { db } from "../config/db";
import { categories, events, userProfiles, users, venues } from "../db/schema";
import {
  and,
  asc,
  between,
  count,
  desc,
  eq,
  gte,
  ilike,
  lte,
  or,
  SQL,
} from "drizzle-orm";
import { NotFoundError, ValidationError } from "../utils/AppError";
import {
  toPublicEventSchema,
  type CreateEventInput,
  type ListEventsQuery,
  type ListPublicEventsQuery,
  type PublicEvent,
  type UpdateEventInput,
} from "../schema/events.schema";
import type { PaginatedEvents } from "../types/events.types";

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
          createdBy: {
            firstName: userProfiles.firstName,
            lastName: userProfiles.lastName,
          },
        })
        .from(events)
        .innerJoin(venues, eq(events.venue, venues.id))
        .innerJoin(categories, eq(events.categoryId, categories.id))
        .innerJoin(userProfiles, eq(events.createdBy, userProfiles.userId))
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
