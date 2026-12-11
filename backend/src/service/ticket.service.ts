import { db } from "../config/db";
import {
  events,
  eventTickets,
  userProfiles,
  users,
  userTickets,
} from "../db/schema";
import { and, eq, sql } from "drizzle-orm";
import AppError, {
  ConflictError,
  NotFoundError,
  ValidationError,
} from "../utils/AppError";
import type {
  BuyTicketInput,
  CreateTicketInput,
  PublicBoughtTicket,
  ToListTickets,
  UpdateTicketInput,
} from "../schema/ticket.schema";
import { sanitizeFullName } from "../utils/Sanitizer";
import { drainableProtocol } from "node:stream/iter";
import { da } from "zod/locales";

export class TicketService {
  static async list(id: string): Promise<ToListTickets> {
    const [event] = await db
      .select()
      .from(events)
      .where(eq(events.id, id))
      .limit(1);
    if (!event) {
      throw new NotFoundError("Event does not exist", "EVENT_MISSING");
    }

    const tickets = await db
      .select()
      .from(eventTickets)
      .where(eq(eventTickets.eventId, id));

    const ticketType = {
      general: "General",
      vip: "VIP",
      vvip: "VVIP",
      early_bird: "Early Bird",
    } as const;

    return tickets.map((ticket) => ({
      id: ticket.id,
      eventTitle: event.title,
      priceInCents: ticket.priceInCents,
      type: ticketType[ticket.type],
      currency: ticket.currency,
      totalQuantity: ticket.totalQuantity,
      maxPerOrder: ticket.maxPerOrder,
      saleStart: ticket.saleStart,
      saleEnd: ticket.saleEnd,
    }));
  }

  static async createTicket(eventId: string, data: CreateTicketInput) {
    const [exist] = await db
      .select()
      .from(events)
      .where(eq(events.id, eventId))
      .limit(1);
    if (!exist)
      throw new NotFoundError("Event does not exist", "EVENT_MISSING");
    const [ticket] = await db
      .insert(eventTickets)
      .values({
        ...data,
        eventId,
        saleStart: new Date(data.saleStart),
        saleEnd: new Date(data.saleEnd),
      })
      .returning();
    if (!ticket)
      throw new ValidationError(
        "Failed to create ticket",
        "CREATE_TICKET_FAILED",
      );
    return ticket;
  }

  static async buyTicket(
    eventId: string,
    ticketId: string,
    userId: string,
    data: BuyTicketInput,
  ): Promise<PublicBoughtTicket> {
    const quantity = data.order;

    const [[event], [ticket], [user]] = await Promise.all([
      db.select().from(events).where(eq(events.id, eventId)).limit(1),
      db
        .select()
        .from(eventTickets)
        .where(eq(eventTickets.id, ticketId))
        .limit(1),
      db
        .select({
          firstName: userProfiles.firstName,
          lastName: userProfiles.lastName,
        })
        .from(userProfiles)
        .where(eq(userProfiles.userId, userId))
        .limit(1),
    ]);

    if (!event)
      throw new NotFoundError("Event does not exist", "EVENT_MISSING");
    if (!ticket)
      throw new NotFoundError("Ticket does not exist", "TICKET_MISSING");
    if (!user) throw new NotFoundError("User does not exist", "USER_MISSING");

    const now = new Date();
    if (now < ticket.saleStart || now > ticket.saleEnd) {
      throw new ConflictError(
        "Ticket sale has ended or hasn't started yet",
        "TICKET_SALE_SCHEDULE_ISSUE",
      );
    }

    if (quantity > ticket.maxPerOrder) {
      throw new ValidationError(
        `You can only buy up to ${ticket.maxPerOrder} tickets per order`,
        "MAX_PER_ORDER_EXCEEDED",
      );
    }

    const totalInCents = ticket.priceInCents * quantity;
    const cashInCents = Math.round(data.cashInHand * 100);
    if (cashInCents < totalInCents) {
      throw new ValidationError("Insufficient cash", "INSUFFICIENT_CASH");
    }
    const change = (cashInCents - totalInCents) / 100;

    await db.transaction(async (tx) => {
      // Atomically reserve stock: only succeeds if enough remain
      const [reserved] = await tx
        .update(eventTickets)
        .set({ quantitySold: sql`${eventTickets.quantitySold} + ${quantity}` })
        .where(
          and(
            eq(eventTickets.id, ticketId),
            sql`${eventTickets.quantitySold} + ${quantity} <= ${eventTickets.totalQuantity}`,
          ),
        )
        .returning({ id: eventTickets.id });

      if (!reserved) {
        throw new ConflictError(
          "Not enough tickets remaining",
          "INSUFFICIENT_TICKETS",
        );
      }

      // One row per admission
      const created = await tx
        .insert(userTickets)
        .values(Array.from({ length: quantity }, () => ({ ticketId, userId })))
        .returning({ id: userTickets.id });

      if (created.length !== quantity) {
        throw new ValidationError(
          "Failed to save tickets",
          "BUY_TICKET_FAILED",
        );
      }
    });

    return {
      eventId,
      ticketId,
      event: event.title,
      buyer: sanitizeFullName(user),
      category: ticket.type,
      cashRendered: data.cashInHand,
      change,
      order: quantity,
    };
  }

  static async updateTicket(
    eventId: string,
    ticketId: string,
    data: UpdateTicketInput,
  ) {
    const [[event], [ticket]] = await Promise.all([
      db.select().from(events).where(eq(events.id, eventId)).limit(1),
      db
        .select()
        .from(eventTickets)
        .where(eq(eventTickets.id, ticketId))
        .limit(1),
    ]);

    if (!event)
      throw new NotFoundError("Event does not exist", "EVENT_MISSING");
    if (!ticket)
      throw new NotFoundError("Ticket does not exist", "TICKET_MISSING");

    const [update] = await db
      .update(eventTickets)
      .set({
        ...data,
        saleStart:
          data.saleStart === undefined ? undefined : new Date(data.saleStart),
        saleEnd:
          data.saleEnd === undefined ? undefined : new Date(data.saleEnd),
      })
      .where(eq(eventTickets.id, ticketId))
      .returning();
    return update;
  }

  static async deleteTicket(eventId: string, ticketId: string) {
    const [[event], [ticket]] = await Promise.all([
      db.select().from(events).where(eq(events.id, eventId)).limit(1),
      db.delete(eventTickets).where(eq(eventTickets.id, ticketId)).returning(),
    ]);

    if (!event)
      throw new NotFoundError("Event does not exist", "EVENT_MISSING");
    if (!ticket)
      throw new NotFoundError("Ticket does not exist", "TICKET_MISSING");

    return ticket!;
  }
}
