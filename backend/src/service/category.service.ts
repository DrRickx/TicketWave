import {
  and,
  asc,
  count,
  desc,
  eq,
  gte,
  ilike,
  lte,
  ne,
  or,
  SQL,
} from "drizzle-orm";
import { db } from "../config/db";
import { categories, events } from "../db/schema";
import type {
  CreateCategoryInput,
  ListCategoriesQuery,
  PublicCategory,
  UpdateCategoryInput,
} from "../schema/category.schema";
import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from "../utils/AppError";
import type { PaginatedCategories } from "../types/categories.types";
import { escapeLike } from "./event.service";
import { meta } from "zod";

const SORT_COLUMNS = {
  createdAt: categories.createdAt,
  updatedAt: categories.updatedAt,
  name: categories.name,
} as const;

export class CategoryService {
  static async list(q: ListCategoriesQuery): Promise<PaginatedCategories> {
    const filters: SQL[] = [];

    // Search for category name
    if (q.search) {
      const term = `%${escapeLike(q.search)}%`;
      filters.push(or(ilike(categories.name, term))!);
    }

    const where = and(...filters); // undefined when there are no filters
    const sortColumn = SORT_COLUMNS[q.sortBy];

    // Tiebreaker on id keeps pagination stable
    const orderBy = [
      q.order === "asc" ? asc(sortColumn) : desc(sortColumn),
      asc(categories.id),
    ];
    const offset = (q.page - 1) * q.limit;

    const [items, countResult] = await Promise.all([
      db
        .select()
        .from(categories)
        .where(where)
        .orderBy(...orderBy)
        .limit(q.limit)
        .offset(offset),
      db.select({ total: count() }).from(categories).where(where).limit(1),
    ]);

    const countRow = countResult[0];
    if (!countRow) throw new Error("Categories count query returned no result");
    const { total } = countRow;

    const totalPages = Math.max(1, Math.ceil(total / q.limit));
    return {
      items: items,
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

  static async getById(id: string): Promise<PublicCategory> {
    const [category] = await db
      .select()
      .from(categories)
      .where(eq(categories.id, id))
      .limit(1);
    if (!category) {
      throw new NotFoundError(
        `Category with id ${id} not found`,
        "CATEGORY_MISSING",
      );
    }
    return category;
  }

  static async getByName(name: string) {
    const [category] = await db
      .select({ name: categories.name })
      .from(categories)
      .where(eq(categories.name, name))
      .limit(1);
    if (!category) {
      throw new NotFoundError(
        `Category with name ${name} not found`,
        "CATEGORY_MISSING",
      );
    }
    return category;
  }

  static async createEvent(data: CreateCategoryInput) {
    const [exist] = await db
      .select()
      .from(categories)
      .where(eq(categories.name, data.name))
      .limit(1);
    if (exist) {
      throw new ConflictError(
        `Category with name ${data.name} already exists`,
        "CATEGORY_EXISTS",
      );
    }
    const [category] = await db.insert(categories).values(data).returning();
    if (!category) {
      throw new ValidationError(
        "Failed to create new category",
        "FAILED_CREATE_CATEGORY",
      );
    }
    return category;
  }

  static async updateCategory(data: UpdateCategoryInput) {
    const { id, ...changes } = data;
    // Check for duplicate category name if the name is being updated
    if (changes.name) {
      const [duplicate] = await db
        .select({ id: categories.id })
        .from(categories)
        .where(and(eq(categories.name, changes.name), ne(categories.id, id)))
        .limit(1);

      if (duplicate) {
        throw new ConflictError(
          `Category with name ${changes.name} already exists`,
          "CATEGORY_EXISTS",
        );
      }
    }

    try {
      const [updated] = await db
        .update(categories)
        .set(changes)
        .where(eq(categories.id, id))
        .returning();

      if (!updated) {
        throw new NotFoundError(`Category ${id} not found`);
      }

      return updated;
    } catch (err: any) {
      // Safety net for the race where two requests pass the check at once.
      // 23505 is Postgres's unique_violation code.
      if (err?.code === "23505") {
        throw new ConflictError(
          `Category with name ${changes.name} already exists`,
          "CATEGORY_EXISTS",
        );
      }
      throw err;
    }
  }

  static async deleteCategory(id: string) {
    const [exists] = await db
      .select()
      .from(categories)
      .where(eq(categories.id, id))
      .limit(1);
    if (!exists) throw new NotFoundError(`Category not found`, "MISSING_EVENT");
    const [event] = await db
      .delete(categories)
      .where(eq(categories.id, id))
      .returning();
    return event!;
  }
}
