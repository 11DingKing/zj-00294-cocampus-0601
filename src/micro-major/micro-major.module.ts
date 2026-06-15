import { Module } from '@nestjs/common';
import { MicroMajorService } from './micro-major.service';
import { MicroMajorController } from './micro-major.controller';
import { PrismaModule } from '../prisma/prisma.module';
import { TrainingOutcomeModule } from '../training-outcome/training-outcome.module';

@Module({
  imports: [PrismaModule, TrainingOutcomeModule],
  controllers: [MicroMajorController],
  providers: [MicroMajorService],
  exports: [MicroMajorService],
})
export class MicroMajorModule {}
