import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';
import { timingSafeEqual } from 'node:crypto';

/** Libera só o bot, que envia a BOT_API_KEY compartilhada. */
@Injectable()
export class BotGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const { headers } = context.switchToHttp().getRequest<Request>();
    const received = Buffer.from(headers.authorization ?? '');
    const expected = Buffer.from(`Bearer ${process.env.BOT_API_KEY}`);

    if (
      !process.env.BOT_API_KEY ||
      received.length !== expected.length ||
      !timingSafeEqual(received, expected)
    ) {
      throw new UnauthorizedException('BOT_API_KEY inválida.');
    }
    return true;
  }
}
