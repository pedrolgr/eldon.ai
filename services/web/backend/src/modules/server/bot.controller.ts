import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { BotGuard } from './bot.guard';
import { BulkDeactivateServerDto } from './dto/bulk-deactivate-server.dto';
import { CreateServerDto } from './dto/create-server.dto';
import { OrchestrateAudioDto } from './dto/orchestrate-audio.dto';
import { SyncServerChannelsDto } from './dto/sync-server-channels.dto';
import { ServerService } from './server.service';

/** Rotas usadas somente pelo bot. */
@Controller('bot')
@UseGuards(BotGuard)
export class BotController {
  constructor(private readonly serverService: ServerService) {}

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

  @Post('servers/channels')
  syncChannels(@Body() dto: SyncServerChannelsDto) {
    return this.serverService.syncChannels(dto);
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
