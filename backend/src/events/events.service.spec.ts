import { BadRequestException, ConflictException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { EventsService } from './events.service';

describe('EventsService', () => {
  let service: EventsService;
  const mockPrisma = {
    event: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    booking: {
      count: jest.fn(),
    },
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EventsService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<EventsService>(EventsService);
  });

  it('creates an event with trimmed uppercase eventCode', async () => {
    mockPrisma.event.findUnique.mockResolvedValue(null);
    mockPrisma.event.create.mockImplementation(async ({ data }) => ({
      id: 'evt-1',
      ...data,
    }));

    const result = await service.create({
      eventCode: '  evt-100 ',
      name: 'Rock Night',
      venue: 'Main Arena',
      category: 'concert',
      dateTime: new Date(Date.now() + 86400000).toISOString(),
      ticketPrice: 50,
      seatsAvailable: 100,
    });

    expect(mockPrisma.event.findUnique).toHaveBeenCalledWith({
      where: { eventCode: 'EVT-100' },
    });
    expect(result.eventCode).toBe('EVT-100');
  });

  it('throws ConflictException when creating duplicate eventCode', async () => {
    mockPrisma.event.findUnique.mockResolvedValue({ id: 'evt-1' });

    await expect(
      service.create({
        eventCode: 'evt-100',
        name: 'Dup',
        venue: 'Arena',
        category: 'concert',
        dateTime: new Date(Date.now() + 86400000).toISOString(),
        ticketPrice: 20,
        seatsAvailable: 10,
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('throws BadRequestException on invalid search price range', async () => {
    await expect(
      service.search({ minPrice: 100, maxPrice: 50 }),
    ).rejects.toThrow(BadRequestException);
  });

  it('throws ConflictException when deleting an event with bookings', async () => {
    mockPrisma.event.findUnique.mockResolvedValue({ id: 'evt-1' });
    mockPrisma.booking.count.mockResolvedValue(1);

    await expect(service.remove('evt-1')).rejects.toThrow(ConflictException);
    expect(mockPrisma.event.delete).not.toHaveBeenCalled();
  });

  it('throws BadRequestException when adding seats to a past event', async () => {
    mockPrisma.event.findUnique.mockResolvedValue({
      id: 'evt-1',
      dateTime: new Date(Date.now() - 60000),
    });

    await expect(service.addSeats('evt-1', { seats: 10 })).rejects.toThrow(
      BadRequestException,
    );
  });
});
