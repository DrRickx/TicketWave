import { date, z } from "zod";
import { eventStatusEnum } from "../db/schema";

export const eventIdSchema = z.object({ id: z.uuid() });

const eventListFields = {
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  search: z.string().trim().min(1).max(100).optional(),
  category: z.uuid().optional(),
  venue: z.uuid().optional(),
  dateFrom: z.iso.date().optional(),
  dateTo: z.iso.date().optional(),
  sortBy: z.enum(["title", "dateFrom", "dateTo"]).default("dateFrom"),
  order: z.enum(["asc", "desc"]).default("asc"),
};

const isValidEventDateRange = (d: {
  dateFrom?: string | undefined;
  dateTo?: string | undefined;
}) =>
  d.dateFrom === undefined || d.dateTo === undefined || d.dateFrom <= d.dateTo;

const eventDateRangeError = {
  message: "Starting date must not be after ending date",
  path: ["dateFrom"],
};

export const listPublicEventsSchema = z
  .object(eventListFields)
  .refine(isValidEventDateRange, eventDateRangeError);

export const listEventsSchema = z
  .object({
    ...eventListFields,
    status: z.enum(eventStatusEnum.enumValues).optional(),
  })
  .refine(isValidEventDateRange, eventDateRangeError);

export type ListEventsQuery = z.infer<typeof listEventsSchema>;
export type ListPublicEventsQuery = z.infer<typeof listPublicEventsSchema>;

export const toPublicEventSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string(),
  bannerUrl: z.string().nullable(),
  dateFrom: z.string(),
  dateTo: z.string(),
  status: z.enum(eventStatusEnum.enumValues),
  category: z.object({ name: z.string() }),
  venue: z.object({ name: z.string() }),
  remainingTickets: z.coerce.number(),
  createdBy: z.object({
    firstName: z.string(),
    lastName: z.string(),
  }),
});

export type PublicEvent = z.infer<typeof toPublicEventSchema>;

export const createEventSchema = z.object({
  title: z.string("Title is required").trim().min(1).max(255),
  description: z.string().trim().min(1).max(1000).optional(),
  bannerUrl: z.string().optional(),
  categoryId: z.uuid("Category is required"),
  status: z.enum(eventStatusEnum.enumValues).default("draft"),
  venue: z.uuid("Venue is required"),
  dateFrom: z.string("Starting date is required").refine(
    (value) => {
      const date = new Date(value);
      return !isNaN(date.getTime());
    },
    {
      message: "Invalid date format",
    },
  ),
  dateTo: z.string("Ending date is required").refine(
    (value) => {
      const date = new Date(value);
      return !isNaN(date.getTime());
    },
    {
      message: "Invalid date format",
    },
  ),
});

export type CreateEventInput = z.infer<typeof createEventSchema>;

export const updateEventSchema = createEventSchema.partial();
export type UpdateEventInput = z.infer<typeof updateEventSchema>;

export const addStaffSchema = z.object({
  staffEmails: z
    .array(z.email("Invalid email address").trim().toLowerCase())
    .min(1, "At least one email is required")
    .max(50, "You can add at most 50 staff at once"),
});

export type AddStaffInput = z.infer<typeof addStaffSchema>;
