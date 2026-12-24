import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  ParseArrayPipe,
  Patch,
  Post,
  Req,
  Res,
  StreamableFile,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Request, Response } from 'express';
import { BulkDeactivateServerDto } from './dto/bulk-deactivate-server.dto';
import { CreateServerDto } from './dto/create-server.dto';
import { OrchestrateAudioDto } from './dto/orchestrate-audio.dto';
import { SyncServerChannelsDto } from './dto/sync-server-channels.dto';
import { UpdateServerSettingsDto } from './dto/update-server-settings.dto';
import { ServerService } from './server.service';

@Controller('server')
export class ServerController {
  constructor(private readonly serverService: ServerService) {}

  @Post()
  create(@Body() dto: CreateServerDto) {
    return this.serverService.create(dto);
  }

  @Post('search')
  findByIds(@Body(new ParseArrayPipe({ items: String })) ids: string[]) {
    return this.serverService.findByIds(ids);
  }

  @Get('active')
  findActiveIds() {
    return this.serverService.findActiveIds();
  }

  @Patch('bulk-deactivate')
  bulkDeactivate(@Body() dto: BulkDeactivateServerDto) {
    return this.serverService.bulkDeactivate(dto.discordServerIds);
  }

  @Post('channels/sync')
  syncChannels(@Body() dto: SyncServerChannelsDto) {
    return this.serverService.syncChannels(dto);
  }

  @Post('audio/orchestrate')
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
}
