import { Body, Controller, Get, HttpCode, Inject, Post, Req, Res, UseGuards } from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import type { Request, Response } from "express";
import { CONFIG, type AppConfig } from "../config";
import { clientInfo } from "../common/request-context";
import { AuthService, type AuthResult } from "./auth.service";
import { CurrentUser, Public, type AuthUser } from "./decorators";
import { ChangePasswordDto, ForgotPasswordDto, LoginDto, RegisterDto, ResetPasswordDto } from "./dto";
import { OriginGuard } from "./guards";

export const REFRESH_COOKIE = "casalena_rt";

@Controller("auth")
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    @Inject(CONFIG) private readonly cfg: AppConfig,
  ) {}

  @Public() @UseGuards(OriginGuard)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post("register")
  async register(@Body() dto: RegisterDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    return this.respond(res, await this.auth.register(dto, clientInfo(req)));
  }

  @Public() @UseGuards(OriginGuard)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @HttpCode(200) @Post("login")
  async login(@Body() dto: LoginDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    return this.respond(res, await this.auth.login(dto, clientInfo(req)));
  }

  @Public() @UseGuards(OriginGuard)
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @HttpCode(200) @Post("refresh")
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    try {
      return this.respond(res, await this.auth.refresh(req.cookies?.[REFRESH_COOKIE], clientInfo(req)));
    } catch (e) {
      this.clearCookie(res);
      throw e;
    }
  }

  @Public() @UseGuards(OriginGuard)
  @HttpCode(204) @Post("logout")
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    await this.auth.logout(req.cookies?.[REFRESH_COOKIE]);
    this.clearCookie(res);
  }

  @Public()
  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  @HttpCode(202) @Post("forgot-password")
  async forgot(@Body() dto: ForgotPasswordDto, @Req() req: Request) {
    await this.auth.forgotPassword(dto.email, clientInfo(req));
    return { ok: true };
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @HttpCode(204) @Post("reset-password")
  async reset(@Body() dto: ResetPasswordDto) {
    await this.auth.resetPassword(dto);
  }

  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @HttpCode(204) @Post("change-password")
  async changePassword(@CurrentUser() user: AuthUser, @Body() dto: ChangePasswordDto, @Req() req: Request) {
    await this.auth.changePassword(user.id, dto, this.auth.sessionIdFromRefresh(req.cookies?.[REFRESH_COOKIE]));
  }

  @Get("me")
  me(@CurrentUser() user: AuthUser) {
    return this.auth.me(user.id);
  }

  private respond(res: Response, r: AuthResult) {
    res.cookie(REFRESH_COOKIE, r.refreshToken, {
      httpOnly: true,
      secure: this.cfg.isProd,
      sameSite: "lax",
      path: "/auth",
      expires: r.refreshExpiresAt,
    });
    return { user: r.user, accessToken: r.accessToken };
  }

  private clearCookie(res: Response) {
    res.clearCookie(REFRESH_COOKIE, { path: "/auth", httpOnly: true, secure: this.cfg.isProd, sameSite: "lax" });
  }
}
