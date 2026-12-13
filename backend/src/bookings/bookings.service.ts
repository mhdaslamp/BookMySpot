import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { BookingStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { BookTicketsDto } from './dto/book-tickets.dto';

@Injectable()
export class BookingsService {
  constructor(private readonly prisma: PrismaService) {}

  async book(userId: string, eventId: string, dto: BookTicketsDto) {
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.$queryRaw<
        Array<{ ticketPrice: Prisma.Decimal }>
      >`
        UPDATE "Event"
        SET "seatsAvailable" = "seatsAvailable" - ${dto.tickets}
        WHERE "id" = ${eventId}
          AND "seatsAvailable" >= ${dto.tickets}
          AND "dateTime" > NOW()
        RETURNING "ticketPrice"
      `;

      if (updated.length === 0) {
        const event = await tx.event.findUnique({ where: { id: eventId } });
        if (!event) {
          throw new NotFoundException('Event not found');
        }
        if (event.dateTime <= new Date()) {
          throw new BadRequestException('Cannot book a past or started event');
        }
        throw new ConflictException('Insufficient seats available');
      }

      const ticketPriceAtBooking = new Prisma.Decimal(
        updated[0].ticketPrice.toString(),
      );
      const totalPrice = ticketPriceAtBooking.mul(dto.tickets);

      return tx.booking.create({
        data: {
          userId,
          eventId,
          tickets: dto.tickets,
          ticketPriceAtBooking,
          totalPrice,
          status: BookingStatus.confirmed,
        },
      });
    });
  }

  async findMyBookings(userId: string) {
    return this.prisma.booking.findMany({
      where: { userId },
      include: { event: true },
      orderBy: { bookedAt: 'desc' },
    });
  }

  async cancel(userId: string, bookingId: string) {
    return this.prisma.$transaction(async (tx) => {
      const booking = await tx.booking.findUnique({
        where: { id: bookingId },
        include: { event: true },
      });

      if (!booking) {
        throw new NotFoundException('Booking not found');
      }

      if (booking.userId !== userId) {
        throw new ForbiddenException('You can only cancel your own bookings');
      }

      if (booking.event.dateTime <= new Date()) {
        throw new BadRequestException(
          'Cannot cancel a booking after the event has started',
        );
      }

      const updated = await tx.booking.updateMany({
        where: {
          id: bookingId,
          status: BookingStatus.confirmed,
        },
        data: { status: BookingStatus.cancelled },
      });

      if (updated.count === 0) {
        throw new ConflictException('Booking is already cancelled');
      }

      await tx.event.update({
        where: { id: booking.eventId },
        data: { seatsAvailable: { increment: booking.tickets } },
      });

      return {
        ...booking,
        status: BookingStatus.cancelled,
      };
    });
  }
}
