import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { DiscordModule } from '../discord/discord.module';
import { BotLink } from './bot-link.service';
import { BotController } from './bot.controller';
import { ModerationService } from './moderation.service';
import { PunishmentService } from './punishment.service';
import { RulesService } from './rules.service';
import { ServerController } from './server.controller';
import { ServerService } from './server.service';

@Module({
  imports: [AuthModule, DiscordModule],
  controllers: [BotController, ServerController],
  providers: [
    ServerService,
    ModerationService,
    RulesService,
    PunishmentService,
    BotLink,
  ],
})
export class ServerModule {}
