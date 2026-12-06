import {
  categoryIdSchema,
  createCategorySchema,
  listCategoriesSchema,
  updateCategorySchema,
} from "../schema/category.schema";
import { CategoryService } from "../service/category.service";
import catchAsync from "../utils/CatchAsync";
import type { Request, Response } from "express";

export class CategoryController {
  static list = catchAsync(async (req: Request, res: Response) => {
    const q = listCategoriesSchema.parse(req.query);
    const result = await CategoryService.list(q);
    res.status(200).json(result);
  });

  static getById = catchAsync(async (req: Request, res: Response) => {
    const { id } = categoryIdSchema.parse(req.params);
    const result = await CategoryService.getById(id);
    res.status(200).json(result);
  });

  static create = catchAsync(async (req: Request, res: Response) => {
    const data = createCategorySchema.parse(req.body);
    const result = await CategoryService.createEvent(data);
    res.status(201).json(result);
  });

  static update = catchAsync(async (req: Request, res: Response) => {
    const data = updateCategorySchema.parse(req.body);
    const result = await CategoryService.updateCategory(data);
    res.status(200).json(result);
  });

  static delete = catchAsync(async (req: Request, res: Response) => {
    const { id } = categoryIdSchema.parse(req.params);
    const result = await CategoryService.deleteCategory(id);
    res.status(204).send();
  });
}
