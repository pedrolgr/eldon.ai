import { Module } from '@nestjs/common';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JWTService } from './jwt.service';

@Module({
  controllers: [AuthController],
  providers: [AuthService, JWTService],
  exports: [JWTService],
})
export class AuthModule {}
