import { IsNotEmpty, IsString } from 'class-validator';

export class OrchestrateAudioDto {
  @IsString()
  @IsNotEmpty()
  discordServerId: string;

  @IsString()
  @IsNotEmpty()
  discordChannelId: string;

  @IsString()
  @IsNotEmpty()
  discordUserId: string;

  @IsString()
  @IsNotEmpty()
  discordUsername: string;
}
