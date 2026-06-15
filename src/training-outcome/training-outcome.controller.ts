import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  Query,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { TrainingOutcomeService } from './training-outcome.service';
import {
  CreateTrainingOutcomeDto,
  UpdateTrainingOutcomeDto,
  ReviewOutcomeDto,
  GenerateAppraisalDto,
} from './dto/training-outcome.dto';
import { Roles } from '../common/decorators/roles.decorator';
import { RolesGuard } from '../common/guards/roles.guard';
import { GetUser } from '../common/decorators/get-user.decorator';
import { Role } from '../common/enums';

@ApiTags('实训成果与学分认定')
@Controller('training-outcomes')
@UseGuards(AuthGuard('jwt'), RolesGuard)
export class TrainingOutcomeController {
  constructor(
    private readonly trainingOutcomeService: TrainingOutcomeService,
  ) {}

  @Post()
  @Roles(Role.ADMIN, Role.STUDENT)
  @ApiOperation({ summary: '提交实训成果' })
  create(@Body() dto: CreateTrainingOutcomeDto, @GetUser() user: any) {
    return this.trainingOutcomeService.create(dto, user);
  }

  @Get()
  @ApiOperation({ summary: '获取实训成果列表（可按项目/学生/状态筛选）' })
  findAll(
    @Query('projectId') projectId?: string,
    @Query('studentId') studentId?: string,
    @Query('reviewStatus') reviewStatus?: string,
  ) {
    return this.trainingOutcomeService.findAll(
      projectId,
      studentId,
      reviewStatus,
    );
  }

  @Get('my')
  @Roles(Role.STUDENT)
  @ApiOperation({ summary: '获取我提交的实训成果' })
  getMyOutcomes(@GetUser() user: any) {
    return this.trainingOutcomeService.getMyOutcomes(user);
  }

  @Get('project/:projectId')
  @ApiOperation({ summary: '获取指定项目的全部实训成果' })
  getOutcomesByProject(@Param('projectId') projectId: string) {
    return this.trainingOutcomeService.getOutcomesByProject(projectId);
  }

  @Get(':id')
  @ApiOperation({ summary: '获取实训成果详情' })
  findOne(@Param('id') id: string) {
    return this.trainingOutcomeService.findOne(id);
  }

  @Patch(':id')
  @Roles(Role.ADMIN, Role.STUDENT)
  @ApiOperation({ summary: '修改实训成果（仅限未验收）' })
  update(
    @Param('id') id: string,
    @Body() dto: UpdateTrainingOutcomeDto,
    @GetUser() user: any,
  ) {
    return this.trainingOutcomeService.update(id, dto, user);
  }

  @Delete(':id')
  @Roles(Role.ADMIN, Role.STUDENT)
  @ApiOperation({ summary: '删除实训成果（仅限未验收）' })
  remove(@Param('id') id: string, @GetUser() user: any) {
    return this.trainingOutcomeService.remove(id, user);
  }

  @Post(':id/review/school')
  @Roles(Role.ADMIN, Role.SCHOOL_MENTOR)
  @ApiOperation({ summary: '校内导师验收评审' })
  reviewBySchool(
    @Param('id') id: string,
    @Body() dto: ReviewOutcomeDto,
    @GetUser() user: any,
  ) {
    return this.trainingOutcomeService.reviewBySchoolMentor(id, dto, user);
  }

  @Post(':id/review/enterprise')
  @Roles(Role.ADMIN, Role.ENTERPRISE_MENTOR)
  @ApiOperation({ summary: '企业导师验收评审' })
  reviewByEnterprise(
    @Param('id') id: string,
    @Body() dto: ReviewOutcomeDto,
    @GetUser() user: any,
  ) {
    return this.trainingOutcomeService.reviewByEnterpriseMentor(id, dto, user);
  }

  @Post('appraisals/generate')
  @Roles(Role.ADMIN, Role.SCHOOL_MENTOR, Role.ENTERPRISE_MENTOR)
  @ApiOperation({ summary: '生成项目校企联合实训鉴定' })
  generateAppraisal(@Body() dto: GenerateAppraisalDto, @GetUser() user: any) {
    return this.trainingOutcomeService.generateAppraisal(dto.projectId, user);
  }

  @Get('appraisals')
  @ApiOperation({ summary: '获取实训鉴定列表' })
  getAppraisals(
    @Query('projectId') projectId?: string,
    @Query('studentId') studentId?: string,
  ) {
    return this.trainingOutcomeService.getAppraisals(projectId, studentId);
  }

  @Get('appraisals/my')
  @Roles(Role.STUDENT)
  @ApiOperation({ summary: '获取我的实训鉴定' })
  getMyAppraisal(@GetUser() user: any) {
    return this.trainingOutcomeService.getMyAppraisal(user);
  }

  @Get('appraisals/:id')
  @ApiOperation({ summary: '获取实训鉴定详情' })
  getOneAppraisal(@Param('id') id: string) {
    return this.trainingOutcomeService.getOneAppraisal(id);
  }
}
