import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Sse,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { BotGuard } from './bot.guard';
import { BulkDeactivateServerDto } from './dto/bulk-deactivate-server.dto';
import { CreateServerDto } from './dto/create-server.dto';
import { OrchestrateAudioDto } from './dto/orchestrate-audio.dto';
import { ReportPunishmentDto } from './dto/report-punishment.dto';
import { SyncServerDto } from './dto/sync-server.dto';
import { PunishmentService } from './punishment.service';
import { ServerService } from './server.service';

/** Rotas usadas somente pelo bot. */
@Controller('bot')
@UseGuards(BotGuard)
export class BotController {
  constructor(
    private readonly serverService: ServerService,
    private readonly punishmentService: PunishmentService,
  ) {}

  @Post('servers')
  create(@Body() dto: CreateServerDto) {
    return this.serverService.create(dto);
  }

  @Get('servers/active')
  findActiveIds() {
    return this.serverService.findActiveIds();
  }

  @Patch('servers/deactivate')
  bulkDeactivate(@Body() dto: BulkDeactivateServerDto) {
    return this.serverService.bulkDeactivate(dto.discordServerIds);
  }

  @Post('servers/sync')
  sync(@Body() dto: SyncServerDto) {
    return this.serverService.sync(dto);
  }

  /** Fica aberta: é por aqui que o bot recebe as punições na hora. */
  @Sse('events')
  events() {
    return this.punishmentService.connectBot();
  }

  @Patch('punishments/:id')
  reportPunishment(@Param('id') id: string, @Body() dto: ReportPunishmentDto) {
    return this.punishmentService.report(id, dto);
  }

  @Get('servers/:discordServerId')
  findOne(@Param('discordServerId') discordServerId: string) {
    return this.serverService.findOne(discordServerId);
  }

  @Post('audio')
  @UseInterceptors(FileInterceptor('audio'))
  orchestrateAudio(
    @Body() dto: OrchestrateAudioDto,
    @UploadedFile() audio?: { buffer: Buffer; originalname: string },
  ) {
    if (!audio?.buffer.length) {
      throw new BadRequestException('O áudio é obrigatório.');
    }

    return this.serverService.orchestrateAudio(
      dto,
      audio.buffer,
      audio.originalname,
    );
  }
}
