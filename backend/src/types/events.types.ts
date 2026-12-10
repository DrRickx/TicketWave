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

export type AddStaffResult = {
  eventId: string;
  title: string;
  addedBy: string;
  staff: { staffId: string; email: string; name: string }[];
};
