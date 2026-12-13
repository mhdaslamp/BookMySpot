import { INestApplication, ValidationPipe } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import { Role } from '@prisma/client';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Events API (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let jwtService: JwtService;
  let adminToken: string;
  let userToken: string;
  let testUserId: string;
  const createdEventIds: string[] = [];

  const futureDate = (days: number) =>
    new Date(Date.now() + days * 86400000).toISOString();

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

    const user = await prisma.user.create({
      data: {
        name: 'Event Test User',
        email: `evt.user.${Date.now()}@example.com`,
        passwordHash: 'hash',
        role: Role.USER,
      },
    });
    testUserId = user.id;

    userToken = await jwtService.signAsync({
      sub: user.id,
      email: user.email,
      role: Role.USER,
    });
    adminToken = await jwtService.signAsync({
      sub: 'admin-test-id',
      email: 'admin@bookmyspot.local',
      role: Role.ADMIN,
    });
  });

  afterAll(async () => {
    await prisma.booking.deleteMany({ where: { userId: testUserId } });
    if (createdEventIds.length > 0) {
      await prisma.event.deleteMany({
        where: { id: { in: createdEventIds } },
      });
    }
    await prisma.user.deleteMany({ where: { id: testUserId } });
    await app.close();
  });

  it('rejects unauthenticated GET /api/events with 401', async () => {
    await request(app.getHttpServer()).get('/api/events').expect(401);
  });

  it('allows ADMIN to create event, normalizes eventCode, and rejects USER with 403', async () => {
    const code = `EVT-${Date.now()}`;

    await request(app.getHttpServer())
      .post('/api/events')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        eventCode: code,
        name: 'User Attempt',
        venue: 'Hall',
        category: 'concert',
        dateTime: futureDate(5),
        ticketPrice: 25,
        seatsAvailable: 50,
      })
      .expect(403);

    const res = await request(app.getHttpServer())
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: `  ${code.toLowerCase()} `,
        name: 'Tech Summit',
        venue: 'Grand Hall',
        category: 'conference',
        dateTime: futureDate(5),
        ticketPrice: 99.5,
        seatsAvailable: 100,
      })
      .expect(201);

    createdEventIds.push(res.body.id);
    expect(res.body.eventCode).toBe(code);
  });

  it('rejects duplicate eventCode with 409 and invalid inputs with 400', async () => {
    const code = `DUP-${Date.now()}`;
    const created = await request(app.getHttpServer())
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: code,
        name: 'Jazz Night',
        venue: 'Blue Note',
        category: 'concert',
        dateTime: futureDate(3),
        ticketPrice: 0,
        seatsAvailable: 0,
      })
      .expect(201);
    createdEventIds.push(created.body.id);

    await request(app.getHttpServer())
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: ` ${code.toLowerCase()} `,
        name: 'Jazz Night 2',
        venue: 'Blue Note',
        category: 'concert',
        dateTime: futureDate(4),
        ticketPrice: 10,
        seatsAvailable: 10,
      })
      .expect(409);

    await request(app.getHttpServer())
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: '',
        name: '',
        ticketPrice: -5,
        seatsAvailable: -1,
      })
      .expect(400);
  });

  it('lists upcoming events (including sold-out) and searches with AND filters', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/events')
      .set('Authorization', `Bearer ${userToken}`)
      .expect(200);

    expect(Array.isArray(res.body)).toBe(true);

    const searchRes = await request(app.getHttpServer())
      .get('/api/events/search?name=tech&category=conference&minPrice=50&maxPrice=150')
      .set('Authorization', `Bearer ${userToken}`)
      .expect(200);

    expect(searchRes.body.some((e: { name: string }) => e.name === 'Tech Summit')).toBe(
      true,
    );
  });

  it('allows ADMIN to update event and add seats, and blocks USER', async () => {
    const eventId = createdEventIds[0];

    await request(app.getHttpServer())
      .put(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: `UPD-${Date.now()}`,
        name: 'Tech Summit Updated',
        venue: 'Grand Hall B',
        category: 'conference',
        dateTime: futureDate(6),
        ticketPrice: 120,
      })
      .expect(200);

    const seatsRes = await request(app.getHttpServer())
      .post(`/api/events/${eventId}/add-seats`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 25 })
      .expect(200);

    expect(seatsRes.body.seatsAvailable).toBe(125);

    await request(app.getHttpServer())
      .post(`/api/events/${eventId}/add-seats`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ seats: 10 })
      .expect(403);
  });

  it('returns 409 when deleting an event with bookings, and deletes unbooked event', async () => {
    const bookedEvent = await prisma.event.create({
      data: {
        eventCode: `BKD-${Date.now()}`,
        name: 'Booked Event',
        venue: 'Hall',
        category: 'sports',
        dateTime: new Date(Date.now() + 86400000),
        ticketPrice: 30,
        seatsAvailable: 10,
      },
    });
    createdEventIds.push(bookedEvent.id);

    await prisma.booking.create({
      data: {
        userId: testUserId,
        eventId: bookedEvent.id,
        tickets: 1,
        ticketPriceAtBooking: 30,
        totalPrice: 30,
      },
    });

    await request(app.getHttpServer())
      .delete(`/api/events/${bookedEvent.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(409);

    const unbookedEvent = await prisma.event.create({
      data: {
        eventCode: `DEL-${Date.now()}`,
        name: 'Deletable Event',
        venue: 'Hall',
        category: 'theatre',
        dateTime: new Date(Date.now() + 86400000),
        ticketPrice: 20,
        seatsAvailable: 10,
      },
    });

    await request(app.getHttpServer())
      .delete(`/api/events/${unbookedEvent.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
  });
});
