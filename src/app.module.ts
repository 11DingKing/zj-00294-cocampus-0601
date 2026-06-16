import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { EnterpriseModule } from './enterprise/enterprise.module';
import { MicroMajorModule } from './micro-major/micro-major.module';
import { MentorModule } from './mentor/mentor.module';
import { StudentModule } from './student/student.module';
import { TrainingPositionModule } from './training-position/training-position.module';
import { ProjectModule } from './project/project.module';
import { EvaluationModule } from './evaluation/evaluation.module';
import { StatisticsModule } from './statistics/statistics.module';
import { TrainingOutcomeModule } from './training-outcome/training-outcome.module';
import { QuotaModule } from './quota/quota.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    QuotaModule,
    AuthModule,
    EnterpriseModule,
    MicroMajorModule,
    MentorModule,
    StudentModule,
    TrainingPositionModule,
    ProjectModule,
    EvaluationModule,
    StatisticsModule,
    TrainingOutcomeModule,
  ],
})
export class AppModule {}
