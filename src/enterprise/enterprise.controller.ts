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
import { EnterpriseService } from './enterprise.service';
import { CreateEnterpriseDto, UpdateEnterpriseDto } from './dto/enterprise.dto';
import { GetUser } from '../common/decorators/get-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { RolesGuard } from '../common/guards/roles.guard';
import { Role } from '../common/enums';

@ApiTags('企业管理')
@Controller('enterprises')
@UseGuards(AuthGuard('jwt'), RolesGuard)
export class EnterpriseController {
  constructor(private readonly enterpriseService: EnterpriseService) {}

  @Post()
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: '创建企业' })
  create(@Body() dto: CreateEnterpriseDto, @GetUser() user: any) {
    return this.enterpriseService.create(dto, user.id);
  }

  @Get()
  @ApiOperation({ summary: '获取企业列表' })
  findAll() {
    return this.enterpriseService.findAll();
  }

  @Get(':id')
  @ApiOperation({ summary: '获取企业详情' })
  findOne(@Param('id') id: string) {
    return this.enterpriseService.findOne(id);
  }

  @Patch(':id')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: '更新企业信息' })
  update(@Param('id') id: string, @Body() dto: UpdateEnterpriseDto) {
    return this.enterpriseService.update(id, dto);
  }

  @Delete(':id')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: '删除企业' })
  remove(@Param('id') id: string) {
    return this.enterpriseService.remove(id);
  }
}
