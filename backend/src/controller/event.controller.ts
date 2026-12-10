import catchAsync from "../utils/CatchAsync";
import {
  addStaffSchema,
  createEventSchema,
  eventIdSchema,
  listEventsSchema,
  listPublicEventsSchema,
  updateEventSchema,
} from "../schema/events.schema";
import { EventService } from "../service/event.service";
import type { Request, Response } from "express";
import { UnauthorizedError } from "../utils/AppError";

export class EventController {
  static list = catchAsync(async (req: Request, res: Response) => {
    const q = listPublicEventsSchema.parse(req.query);
    const result = await EventService.listPublic(q);
    res.status(200).json(result);
  });

  static listManaged = catchAsync(async (req: Request, res: Response) => {
    const user = req.user;
    if (!user) throw new UnauthorizedError("Authentication is required");

    const q = listEventsSchema.parse(req.query);
    const result =
      user.role === "admin"
        ? await EventService.listForAdmin(q)
        : await EventService.listForOrganizer(q, user.id);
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
    const bannerUrl = req.file
      ? `/upload/events/${req.file.filename}`
      : undefined;
    if (!userId) throw new Error("User ID is missing in request");
    const result = await EventService.createEvent(
      { ...data, bannerUrl },
      userId,
    );
    res.status(201).json(result);
  });

  static addStaff = catchAsync(async (req: Request, res: Response) => {
    const { id } = eventIdSchema.parse(req.params);
    const userId = req.user?.id as string;
    const { staffEmails } = addStaffSchema.parse(req.body);
    const result = await EventService.addStaff(id, userId, staffEmails);
    res.status(201).json(result);
  });

  static update = catchAsync(async (req: Request, res: Response) => {
    const { id } = eventIdSchema.parse(req.params);
    const data = updateEventSchema.parse(req.body);
    const newBannerUrl = req.file
      ? `/upload/events/${req.file.filename}`
      : undefined;
    const userId = req.user?.id;
    if (!userId) throw new UnauthorizedError("User ID is missing in request");
    const result = await EventService.updateEvent(
      id,
      { ...data, ...(newBannerUrl && { bannerUrl: newBannerUrl }) },
      userId,
    );
    res.status(200).json(result);
  });

  static delete = catchAsync(async (req: Request, res: Response) => {
    const { id } = eventIdSchema.parse(req.params);
    if (!id) throw new UnauthorizedError("Event ID is missing in request");
    await EventService.deleteEvent(id);
    res.status(204).send();
  });
}
