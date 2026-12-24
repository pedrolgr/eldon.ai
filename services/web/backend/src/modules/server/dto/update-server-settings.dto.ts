import { IsOptional, IsString } from 'class-validator';

export class UpdateServerSettingsDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  discordChannelId?: string | null;
}
