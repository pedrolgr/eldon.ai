import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Req,
  Res,
  StreamableFile,
  UseGuards,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { SetFalsePositiveDto } from './dto/set-false-positive.dto';
import { StepDto } from './dto/step.dto';
import { UpdateRulesDto } from './dto/update-rules.dto';
import { UpdateServerSettingsDto } from './dto/update-server-settings.dto';
import { ManagerGuard, type ManagerRequest } from './manager.guard';
import { PunishmentService } from './punishment.service';
import { RulesService } from './rules.service';
import { ServerService } from './server.service';

/** Rotas do painel. */
@Controller('server')
@UseGuards(ManagerGuard)
export class ServerController {
  constructor(
    private readonly serverService: ServerService,
    private readonly rulesService: RulesService,
    private readonly punishmentService: PunishmentService,
  ) {}

  @Get()
  findManaged(@Req() req: ManagerRequest) {
    return this.serverService.withBotStatus(req.managedServers);
  }

  @Get(':discordServerId/channels')
  findChannels(@Param('discordServerId') discordServerId: string) {
    return this.serverService.findChannels(discordServerId);
  }

  @Get(':discordServerId/flagged-messages')
  findFlaggedMessages(@Param('discordServerId') discordServerId: string) {
    return this.serverService.findFlaggedMessages(discordServerId);
  }

  @Get(':discordServerId/flagged-messages/:id/audio')
  async findFlaggedMessageAudio(
    @Param('discordServerId') discordServerId: string,
    @Param('id') id: string,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const audio = await this.serverService.findFlaggedMessageAudio(
      discordServerId,
      id,
    );
    // Gravações antigas são MP3; as novas são Ogg/Opus.
    const isOgg = audio.subarray(0, 4).toString() === 'OggS';
    const type = isOgg ? 'audio/ogg' : 'audio/mpeg';

    // Sem Range o navegador não descobre a duração do Ogg nem permite avançar.
    res.setHeader('Accept-Ranges', 'bytes');
    const ranges = req.range(audio.length);
    if (!Array.isArray(ranges) || ranges.length !== 1) {
      return new StreamableFile(audio, { type, length: audio.length });
    }

    const { start, end } = ranges[0];
    const part = audio.subarray(start, end + 1);
    res.status(206);
    res.setHeader('Content-Range', `bytes ${start}-${end}/${audio.length}`);
    return new StreamableFile(part, { type, length: part.length });
  }

  @Get(':discordServerId')
  findOne(@Param('discordServerId') discordServerId: string) {
    return this.serverService.findOne(discordServerId);
  }

  @Patch(':discordServerId/settings')
  updateSettings(
    @Param('discordServerId') discordServerId: string,
    @Body() dto: UpdateServerSettingsDto,
  ) {
    return this.serverService.updateSettings(discordServerId, dto);
  }

  @Get(':discordServerId/rules')
  findRules(@Req() { managedServer }: ManagerRequest) {
    return this.rulesService.find(managedServer);
  }

  @Put(':discordServerId/rules')
  updateRules(
    @Req() { managedServer }: ManagerRequest,
    @Body() dto: UpdateRulesDto,
  ) {
    return this.rulesService.update(managedServer, dto);
  }

  @Patch(':discordServerId/flagged-messages/:id')
  setFalsePositive(
    @Req() { managedServer }: ManagerRequest,
    @Param('id') id: string,
    @Body() { falsePositive }: SetFalsePositiveDto,
  ) {
    return this.punishmentService.setFalsePositive(
      managedServer,
      id,
      falsePositive,
    );
  }

  @Post(':discordServerId/flagged-messages/:id/punishments')
  punish(
    @Req() { managedServer }: ManagerRequest,
    @Param('id') id: string,
    @Body() { action, durationSeconds = null }: StepDto,
  ) {
    return this.punishmentService.punish(managedServer, id, {
      action,
      durationSeconds,
    });
  }

  @Post(':discordServerId/punishments/:id/undo')
  undoPunishment(
    @Req() { managedServer }: ManagerRequest,
    @Param('id') id: string,
  ) {
    return this.punishmentService.undo(managedServer, id);
  }
}
