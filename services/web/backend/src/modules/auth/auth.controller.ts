import {
  Controller,
  Get,
  HttpCode,
  Logger,
  Post,
  Query,
  Req,
  Res,
} from '@nestjs/common';
import type { CookieOptions, Request, Response } from 'express';
import { randomBytes } from 'node:crypto';
import { AuthService } from './auth.service';
import { JWTService, SESSION_COOKIE } from './jwt.service';

const STATE_COOKIE = 'oauth_state';
const STATE_MAX_AGE_MS = 10 * 60 * 1000;

const cookieOptions = (): CookieOptions => ({
  httpOnly: true,
  sameSite: 'lax',
  secure: process.env.API_URL?.startsWith('https:'),
});

@Controller('auth')
export class AuthController {
  private readonly logger = new Logger(AuthController.name);

  constructor(
    private readonly authService: AuthService,
    private readonly jwtService: JWTService,
  ) {}

  @Get('discord/login')
  login(@Res() res: Response) {
    const state = randomBytes(16).toString('hex');

    res.cookie(STATE_COOKIE, state, {
      ...cookieOptions(),
      maxAge: STATE_MAX_AGE_MS,
    });
    res.redirect(this.authService.loginUrl(state));
  }

  @Get('discord/redirect')
  async discordRedirect(
    @Query('code') code: string,
    @Query('state') state: string,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    try {
      // Garante que o login começou neste navegador, e não em um link de terceiros.
      if (!state || state !== req.cookies[STATE_COOKIE]) {
        throw new Error('state inválido');
      }

      const { access_token, expires_in } =
        await this.authService.exchangeCode(code);

      res.cookie(
        SESSION_COOKIE,
        this.jwtService.sign(access_token, expires_in),
        { ...cookieOptions(), maxAge: expires_in * 1000 },
      );
    } catch (error) {
      this.logger.error('Falha no login com o Discord', error);
    }

    res.clearCookie(STATE_COOKIE, cookieOptions());
    res.redirect(`${process.env.FRONTEND_URL}/dashboard`);
  }

  @Post('logout')
  @HttpCode(204)
  logout(@Res({ passthrough: true }) res: Response) {
    res.clearCookie(SESSION_COOKIE, cookieOptions());
  }
}
