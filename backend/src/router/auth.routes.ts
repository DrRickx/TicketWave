import { Router } from "express";
import { AuthController } from "../controller/auth.controller";
import { csrfGuard } from "../middleware/Csrf.middleware";
import { validate } from "../middleware/validate";
import { requireAuth } from "../middleware/Auth.middleware";
import { loginSchema, registerSchema } from "../schema/auth.schema";

const router = Router();

router.post("/login", validate(loginSchema), csrfGuard, AuthController.login);
router.post(
  "/register",
  validate(registerSchema),
  csrfGuard,
  AuthController.register,
);
router.post("/refresh", csrfGuard, AuthController.refresh);
router.post("/logout", csrfGuard, AuthController.logout);
router.get("/me", requireAuth, AuthController.me);

export default router;
