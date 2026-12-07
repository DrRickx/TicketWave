import type { PublicVenue } from "../schema/venue.schema";

export type PaginatedVenues = {
  items: PublicVenue[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
};
