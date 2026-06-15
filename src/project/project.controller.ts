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
import { ProjectService } from './project.service';
import {
  CreateProjectDto,
  UpdateProjectDto,
  JoinProjectDto,
  LeaveProjectDto,
} from './dto/project.dto';
import { Roles } from '../common/decorators/roles.decorator';
import { RolesGuard } from '../common/guards/roles.guard';
import { GetUser } from '../common/decorators/get-user.decorator';
import { Role, ProjectStatus } from '../common/enums';

@ApiTags('项目管理')
@Controller('projects')
@UseGuards(AuthGuard('jwt'), RolesGuard)
export class ProjectController {
  constructor(private readonly projectService: ProjectService) {}

  @Post()
  @Roles(Role.ADMIN, Role.ENTERPRISE_MENTOR)
  @ApiOperation({ summary: '创建企业项目' })
  create(@Body() dto: CreateProjectDto) {
    return this.projectService.create(dto);
  }

  @Get()
  @ApiOperation({ summary: '获取项目列表' })
  findAll() {
    return this.projectService.findAll();
  }

  @Get('my')
  @Roles(Role.STUDENT)
  @ApiOperation({ summary: '获取我参与的项目' })
  getMyProjects(@GetUser() user: any) {
    return this.projectService.getMyProjects(user);
  }

  @Get(':id')
  @ApiOperation({ summary: '获取项目详情' })
  findOne(@Param('id') id: string) {
    return this.projectService.findOne(id);
  }

  @Patch(':id')
  @Roles(Role.ADMIN, Role.ENTERPRISE_MENTOR)
  @ApiOperation({ summary: '更新项目信息' })
  update(
    @Param('id') id: string,
    @Body() dto: UpdateProjectDto,
    @GetUser() user: any,
  ) {
    return this.projectService.update(id, dto, user);
  }

  @Post(':id/status')
  @Roles(Role.ADMIN, Role.ENTERPRISE_MENTOR)
  @ApiOperation({ summary: '更新项目状态' })
  updateStatus(
    @Param('id') id: string,
    @Body() body: { status: ProjectStatus },
    @GetUser() user: any,
  ) {
    return this.projectService.updateProjectStatus(id, body.status, user);
  }

  @Delete(':id')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: '删除项目' })
  remove(@Param('id') id: string) {
    return this.projectService.remove(id);
  }

  @Post('join')
  @Roles(Role.STUDENT)
  @ApiOperation({ summary: '学生申请加入项目组' })
  joinProject(@Body() dto: JoinProjectDto, @GetUser() user: any) {
    return this.projectService.joinProject(dto, user);
  }

  @Post('members/:id/leave')
  @Roles(Role.STUDENT)
  @ApiOperation({ summary: '学生退出项目组' })
  leaveProject(
    @Param('id') id: string,
    @Body() dto: LeaveProjectDto,
    @GetUser() user: any,
  ) {
    return this.projectService.leaveProject(id, user);
  }
}
