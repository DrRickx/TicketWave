import { Router } from "express";
import { EventController } from "../controller/event.controller";
import { validate } from "../middleware/validate";
import { createEventSchema, updateEventSchema } from "../schema/events.schema";
import { csrfGuard } from "../middleware/Csrf.middleware";

const router = Router();

router.get("/", EventController.list);
router.get("/:id", EventController.getById);
router.post(
  "/",
  validate(createEventSchema),
  csrfGuard,
  EventController.create,
);
router.put(
  "/:id",
  validate(updateEventSchema),
  csrfGuard,
  EventController.update,
);
router.delete("/:id", csrfGuard, EventController.delete);

export default router;
