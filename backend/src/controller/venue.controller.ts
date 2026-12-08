import {
  createVenueSchema,
  listVenuesSchema,
  updateVenueSchema,
  venueIdParamSchema,
} from "../schema/venue.schema";
import { VenueService } from "../service/venue.service";
import catchAsync from "../utils/CatchAsync";
import type { Request, Response } from "express";
import fs from "fs/promises";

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
    try {
      const data = createVenueSchema.parse(req.body);
      const venueUrl = req.file
        ? `/upload/venues/${req.file.filename}`
        : undefined;
      const result = await VenueService.createVenue({ ...data, venueUrl });
      res.status(201).json(result);
    } catch (err) {
      if (req.file) await fs.unlink(req.file.path).catch(() => {});
      throw err;
    }
  });
  static update = catchAsync(async (req: Request, res: Response) => {
    const { id } = venueIdParamSchema.parse(req.params);
    try {
      const data = updateVenueSchema.parse(req.body);
      const newVenueUrl = req.file
        ? `/upload/venues/${req.file.filename}`
        : undefined;
      const result = await VenueService.updateVenue(
        {
          ...data,
          ...(newVenueUrl && { venueUrl: newVenueUrl }),
        },
        id,
      );
      res.status(200).json(result);
    } catch (err) {
      if (req.file) await fs.unlink(req.file.path).catch(() => {});
      throw err;
    }
  });
  static delete = catchAsync(async (req: Request, res: Response) => {
    const { id } = venueIdParamSchema.parse(req.params);
    const result = await VenueService.delete(id);
    res.status(204).send();
  });
}
