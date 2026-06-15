import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { TrainingPositionService } from './training-position.service';
import {
  CreateTrainingPositionDto,
  UpdateTrainingPositionDto,
  ApplyPositionDto,
  ProcessApplicationDto,
  WithdrawApplicationDto,
} from './dto/training-position.dto';
import { Roles } from '../common/decorators/roles.decorator';
import { RolesGuard } from '../common/guards/roles.guard';
import { GetUser } from '../common/decorators/get-user.decorator';
import { Role } from '../common/enums';

@ApiTags('实训岗位管理')
@Controller('training-positions')
@UseGuards(AuthGuard('jwt'), RolesGuard)
export class TrainingPositionController {
  constructor(
    private readonly trainingPositionService: TrainingPositionService,
  ) {}

  @Post()
  @Roles(Role.ADMIN, Role.ENTERPRISE_MENTOR)
  @ApiOperation({ summary: '发布实训岗位' })
  create(@Body() dto: CreateTrainingPositionDto) {
    return this.trainingPositionService.create(dto);
  }

  @Get()
  @ApiOperation({ summary: '获取实训岗位列表' })
  findAll() {
    return this.trainingPositionService.findAll();
  }

  @Get('my-applications')
  @Roles(Role.STUDENT)
  @ApiOperation({ summary: '获取我的申请记录' })
  getMyApplications(@GetUser() user: any) {
    return this.trainingPositionService.getMyApplications(user);
  }

  @Get(':id')
  @ApiOperation({ summary: '获取实训岗位详情' })
  findOne(@Param('id') id: string) {
    return this.trainingPositionService.findOne(id);
  }

  @Get(':id/applications')
  @Roles(Role.ADMIN, Role.ENTERPRISE_MENTOR)
  @ApiOperation({ summary: '获取岗位的申请列表' })
  getApplicationsByPosition(@Param('id') id: string) {
    return this.trainingPositionService.getApplicationsByPosition(id);
  }

  @Patch(':id')
  @Roles(Role.ADMIN, Role.ENTERPRISE_MENTOR)
  @ApiOperation({ summary: '更新实训岗位信息' })
  update(@Param('id') id: string, @Body() dto: UpdateTrainingPositionDto) {
    return this.trainingPositionService.update(id, dto);
  }

  @Delete(':id')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: '删除实训岗位' })
  remove(@Param('id') id: string) {
    return this.trainingPositionService.remove(id);
  }

  @Post('apply')
  @Roles(Role.STUDENT)
  @ApiOperation({ summary: '学生申请实训岗位' })
  apply(@Body() dto: ApplyPositionDto, @GetUser() user: any) {
    return this.trainingPositionService.apply(dto, user);
  }

  @Post('applications/:id/process')
  @Roles(Role.ADMIN, Role.ENTERPRISE_MENTOR)
  @ApiOperation({ summary: '处理申请（录取/拒绝）' })
  processApplication(
    @Param('id') id: string,
    @Body() dto: ProcessApplicationDto,
    @GetUser() user: any,
  ) {
    return this.trainingPositionService.processApplication(id, dto, user);
  }

  @Post('applications/:id/withdraw')
  @Roles(Role.STUDENT)
  @ApiOperation({ summary: '学生撤销申请/退岗' })
  withdrawApplication(
    @Param('id') id: string,
    @Body() dto: WithdrawApplicationDto,
    @GetUser() user: any,
  ) {
    return this.trainingPositionService.withdrawApplication(id, dto, user);
  }
}
