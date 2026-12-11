import { eventIdSchema } from "../schema/events.schema";
import {
  buyTicketSchema,
  createTicketSchema,
  ticketIdSchema,
  updateTicketSchema,
} from "../schema/ticket.schema";
import { TicketService } from "../service/ticket.service";
import catchAsync from "../utils/CatchAsync";
import type { Response, Request } from "express";

export class TicketController {
  static listTickets = catchAsync(async (req: Request, res: Response) => {
    const { id } = ticketIdSchema.parse(req.params);
    const result = await TicketService.list(id);
    res.status(200).json(result);
  });
  static create = catchAsync(async (req: Request, res: Response) => {
    const { id } = eventIdSchema.parse(req.params);
    const data = createTicketSchema.parse(req.body);
    const result = await TicketService.createTicket(id, data);
    res.status(201).json(result);
  });
  static buy = catchAsync(async (req: Request, res: Response)=> {
    const {id} = eventIdSchema.parse(req.params);
    const ticketId = ticketIdSchema.parse(req.params).id;
    const userId = req.user?.id as string;
    const data = buyTicketSchema.parse(req.params);
    const result = await TicketService.buyTicket(id, ticketId, userId, data);
    res.status(201).json(result);
  })
  static update = catchAsync(async (req: Request, res: Response) => {
    const { id } = eventIdSchema.parse(req.params);
    const ticketId = ticketIdSchema.parse(req.params).id;
    const data = updateTicketSchema.parse(req.body);
    const result = await TicketService.updateTicket(id, ticketId, data);
    res.status(200).json(result);
  });
}
