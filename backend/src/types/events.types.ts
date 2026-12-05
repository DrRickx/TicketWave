import type { PublicEvent } from "../schema/events.schema";

export type PaginatedEvents = {
  items: PublicEvent[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
};
