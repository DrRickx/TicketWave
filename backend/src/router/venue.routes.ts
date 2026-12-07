import { Router } from "express";
import { VenueController } from "../controller/venue.controller";
import { csrfGuard } from "../middleware/Csrf.middleware";
import { createVenueSchema, updateVenueSchema } from "../schema/venue.schema";
import { validate } from "../middleware/validate";

const router = Router();

router.get("/", VenueController.list);
router.get("/:id", VenueController.getById);
router.post(
  "/",
  validate(createVenueSchema),
  csrfGuard,
  VenueController.create,
);
router.patch(
  "/:id",
  validate(updateVenueSchema),
  csrfGuard,
  VenueController.update,
);
router.delete("/:id", csrfGuard, VenueController.delete);

export default router;
