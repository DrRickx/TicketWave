import type { Request, Response, CookieOptions } from "express";
import { env } from "../config/env";
import {
  AuthService,
  toPublicUser,
  type SessionMeta,
} from "../service/auth.service";
import catchAsync from "../utils/CatchAsync";
import { loginSchema, registerSchema } from "../schema/auth.schema";

const REFRESH_COOKIE = "refresh_token";

const cookieBase: CookieOptions = {
  httpOnly: true,
  secure: env.NODE_ENV === "production",
  sameSite: "lax", // use "none" (+ secure) only if your frontend is on a different site
  path: "/api/auth", // browser only sends it to auth routes
};

const setRefreshCookie = (res: Response, token: string, expires: Date) => {
  res.cookie(REFRESH_COOKIE, token, { ...cookieBase, expires });
};

const clearRefreshCookie = (res: Response) => {
  res.clearCookie(REFRESH_COOKIE, cookieBase);
};

const sessionMeta = (req: Request): SessionMeta => ({
  userAgent: req.get("user-agent") ?? null,
  ipAddress: req.ip ?? null,
});

export class AuthController {
  static register = catchAsync(async (req: Request, res: Response) => {
    const data = registerSchema.parse(req.body);
    const user = await AuthService.register(data);

    if (!user) throw new Error("User registration failed");

    const s = await AuthService.issueSession(user, sessionMeta(req));

    setRefreshCookie(res, s.refreshToken, s.refreshExpires);
    res.status(201).json({
      user: toPublicUser(user),
      accessToken: s.accessToken,
      expiresIn: env.JWT_TTL_SEC,
    });
  });

  static login = catchAsync(async (req: Request, res: Response) => {
    const { identifier, password } = loginSchema.parse(req.body);
    const user = await AuthService.login(identifier, password);

    if (!user) throw new Error("User login failed");

    const s = await AuthService.issueSession(user, sessionMeta(req));

    setRefreshCookie(res, s.refreshToken, s.refreshExpires);
    res.status(200).json({
      user: toPublicUser(user),
      accessToken: s.accessToken,
      expiresIn: env.JWT_TTL_SEC,
    });
  });

  static refresh = catchAsync(async (req: Request, res: Response) => {
    try {
      const s = await AuthService.refresh(req.cookies?.[REFRESH_COOKIE]);
      setRefreshCookie(res, s.refreshToken, s.refreshExpires);
      res.status(200).json({
        user: toPublicUser(s.user),
        accessToken: s.accessToken,
        expiresIn: env.JWT_TTL_SEC,
      });
    } catch (err) {
      clearRefreshCookie(res);
      throw err;
    }
  });

  static logout = catchAsync(async (req: Request, res: Response) => {
    await AuthService.logout(req.cookies?.[REFRESH_COOKIE]);
    clearRefreshCookie(res);
    res.status(204).end();
  });

  static me = catchAsync(async (req: Request, res: Response) => {
    res.json({ user: req.user });
  });
}
