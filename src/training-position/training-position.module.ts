import { Module } from '@nestjs/common';
import { TrainingPositionService } from './training-position.service';
import { TrainingPositionController } from './training-position.controller';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [TrainingPositionController],
  providers: [TrainingPositionService],
  exports: [TrainingPositionService],
})
export class TrainingPositionModule {}
