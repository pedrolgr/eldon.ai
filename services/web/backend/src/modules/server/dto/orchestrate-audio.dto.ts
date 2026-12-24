import { Transform } from 'class-transformer';
import { IsBoolean, IsNotEmpty, IsString } from 'class-validator';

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

  /** O formulário só leva texto: os cargos chegam separados por vírgula. */
  @Transform(({ value }: { value: string }) => value.split(',').filter(Boolean))
  @IsString({ each: true })
  roleIds: string[] = [];

  /** Dono, administradores e bots não são punidos automaticamente. */
  @Transform(({ value }) => value === 'true')
  @IsBoolean()
  isProtected: boolean = false;
}
