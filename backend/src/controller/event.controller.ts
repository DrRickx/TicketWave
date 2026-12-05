import catchAsync from "../utils/CatchAsync";
import {
  createEventSchema,
  eventIdSchema,
  listEventsSchema,
  updateEventSchema,
} from "../schema/events.schema";
import { EventService } from "../service/event.service";
import type { Request, Response } from "express";
import { UnauthorizedError } from "../utils/AppError";

export class EventController {
  static list = catchAsync(async (req: Request, res: Response) => {
    const query = listEventsSchema.parse(req.query);
    const result = await EventService.list(query);
    res.status(200).json(result);
  });

  static getById = catchAsync(async (req: Request, res: Response) => {
    const { id } = eventIdSchema.parse(req.params);
    const event = await EventService.getEventById(id);
    res.status(200).json(event);
  });

  static create = catchAsync(async (req: Request, res: Response) => {
    const data = createEventSchema.parse(req.body);
    const userId = req.user?.id;
    if (!userId) throw new Error("User ID is missing in request");
    const result = await EventService.createEvent(data, userId);
    res.status(201).json(result);
  });

  static update = catchAsync(async (req: Request, res: Response) => {
    const { id } = eventIdSchema.parse(req.params);
    const data = updateEventSchema.parse(req.body);
    const userId = req.user?.id;
    if (!userId) throw new UnauthorizedError("User ID is missing in request");
    const result = await EventService.updateEvent(id, data, userId);
    res.status(200).json(result);
  });

  static delete = catchAsync(async (req: Request, res: Response) => {
    const { id } = eventIdSchema.parse(req.params);
    if (!id) throw new UnauthorizedError("Event ID is missing in request");
    await EventService.deleteEvent(id);
    res.status(204).send();
  });
}
