import { Router } from "express";
import authRoutes from "./auth.routes";
import { LocationController } from "../controller/location.controller";
import eventRoutes from "./event.routes";
import { requireAuth } from "../middleware/Auth.middleware";

const router = Router();

router.use("/auth", authRoutes);
router.use("/events", requireAuth, eventRoutes);
router.get("/provinces", requireAuth, LocationController.getProvinces);
router.get("/cities", requireAuth, LocationController.getCities);
router.get("/barangays", requireAuth, LocationController.getBgy);

export default router;
