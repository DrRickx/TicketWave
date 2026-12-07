import {
  and,
  asc,
  count,
  desc,
  eq,
  gte,
  ilike,
  lte,
  or,
  SQL,
} from "drizzle-orm";
import { db } from "../config/db";
import { barangays, cities, provinces, venues } from "../db/schema";
import {
  toPublicVenueSchema,
  type CreateVenueInput,
  type ListVenueQuery,
  type PublicVenue,
  type UpdateVenueInput,
} from "../schema/venue.schema";
import type { PaginatedVenues } from "../types/venue.types";
import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from "../utils/AppError";
import { escapeLike } from "./event.service";
import type { CreateEventInput } from "../schema/events.schema";

const SORT_COLUMNS = {
  createdAt: venues.createdAt,
  updatedAt: venues.updatedAt,
  name: venues.name,
} as const;

export class VenueService {
  static async list(q: ListVenueQuery): Promise<PaginatedVenues> {
    const filters: SQL[] = [];

    if (q.search) {
      const term = `%${escapeLike(q.search)}%`;
      filters.push(
        or(ilike(venues.name, term), ilike(venues.description, term))!,
      );
    }

    if (q.location) {
      const term = `%${escapeLike(q.location)}%`;
      filters.push(
        or(
          ilike(venues.streetAddress, term),
          ilike(provinces.name, term),
          ilike(cities.name, term),
          ilike(barangays.name, term),
        )!,
      );
    }

    if (q.minCapacity !== undefined) {
      filters.push(gte(venues.capacity, q.minCapacity));
    }
    if (q.maxCapacity !== undefined) {
      filters.push(lte(venues.capacity, q.maxCapacity));
    }

    const where = and(...filters);
    const sortColumn = SORT_COLUMNS[q.sortBy];
    const orderBy = [
      q.order === "asc" ? asc(sortColumn) : desc(sortColumn),
      asc(venues.id),
    ];
    const offset = (q.page - 1) * q.limit;

    const [rows, countResult] = await Promise.all([
      db
        .select({
          id: venues.id,
          name: venues.name,
          description: venues.description,
          venueUrl: venues.venueUrl,
          streetAddress: venues.streetAddress,
          province: provinces.name,
          city: cities.name,
          barangay: barangays.name,
          latitude: venues.latitude,
          longitude: venues.longitude,
          capacity: venues.capacity,
          contactEmail: venues.contactEmail,
          contactPhone: venues.contactPhone,
          contactWebsite: venues.website,
        })
        .from(venues)
        .leftJoin(provinces, eq(provinces.code, venues.provinceCode))
        .innerJoin(cities, eq(cities.code, venues.cityCode))
        .innerJoin(barangays, eq(barangays.code, venues.barangayCode))
        .where(where)
        .orderBy(...orderBy)
        .limit(q.limit)
        .offset(offset),
      db
        .select({ total: count() })
        .from(venues)
        .leftJoin(provinces, eq(provinces.code, venues.provinceCode))
        .innerJoin(cities, eq(cities.code, venues.cityCode))
        .innerJoin(barangays, eq(barangays.code, venues.barangayCode))
        .where(where),
    ]);

    const countRow = countResult[0];
    if (!countRow) throw new Error("Venue count query returned no result");
    const { total } = countRow;
    const totalPages = Math.max(1, Math.ceil(total / q.limit));

    return {
      items: rows.map((row) => toPublicVenueSchema.parse(row)),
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

  static async getById(id: string): Promise<PublicVenue> {
    const [venue] = await db
      .select()
      .from(venues)
      .leftJoin(provinces, eq(provinces.code, venues.provinceCode))
      .innerJoin(cities, eq(cities.code, venues.cityCode))
      .innerJoin(barangays, eq(barangays.code, venues.barangayCode))
      .where(eq(venues.id, id))
      .limit(1);
    if (!venue) {
      throw new NotFoundError("Venue does not exist", "VENUE_NOT_FOUND");
    }
    return toPublicVenueSchema.parse({
      ...venue.venues,
      province: venue.provinces?.name ?? null,
      city: venue.cities.name,
      barangay: venue.barangays.name,
      contactWebsite: venue.venues.website,
    });
  }

  static async createVenue(data: CreateVenueInput) {
    const [exist] = await db
      .select()
      .from(venues)
      .where(
        and(
          eq(venues.name, data.name),
          eq(venues.barangayCode, data.barangayCode),
        ),
      );
    if (exist)
      throw new ConflictError("Venue already exist", "VENUE_ALREADY_EXISTS");
    const [venue] = await db.insert(venues).values(data).returning();
    return venue;
  }

  static async checkDuplicate(name: string, barangayCode: string) {
    const [duplicate] = await db
      .select({
        name: venues.name,
        barangayCode: venues.barangayCode,
      })
      .from(venues)
      .where(and(eq(venues.name, name), eq(venues.barangayCode, barangayCode)));
    if (duplicate)
      throw new ConflictError("Venue already exist", "VENUE_ALREADY_EXISTS");
  }

  static async updateVenue(data: UpdateVenueInput, id: string) {
    // Check if the venue exists
    const [exist] = await db.select().from(venues).where(eq(venues.id, id));
    if (!exist)
      throw new NotFoundError("Venue does not exist", "VENUE_MISSING");
    if (data.name !== undefined && data.barangayCode !== undefined) {
      await this.checkDuplicate(data.name, data.barangayCode);
    }
    const [update] = await db
      .update(venues)
      .set(data)
      .where(eq(venues.id, id))
      .returning();
    if (!update)
      throw new ValidationError("Venue update failed", "UPDATE_VENUE_FAILED");
    return update;
  }

  static async delete(id: string) {
    const [exist] = await db.select().from(venues).where(eq(venues.id, id));
    if (!exist)
      throw new NotFoundError("Venue does not exist", "VENUE_MISSING");
    const [venue] = await db
      .delete(venues)
      .where(eq(venues.id, id))
      .returning();
    return venue!;
  }
}
