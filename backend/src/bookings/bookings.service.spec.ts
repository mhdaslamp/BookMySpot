import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { BookingStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { BookingsService } from './bookings.service';

describe('BookingsService', () => {
  let service: BookingsService;

  const mockTx = {
    $queryRaw: jest.fn(),
    event: {
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    booking: {
      create: jest.fn(),
      findUnique: jest.fn(),
      updateMany: jest.fn(),
    },
  };

  const mockPrisma = {
    $transaction: jest.fn((cb: (tx: typeof mockTx) => Promise<unknown>) =>
      cb(mockTx),
    ),
    booking: {
      findMany: jest.fn(),
    },
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BookingsService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<BookingsService>(BookingsService);
  });

  describe('book', () => {
    it('throws NotFoundException when event does not exist', async () => {
      mockTx.$queryRaw.mockResolvedValue([]);
      mockTx.event.findUnique.mockResolvedValue(null);

      await expect(
        service.book('user-1', 'evt-missing', { tickets: 2 }),
      ).rejects.toThrow(NotFoundException);
    });

    it('throws BadRequestException when event has already started', async () => {
      mockTx.$queryRaw.mockResolvedValue([]);
      mockTx.event.findUnique.mockResolvedValue({
        id: 'evt-1',
        dateTime: new Date(Date.now() - 60000),
        seatsAvailable: 10,
      });

      await expect(
        service.book('user-1', 'evt-1', { tickets: 2 }),
      ).rejects.toThrow(BadRequestException);
    });

    it('throws ConflictException when seats are insufficient', async () => {
      mockTx.$queryRaw.mockResolvedValue([]);
      mockTx.event.findUnique.mockResolvedValue({
        id: 'evt-1',
        dateTime: new Date(Date.now() + 60000),
        seatsAvailable: 1,
      });

      await expect(
        service.book('user-1', 'evt-1', { tickets: 2 }),
      ).rejects.toThrow(ConflictException);
    });

    it('creates booking with exact Decimal ticketPriceAtBooking and totalPrice', async () => {
      mockTx.$queryRaw.mockResolvedValue([
        { ticketPrice: new Prisma.Decimal('19.99') },
      ]);
      mockTx.booking.create.mockImplementation(async ({ data }) => ({
        id: 'bkg-1',
        ...data,
      }));

      const result = await service.book('user-1', 'evt-1', { tickets: 3 });

      expect(result.ticketPriceAtBooking.toString()).toBe('19.99');
      expect(result.totalPrice.toString()).toBe('59.97');
      expect(result.status).toBe(BookingStatus.confirmed);
    });
  });

  describe('findMyBookings', () => {
    it('returns bookings for user ordered by bookedAt desc', async () => {
      mockPrisma.booking.findMany.mockResolvedValue([]);
      await service.findMyBookings('user-1');

      expect(mockPrisma.booking.findMany).toHaveBeenCalledWith({
        where: { userId: 'user-1' },
        include: { event: true },
        orderBy: { bookedAt: 'desc' },
      });
    });
  });

  describe('cancel', () => {
    it('throws ForbiddenException when non-owner tries to cancel', async () => {
      mockTx.booking.findUnique.mockResolvedValue({
        id: 'bkg-1',
        userId: 'owner-1',
        status: BookingStatus.confirmed,
        event: { dateTime: new Date(Date.now() + 60000) },
      });

      await expect(service.cancel('other-user', 'bkg-1')).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('throws ConflictException on double cancellation and does not restore seats', async () => {
      mockTx.booking.findUnique.mockResolvedValue({
        id: 'bkg-1',
        userId: 'user-1',
        eventId: 'evt-1',
        tickets: 2,
        status: BookingStatus.cancelled,
        event: { dateTime: new Date(Date.now() + 60000) },
      });
      mockTx.booking.updateMany.mockResolvedValue({ count: 0 });

      await expect(service.cancel('user-1', 'bkg-1')).rejects.toThrow(
        ConflictException,
      );
      expect(mockTx.event.update).not.toHaveBeenCalled();
    });
  });
});
