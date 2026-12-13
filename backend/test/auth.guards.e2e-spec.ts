import { Controller, Get, INestApplication, Req, UseGuards } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import { Role } from '@prisma/client';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { Roles } from '../src/common/decorators/roles.decorator';
import { JwtAuthGuard } from '../src/common/guards/jwt-auth.guard';
import { RolesGuard } from '../src/common/guards/roles.guard';

@Controller('test-guards')
class TestGuardsController {
  @UseGuards(JwtAuthGuard)
  @Get('protected')
  getProtected(@Req() req: { user: unknown }) {
    return { user: req.user };
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  @Get('admin')
  getAdmin() {
    return { ok: true };
  }
}

describe('JWT & Role Guards (e2e)', () => {
  let app: INestApplication;
  let jwtService: JwtService;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [TestGuardsController],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api');
    await app.init();

    jwtService = app.get(JwtService);
  });

  afterAll(async () => {
    await app.close();
  });

  it('rejects missing JWT with 401', async () => {
    await request(app.getHttpServer())
      .get('/api/test-guards/protected')
      .expect(401);
  });

  it('rejects invalid JWT with 401', async () => {
    await request(app.getHttpServer())
      .get('/api/test-guards/protected')
      .set('Authorization', 'Bearer invalid.jwt.token')
      .expect(401);
  });

  it('rejects expired JWT with 401', async () => {
    const expiredToken = await jwtService.signAsync(
      { sub: 'u1', email: 'u1@example.com', role: Role.USER },
      { expiresIn: '-10s' },
    );

    await request(app.getHttpServer())
      .get('/api/test-guards/protected')
      .set('Authorization', `Bearer ${expiredToken}`)
      .expect(401);
  });

  it('allows valid JWT on protected route and attaches user', async () => {
    const token = await jwtService.signAsync({
      sub: 'u1',
      email: 'u1@example.com',
      role: Role.USER,
    });

    const res = await request(app.getHttpServer())
      .get('/api/test-guards/protected')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(res.body.user).toMatchObject({
      sub: 'u1',
      email: 'u1@example.com',
      role: Role.USER,
    });
  });

  it('rejects USER accessing ADMIN endpoint with 403', async () => {
    const userToken = await jwtService.signAsync({
      sub: 'u1',
      email: 'u1@example.com',
      role: Role.USER,
    });

    await request(app.getHttpServer())
      .get('/api/test-guards/admin')
      .set('Authorization', `Bearer ${userToken}`)
      .expect(403);
  });

  it('allows ADMIN accessing ADMIN endpoint', async () => {
    const adminToken = await jwtService.signAsync({
      sub: 'a1',
      email: 'admin@example.com',
      role: Role.ADMIN,
    });

    await request(app.getHttpServer())
      .get('/api/test-guards/admin')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
  });

  it('keeps public auth login/register accessible without JWT', async () => {
    await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'nobody@example.com', password: 'Password123!' })
      .expect(401);
  });
});
