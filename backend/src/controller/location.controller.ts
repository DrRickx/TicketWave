import { db } from "../config/db";
import catchAsync from "../utils/CatchAsync";
import { type Request, type Response } from "express";
import { provinces, barangays, cities } from "../db/schema";
import { asc, eq } from "drizzle-orm";
import { ValidationError } from "../utils/AppError";

export class LocationController {
  static getProvinces = catchAsync(async (req: Request, res: Response) => {
    const [province] = await db
      .select({ code: provinces.code, name: provinces.name })
      .from(provinces)
      .orderBy(asc(provinces.name));
    res.set("Cache-Control", "public, max-age=86400");
    res.json(province);
  });

  static getCities = catchAsync(async (req: Request, res: Response) => {
    const provinceCode = String(req.query.provinceCode ?? "");
    if (!provinceCode) {
      throw new ValidationError(
        "Province code is needed",
        "PROVINCE_CODE_MISSING",
      );
    }
    const [city] = await db
      .select({ code: cities.code, name: cities.name })
      .from(cities)
      .where(eq(cities.provinceCode, provinceCode))
      .orderBy(asc(cities.name));
    res.set("Cache-Control", "public, max-age=86400");
    res.json(city);
  });

  static getBgy = catchAsync(async (req: Request, res: Response) => {
    const cityCode = String(req.query.cityCode ?? "");
    if (!cityCode)
      throw new ValidationError("City code is required", "CITY_CODE_MISSING");
    const [bgy] = await db
      .select({ code: barangays.code, name: barangays.name })
      .from(barangays)
      .where(eq(barangays.cityCode, cityCode))
      .orderBy(asc(barangays.name));
    res.set("Cache-Control", "public, max-age=86400");
    res.json(bgy);
  });
}
