import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

describe('POST /api/auth/register (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const createdEmails: string[] = [];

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
  });

  afterAll(async () => {
    if (createdEmails.length > 0) {
      await prisma.user.deleteMany({
        where: { email: { in: createdEmails } },
      });
    }
    await app.close();
  });

  it('registers a user, normalizes email, assigns USER role, and omits passwordHash', async () => {
    const email = `reg.test.${Date.now()}@example.com`;
    createdEmails.push(email);

    const res = await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        name: 'Test User',
        email: `  ${email.toUpperCase()}  `,
        password: 'Password123!',
      })
      .expect(201);

    expect(res.body).toMatchObject({
      name: 'Test User',
      email,
      role: 'USER',
    });
    expect(res.body.id).toBeDefined();
    expect(res.body).not.toHaveProperty('passwordHash');
  });

  it('rejects duplicate email even with different casing/whitespace', async () => {
    const email = `dup.test.${Date.now()}@example.com`;
    createdEmails.push(email);

    await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({ name: 'First', email, password: 'Password123!' })
      .expect(201);

    await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        name: 'Second',
        email: `  ${email.toUpperCase()} `,
        password: 'Password123!',
      })
      .expect(409);
  });

  it('rejects attempts to pass role: ADMIN during registration', async () => {
    const email = `admin.attempt.${Date.now()}@example.com`;
    createdEmails.push(email);

    await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        name: 'Sneaky',
        email,
        password: 'Password123!',
        role: 'ADMIN',
      })
      .expect(400);
  });

  it('rejects invalid email, missing name, and short password', async () => {
    await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({ name: '', email: 'not-an-email', password: '123' })
      .expect(400);
  });
});
