import { Module } from '@nestjs/common';
import { ModerationService } from './moderation.service';
import { ServerController } from './server.controller';
import { ServerService } from './server.service';

@Module({
  controllers: [ServerController],
  providers: [ServerService, ModerationService],
})
export class ServerModule {}
