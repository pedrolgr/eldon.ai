import {
  Controller,
  Get,
  Logger,
  Query,
  Req,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { AuthService } from './auth.service';
import { JWTService } from './jwt.service';

@Controller('auth')
export class AuthController {
  private readonly logger = new Logger(AuthController.name);

  constructor(
    private readonly authService: AuthService,
    private readonly jwtService: JWTService,
  ) {}

  @Get('discord/redirect')
  async discordAuthRedirect(@Query('code') code: string, @Res() res: Response) {
    try {
      const { access_token, expires_in } =
        await this.authService.exchangeCode(code);

      res.cookie('jwt_token', this.jwtService.sign(access_token, expires_in), {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        maxAge: expires_in * 1000,
        sameSite: 'lax',
      });
    } catch (error) {
      this.logger.error('Falha no login com o Discord', error);
    }

    res.redirect(process.env.FRONTEND_URL || 'http://localhost:5173');
  }

  @Get('validate')
  validateToken(@Req() req: Request) {
    if (!this.jwtService.verify(req.cookies['jwt_token'] as string)) {
      throw new UnauthorizedException({
        message: 'Não autorizado',
        isValid: false,
      });
    }

    return { isValid: true };
  }
}
