import { Router } from "express";
import { VenueController } from "../controller/venue.controller";
import { csrfGuard } from "../middleware/Csrf.middleware";
import { createVenueSchema, updateVenueSchema } from "../schema/venue.schema";
import { validate } from "../middleware/validate";
import { uploadVenueImage } from "../middleware/Upload.middleware";

const router = Router();

router.get("/", VenueController.list);
router.get("/:id", VenueController.getById);
router.post(
  "/",
  csrfGuard,
  uploadVenueImage.single("venueUrl"),
  validate(createVenueSchema),
  VenueController.create,
);
router.patch(
  "/:id",
  csrfGuard,
  uploadVenueImage.single("venueUrl"),
  validate(updateVenueSchema),
  VenueController.update,
);
router.delete("/:id", csrfGuard, VenueController.delete);

export default router;
