import z, { uuid } from "zod";
import { ticketTypesEnum } from "../db/schema";

const ticketTypeLabels = {
  general: "General",
  vip: "VIP",
  vvip: "VVIP",
  early_bird: "Early Bird",
} as const;

export const toListSchema = z.object({
  id: z.uuid(),
  eventTitle: z.string().trim(),
  priceInCents: z.coerce.number().int().min(0),
  type: z
    .enum(ticketTypesEnum.enumValues)
    .transform((val) => ticketTypeLabels[val]),
  currency: z.string().length(3),
  totalQuantity: z.coerce.number().int(),
  maxPerOrder: z.coerce.number().int(),
  saleStart: z.coerce.date(),
  saleEnd: z.coerce.date(),
});

export type ToListTickets = z.infer<typeof toListSchema>[];

export const ticketIdSchema = z.object({ id: uuid() });

const dateString = z.string().refine((v) => !isNaN(new Date(v).getTime()), {
  message: "Invalid date format",
});

// 1. Base object: NO refinements here
const ticketBaseSchema = z.object({
  type: z.enum(["general", "vip", "vvip", "early_bird"]),
  priceInCents: z.number().int().min(0),
  currency: z.string().length(3).default("PHP"),
  totalQuantity: z.number().int().min(1),
  maxPerOrder: z.number().int().min(1),
  saleStart: dateString,
  saleEnd: dateString,
});

// 2. Shared refinement, written to tolerate missing fields (needed for partial)
const saleWindowIsValid = (data: {
  saleStart?: string | undefined;
  saleEnd?: string | undefined;
}) => {
  if (!data.saleStart || !data.saleEnd) return true;
  return new Date(data.saleEnd) > new Date(data.saleStart);
};
const saleWindowIssue = {
  message: "Sale end must be after sale start",
  path: ["saleEnd"],
};

// 3. Create: full object + refine
export const createTicketSchema = ticketBaseSchema.refine(
  saleWindowIsValid,
  saleWindowIssue,
);

// 4. Update: partial FIRST, then refine
export const updateTicketSchema = ticketBaseSchema
  .partial()
  .refine(saleWindowIsValid, saleWindowIssue);

export const buyTicketSchema = z.object({
  category: z.enum(["general", "vip", "vvip", "early_bird"]),
  cashInHand: z.coerce
    .number("Cash is required")
    .int("Input must be number")
    .positive("Cash must be positive")
    .min(1),
  order: z.number().int().min(1).max(5),
});

export type BuyTicketInput = z.infer<typeof buyTicketSchema>;

export const toPublicBoughtTicket = z.object({
  eventId: z.uuid(),
  ticketId: z.uuid(),
  event: z.string().trim(),
  buyer: z.string().trim(),
  category: z.enum(["general", "vip", "vvip", "early_bird"]),
  cashRendered: z.coerce.number(),
  change: z.coerce.number().default(0),
  order: z.coerce.number(),
});
export type PublicBoughtTicket = z.infer<typeof toPublicBoughtTicket>;

export type CreateTicketInput = z.infer<typeof createTicketSchema>;
export type UpdateTicketInput = z.infer<typeof updateTicketSchema>;
