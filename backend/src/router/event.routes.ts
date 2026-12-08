import { Router } from "express";
import { EventController } from "../controller/event.controller";
import { validate } from "../middleware/validate";
import { createEventSchema, updateEventSchema } from "../schema/events.schema";
import { csrfGuard } from "../middleware/Csrf.middleware";
import { restrictTo } from "../middleware/Auth.middleware";
import { uploadEventImage } from "../middleware/Upload.middleware";

const router = Router();

router.get("/", EventController.list);
router.get(
  "/manage",
  restrictTo("organizer", "admin"),
  EventController.listManaged,
);
router.get("/:id", EventController.getById);
router.post(
  "/",
  uploadEventImage.single("bannerUrl"),
  validate(createEventSchema),
  csrfGuard,
  restrictTo("organizer", "admin"),
  EventController.create,
);
router.put(
  "/:id",
  uploadEventImage.single("bannerUrl"),
  validate(updateEventSchema),
  csrfGuard,
  restrictTo("organizer", "admin", "staff"),
  EventController.update,
);
router.delete(
  "/:id",
  csrfGuard,
  restrictTo("organizer", "admin"),
  EventController.delete,
);

export default router;
