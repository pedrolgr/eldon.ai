import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';
import { JWTService, SESSION_COOKIE } from '../auth/jwt.service';
import { DiscordService, ManagedServer } from '../discord/discord.service';

export interface ManagerRequest extends Request {
  managedServers: ManagedServer[];
  /** O servidor da rota, quando ela é de um servidor. */
  managedServer: ManagedServer;
}

/** Exige login e, em rotas de um servidor, que a pessoa o gerencie no Discord. */
@Injectable()
export class ManagerGuard implements CanActivate {
  constructor(
    private readonly jwtService: JWTService,
    private readonly discordService: DiscordService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<ManagerRequest>();
    const accessToken = this.jwtService.verify(
      req.cookies[SESSION_COOKIE] as string,
    );
    if (!accessToken) throw new UnauthorizedException('Não autorizado');

    req.managedServers =
      await this.discordService.findManagedServers(accessToken);

    const { discordServerId } = req.params;
    if (!discordServerId) return true;

    const managed = req.managedServers.find(({ id }) => id === discordServerId);
    if (!managed) {
      throw new ForbiddenException('Você não gerencia este servidor.');
    }
    req.managedServer = managed;
    return true;
  }
}
