import { Router } from "express";
import authRoutes from "./auth.routes";
import { LocationController } from "../controller/location.controller";
import eventRoutes from "./event.routes";
import { requireAuth, restrictTo } from "../middleware/Auth.middleware";
import categoryRoutes from "./category.routes";
import venueRoutes from "./venue.routes";

const router = Router();

router.use("/auth", authRoutes);
router.use("/events", requireAuth, eventRoutes);
router.use("/categories", requireAuth, restrictTo("admin"), categoryRoutes);
router.use("/venues", requireAuth, restrictTo("admin"), venueRoutes);
router.get("/provinces", requireAuth, LocationController.getProvinces);
router.get("/cities", requireAuth, LocationController.getCities);
router.get("/barangays", requireAuth, LocationController.getBgy);

export default router;
