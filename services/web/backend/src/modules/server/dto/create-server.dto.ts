import { Type } from 'class-transformer';
import { IsDate, IsString } from 'class-validator';

export class CreateServerDto {
  @IsString()
  discordServerId: string;

  @IsString()
  name: string;

  @Type(() => Date)
  @IsDate()
  botAddedAt: Date;
}
