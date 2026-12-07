import {
  createVenueSchema,
  listVenuesSchema,
  updateVenueSchema,
  venueIdParamSchema,
} from "../schema/venue.schema";
import { VenueService } from "../service/venue.service";
import catchAsync from "../utils/CatchAsync";
import type { Request, Response } from "express";

export class VenueController {
  static list = catchAsync(async (req: Request, res: Response) => {
    const q = listVenuesSchema.parse(req.query);
    const result = await VenueService.list(q);
    res.status(200).json(result);
  });
  static getById = catchAsync(async (req: Request, res: Response) => {
    const { id } = venueIdParamSchema.parse(req.params);
    const result = await VenueService.getById(id);
    res.status(200).json(result);
  });
  static create = catchAsync(async (req: Request, res: Response) => {
    const data = createVenueSchema.parse(req.body);
    const result = await VenueService.createVenue(data);
    res.status(201).json(result);
  });
  static update = catchAsync(async (req: Request, res: Response) => {
    const { id } = venueIdParamSchema.parse(req.params);
    const data = updateVenueSchema.parse(req.body);
    const result = await VenueService.updateVenue(data, id);
    res.status(200).json(result);
  });
  static delete = catchAsync(async (req: Request, res: Response) => {
    const { id } = venueIdParamSchema.parse(req.params);
    const result = await VenueService.delete(id);
    res.status(204).send();
  });
}
