import { Router } from "express";
import { CategoryController } from "../controller/category.controller";
import { validate } from "../middleware/validate";
import {
  createCategorySchema,
  updateCategorySchema,
} from "../schema/category.schema";
import { csrfGuard } from "../middleware/Csrf.middleware";

const router = Router();

router.get("/", CategoryController.list);
router.get("/:id", CategoryController.getById);
router.post(
  "/",
  validate(createCategorySchema),
  csrfGuard,
  CategoryController.create,
);
router.patch(
  "/:id",
  validate(updateCategorySchema),
  csrfGuard,
  CategoryController.update,
);
router.delete("/:id", CategoryController.delete);

export default router;
