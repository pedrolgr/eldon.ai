import { Controller, Get, Req, UnauthorizedException } from '@nestjs/common';
import type { Request } from 'express';
import { JWTService } from '../auth/jwt.service';
import { DiscordService } from './discord.service';

@Controller('discord')
export class DiscordController {
  constructor(
    private readonly discordService: DiscordService,
    private readonly jwtService: JWTService,
  ) {}

  @Get('servers')
  findManagedServers(@Req() req: Request) {
    const accessToken = this.jwtService.verify(
      req.cookies['jwt_token'] as string,
    );

    if (!accessToken) {
      throw new UnauthorizedException('Não autorizado');
    }

    return this.discordService.findManagedServers(accessToken);
  }
}
