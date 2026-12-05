import { Router } from "express";
import authRoutes from "./auth.routes";
import { LocationController } from "../controller/location.controller";

const router = Router();

router.use("/auth", authRoutes);
router.get("/provinces", LocationController.getProvinces);
router.get("/cities", LocationController.getCities);
router.get("/barangays", LocationController.getBgy);

export default router;
