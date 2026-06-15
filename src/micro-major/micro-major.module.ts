import { Module } from '@nestjs/common';
import { MicroMajorService } from './micro-major.service';
import { MicroMajorController } from './micro-major.controller';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [MicroMajorController],
  providers: [MicroMajorService],
  exports: [MicroMajorService],
})
export class MicroMajorModule {}
