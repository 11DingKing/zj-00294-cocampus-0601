import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  app.enableCors();

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
    }),
  );

  const config = new DocumentBuilder()
    .setTitle('校企共建微专业管理系统')
    .setDescription(
      '"一个微专业配一个深度合作企业"的校企共建微专业后端管理系统',
    )
    .setVersion('1.0')
    .addBearerAuth()
    .build();
  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api', app, document);

  const port = process.env.PORT || 3000;
  console.log(`\n🚀 校企共建微专业管理系统启动成功!`);
  console.log(`📡 服务地址: http://localhost:${port}`);
  console.log(`📚 API文档: http://localhost:${port}/api`);
  console.log(`\n🔑 测试账号:`);
  console.log(`   管理员: admin / 123456`);
  console.log(`   校内导师: teacher1 / 123456`);
  console.log(`   企业导师: mentor1 / 123456 (字节跳动)`);
  console.log(`   学生: student1 / 123456\n`);

  await app.listen(port);
}
bootstrap();
