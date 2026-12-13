import { PrismaClient, Role } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main(): Promise<void> {
  const rawEmail = process.env.ADMIN_SEED_EMAIL ?? 'admin@bookmyspot.local';
  const email = rawEmail.trim().toLowerCase();
  const password = process.env.ADMIN_SEED_PASSWORD ?? 'ChangeMe123!';
  const name = process.env.ADMIN_SEED_NAME ?? 'BookMySpot Admin';

  const passwordHash = await bcrypt.hash(password, 10);

  await prisma.user.upsert({
    where: { email },
    update: {},
    create: {
      name,
      email,
      passwordHash,
      role: Role.ADMIN,
    },
  });

  const sampleEvents = [
    {
      eventCode: 'EVT-SYNC',
      name: 'SYNC Sundays — Live DJ Night',
      venue: 'SYNC Club, V Hotel, Dubai',
      category: 'shows',
      dateTime: new Date('2027-08-23T20:00:00.000Z'),
      ticketPrice: '45.00',
      seatsAvailable: 120,
    },
    {
      eventCode: 'EVT-REDROOM',
      name: 'The Red Room: Boiler Room Edition',
      venue: 'The LaLiT, Chandigarh',
      category: 'shows',
      dateTime: new Date('2027-07-18T18:30:00.000Z'),
      ticketPrice: '35.00',
      seatsAvailable: 150,
    },
    {
      eventCode: 'EVT-EMBER',
      name: 'Ember Live — No Excuses Tour',
      venue: 'Outwrld Arena, Mumbai',
      category: 'concert',
      dateTime: new Date('2027-09-15T19:00:00.000Z'),
      ticketPrice: '55.00',
      seatsAvailable: 200,
    },
    {
      eventCode: 'EVT-KOTA',
      name: 'Kota Magazine Live Band Night',
      venue: 'Stella Rooftop, Akash Mall, Kota',
      category: 'concert',
      dateTime: new Date('2027-07-23T19:00:00.000Z'),
      ticketPrice: '25.00',
      seatsAvailable: 80,
    },
    {
      eventCode: 'EVT-SUFI',
      name: 'Zakir-e-Raat: Biggest Sufi Night',
      venue: 'Tantrumss, Hinjewadi, Pune',
      category: 'concert',
      dateTime: new Date('2027-09-06T20:00:00.000Z'),
      ticketPrice: '40.00',
      seatsAvailable: 140,
    },
    {
      eventCode: 'EVT-SEMINAR',
      name: 'People Build Progress — Business Seminar',
      venue: 'Civic Center, Abuja',
      category: 'conference',
      dateTime: new Date('2027-04-24T09:00:00.000Z'),
      ticketPrice: '75.00',
      seatsAvailable: 250,
    },
    {
      eventCode: 'EVT-PIXORA',
      name: 'Pixora: Powered By Talent Summit',
      venue: 'Pixora Convention Hall, Bengaluru',
      category: 'conference',
      dateTime: new Date('2027-05-12T10:00:00.000Z'),
      ticketPrice: '60.00',
      seatsAvailable: 180,
    },
    {
      eventCode: 'EVT-TEATRO',
      name: 'Clase de Teatro — Nitya Stage',
      venue: 'Primer Teniente Manzotti 101, Manzanares',
      category: 'theatre',
      dateTime: new Date('2027-06-11T17:00:00.000Z'),
      ticketPrice: '20.00',
      seatsAvailable: 90,
    },
    {
      eventCode: 'EVT-TWOKIND',
      name: 'Two of a Kind — Mind, Moves & Magic',
      venue: 'Grand Illusion Theatre, London',
      category: 'shows',
      dateTime: new Date('2027-08-05T19:30:00.000Z'),
      ticketPrice: '50.00',
      seatsAvailable: 110,
    },
    {
      eventCode: 'EVT-PADEL',
      name: 'Estrella Damm Master Final',
      venue: 'Madrid Arena, Madrid',
      category: 'sports',
      dateTime: new Date('2027-12-13T16:00:00.000Z'),
      ticketPrice: '65.00',
      seatsAvailable: 300,
    },
    {
      eventCode: 'EVT-SQUASH',
      name: 'Squash World Tour of Champions',
      venue: 'Beseha International Arena, Cairo',
      category: 'sports',
      dateTime: new Date('2027-11-20T15:00:00.000Z'),
      ticketPrice: '55.00',
      seatsAvailable: 220,
    },
  ];

  for (const ev of sampleEvents) {
    await prisma.event.upsert({
      where: { eventCode: ev.eventCode },
      update: {},
      create: ev,
    });
  }
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
