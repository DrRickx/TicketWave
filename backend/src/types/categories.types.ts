import type { PublicCategory } from "../schema/category.schema";

export type PaginatedCategories = {
  items: PublicCategory[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
};
