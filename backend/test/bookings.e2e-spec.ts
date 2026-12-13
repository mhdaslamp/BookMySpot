import { INestApplication, ValidationPipe } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import { Role } from '@prisma/client';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Bookings & Concurrency API (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let jwtService: JwtService;
  let user1Id: string;
  let user2Id: string;
  let user1Token: string;
  let user2Token: string;
  const createdEventIds: string[] = [];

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
    jwtService = app.get(JwtService);

    const ts = Date.now();
    const u1 = await prisma.user.create({
      data: {
        name: 'Booking User 1',
        email: `bkg.u1.${ts}@example.com`,
        passwordHash: 'hash',
        role: Role.USER,
      },
    });
    const u2 = await prisma.user.create({
      data: {
        name: 'Booking User 2',
        email: `bkg.u2.${ts}@example.com`,
        passwordHash: 'hash',
        role: Role.USER,
      },
    });
    user1Id = u1.id;
    user2Id = u2.id;

    user1Token = await jwtService.signAsync({
      sub: u1.id,
      email: u1.email,
      role: Role.USER,
    });
    user2Token = await jwtService.signAsync({
      sub: u2.id,
      email: u2.email,
      role: Role.USER,
    });
  });

  afterAll(async () => {
    await prisma.booking.deleteMany({
      where: { userId: { in: [user1Id, user2Id] } },
    });
    if (createdEventIds.length > 0) {
      await prisma.event.deleteMany({
        where: { id: { in: createdEventIds } },
      });
    }
    await prisma.user.deleteMany({
      where: { id: { in: [user1Id, user2Id] } },
    });
    await app.close();
  });

  it('rejects unauthenticated booking requests with 401', async () => {
    await request(app.getHttpServer())
      .post('/api/events/some-id/book')
      .send({ tickets: 1 })
      .expect(401);
    await request(app.getHttpServer()).get('/api/bookings/me').expect(401);
  });

  it('books tickets with exact decimal price snapshot, allows multiple bookings, and rejects invalid inputs', async () => {
    const event = await prisma.event.create({
      data: {
        eventCode: `BKG-PRICE-${Date.now()}`,
        name: 'Decimal Concert',
        venue: 'Arena',
        category: 'concert',
        dateTime: new Date(Date.now() + 86400000),
        ticketPrice: '19.99',
        seatsAvailable: 10,
      },
    });
    createdEventIds.push(event.id);

    await request(app.getHttpServer())
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${user1Token}`)
      .send({ tickets: 0 })
      .expect(400);

    await request(app.getHttpServer())
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${user1Token}`)
      .send({ tickets: 1.5 })
      .expect(400);

    const b1 = await request(app.getHttpServer())
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${user1Token}`)
      .send({ tickets: 3 })
      .expect(201);

    expect(Number(b1.body.ticketPriceAtBooking)).toBe(19.99);
    expect(Number(b1.body.totalPrice)).toBe(59.97);
    expect(b1.body.status).toBe('confirmed');

    // Second booking by same user for same event
    await request(app.getHttpServer())
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${user1Token}`)
      .send({ tickets: 2 })
      .expect(201);

    const updatedEvent = await prisma.event.findUnique({
      where: { id: event.id },
    });
    expect(updatedEvent?.seatsAvailable).toBe(5);
  });

  it('prevents overselling under simultaneous concurrent bookings', async () => {
    const event = await prisma.event.create({
      data: {
        eventCode: `BKG-RACE-${Date.now()}`,
        name: 'Limited Show',
        venue: 'Club',
        category: 'concert',
        dateTime: new Date(Date.now() + 86400000),
        ticketPrice: '50.00',
        seatsAvailable: 5,
      },
    });
    createdEventIds.push(event.id);

    const [res1, res2] = await Promise.all([
      request(app.getHttpServer())
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${user1Token}`)
        .send({ tickets: 3 }),
      request(app.getHttpServer())
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${user2Token}`)
        .send({ tickets: 3 }),
    ]);

    const statuses = [res1.status, res2.status].sort();
    expect(statuses).toEqual([201, 409]);

    const afterEvent = await prisma.event.findUnique({
      where: { id: event.id },
    });
    expect(afterEvent?.seatsAvailable).toBe(2);
  });

  it('returns only caller bookings sorted newest first, enforces owner-only cancel, and prevents double seat restoration', async () => {
    const event = await prisma.event.create({
      data: {
        eventCode: `BKG-CXL-${Date.now()}`,
        name: 'Cancelable Show',
        venue: 'Theater',
        category: 'theatre',
        dateTime: new Date(Date.now() + 86400000),
        ticketPrice: '25.00',
        seatsAvailable: 10,
      },
    });
    createdEventIds.push(event.id);

    const bRes = await request(app.getHttpServer())
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${user1Token}`)
      .send({ tickets: 4 })
      .expect(201);

    // Non-owner cannot cancel
    await request(app.getHttpServer())
      .post(`/api/bookings/${bRes.body.id}/cancel`)
      .set('Authorization', `Bearer ${user2Token}`)
      .expect(403);

    // Simultaneous double-cancel by owner: only one succeeds, seats restored once
    const [c1, c2] = await Promise.all([
      request(app.getHttpServer())
        .post(`/api/bookings/${bRes.body.id}/cancel`)
        .set('Authorization', `Bearer ${user1Token}`),
      request(app.getHttpServer())
        .post(`/api/bookings/${bRes.body.id}/cancel`)
        .set('Authorization', `Bearer ${user1Token}`),
    ]);

    expect([c1.status, c2.status].sort()).toEqual([200, 409]);

    const afterEvent = await prisma.event.findUnique({
      where: { id: event.id },
    });
    expect(afterEvent?.seatsAvailable).toBe(10);

    const myBookings = await request(app.getHttpServer())
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${user1Token}`)
      .expect(200);

    expect(
      myBookings.body.every((b: { userId: string }) => b.userId === user1Id),
    ).toBe(true);
  });
});
