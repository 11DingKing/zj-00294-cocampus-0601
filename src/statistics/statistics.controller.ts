import { Controller, Get, Param, UseGuards, Query } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { StatisticsService } from './statistics.service';
import { Roles } from '../common/decorators/roles.decorator';
import { RolesGuard } from '../common/guards/roles.guard';
import { Role } from '../common/enums';

@ApiTags('统计报表')
@Controller('statistics')
@UseGuards(AuthGuard('jwt'), RolesGuard)
export class StatisticsController {
  constructor(private readonly statisticsService: StatisticsService) {}

  @Get('overview')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: '获取系统概览统计' })
  getOverview() {
    return this.statisticsService.getOverview();
  }

  @Get('enterprises')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: '按企业统计：岗位数、入岗率、项目结项率' })
  getEnterpriseStatistics() {
    return this.statisticsService.getEnterpriseStatistics();
  }

  @Get('enterprises/:id')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: '获取指定企业的详细统计' })
  getEnterpriseStatisticsById(@Param('id') id: string) {
    return this.statisticsService.getEnterpriseStatisticsById(id);
  }

  @Get('micro-majors')
  @Roles(Role.ADMIN, Role.SCHOOL_MENTOR)
  @ApiOperation({ summary: '按微专业统计' })
  getMicroMajorStatistics() {
    return this.statisticsService.getMicroMajorStatistics();
  }

  @Get('projects')
  @Roles(Role.ADMIN, Role.SCHOOL_MENTOR, Role.ENTERPRISE_MENTOR)
  @ApiOperation({ summary: '按项目统计：成果产出数、验收通过率、学分折算率' })
  getProjectStatistics(
    @Query('enterpriseId') enterpriseId?: string,
    @Query('microMajorId') microMajorId?: string,
  ) {
    return this.statisticsService.getProjectStatistics(
      undefined,
      enterpriseId,
      microMajorId,
    );
  }

  @Get('projects/:id')
  @Roles(Role.ADMIN, Role.SCHOOL_MENTOR, Role.ENTERPRISE_MENTOR)
  @ApiOperation({ summary: '获取指定项目的成果统计详情' })
  getProjectStatisticsById(@Param('id') id: string) {
    return this.statisticsService.getProjectStatisticsById(id);
  }
}
