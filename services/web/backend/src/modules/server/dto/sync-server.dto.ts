import { Type } from 'class-transformer';
import {
  IsArray,
  IsInt,
  IsNumberString,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator';

export class SyncServerChannelDto {
  @IsString()
  id: string;

  @IsString()
  name: string;

  @IsInt()
  type: number;

  @IsOptional()
  @IsInt()
  position?: number;

  @IsOptional()
  @IsString()
  parentId?: string | null;
}

export class SyncServerRoleDto {
  @IsString()
  id: string;

  @IsString()
  name: string;
}

export class SyncServerDto {
  @IsString()
  discordServerId: string;

  @IsString()
  name: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SyncServerChannelDto)
  channels: SyncServerChannelDto[];

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SyncServerRoleDto)
  roles: SyncServerRoleDto[];

  /** Permissões do bot no servidor, no formato numérico do Discord. */
  @IsNumberString()
  botPermissions: string;
}
