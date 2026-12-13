import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

describe('POST /api/auth/login (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const email = `login.test.${Date.now()}@example.com`;
  const password = 'Password123!';

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();

    prisma = app.get(PrismaService);

    await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({ name: 'Login User', email, password })
      .expect(201);
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { email } });
    await app.close();
  });

  it('logs in with valid credentials (and normalized email) -> 200 + signed JWT without passwordHash', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: `  ${email.toUpperCase()} `, password })
      .expect(200);

    expect(typeof res.body.accessToken).toBe('string');
    expect(res.body.accessToken.split('.')).toHaveLength(3);
    expect(res.body.user).toMatchObject({
      email,
      name: 'Login User',
      role: 'USER',
    });
    expect(res.body.user).not.toHaveProperty('passwordHash');
  });

  it('rejects unknown email -> 401', async () => {
    await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'nobody@example.com', password })
      .expect(401);
  });

  it('rejects wrong password -> 401', async () => {
    await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email, password: 'WrongPassword!' })
      .expect(401);
  });

  it('rejects missing or invalid inputs -> 400', async () => {
    await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'not-an-email', password: '' })
      .expect(400);
  });
});
