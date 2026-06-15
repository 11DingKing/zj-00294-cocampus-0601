import { Module } from '@nestjs/common';
import { TrainingOutcomeService } from './training-outcome.service';
import { TrainingOutcomeController } from './training-outcome.controller';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [TrainingOutcomeController],
  providers: [TrainingOutcomeService],
  exports: [TrainingOutcomeService],
})
export class TrainingOutcomeModule {}
