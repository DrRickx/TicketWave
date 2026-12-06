import z from "zod";
import { id } from "zod/locales";

export const categoryIdSchema = z.object({
  id: z.uuid(),
});

export const listCategoriesSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  search: z.string().trim().min(1).max(100).optional(),
  sortBy: z.enum(["createdAt", "updatedAt", "name"]).default("name"),
  order: z.enum(["asc", "desc"]).default("asc"),
});

export type ListCategoriesQuery = z.infer<typeof listCategoriesSchema>;

export const toPublicCategorySchema = z.object({
  id: z.string(),
  name: z.string(),
});

export type PublicCategory = z.infer<typeof toPublicCategorySchema>;

export const createCategorySchema = z.object({
  name: z.string("Name is required").trim().min(1).max(255).toLowerCase(),
});

export type CreateCategoryInput = z.infer<typeof createCategorySchema>;

export const updateCategorySchema = createCategorySchema
  .partial()
  .merge(z.object({ id: z.uuid() }));
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;
