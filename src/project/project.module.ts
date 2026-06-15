import { Module } from '@nestjs/common';
import { ProjectService } from './project.service';
import { ProjectController } from './project.controller';
import { PrismaModule } from '../prisma/prisma.module';
import { TrainingOutcomeModule } from '../training-outcome/training-outcome.module';

@Module({
  imports: [PrismaModule, TrainingOutcomeModule],
  controllers: [ProjectController],
  providers: [ProjectService],
  exports: [ProjectService],
})
export class ProjectModule {}
