import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AddSeatsDto } from './dto/add-seats.dto';
import { CreateEventDto } from './dto/create-event.dto';
import { SearchEventsDto } from './dto/search-events.dto';
import { UpdateEventDto } from './dto/update-event.dto';

@Injectable()
export class EventsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateEventDto) {
    const eventCode = dto.eventCode.trim().toUpperCase();

    const existing = await this.prisma.event.findUnique({
      where: { eventCode },
    });
    if (existing) {
      throw new ConflictException('Event code already exists');
    }

    return this.prisma.event.create({
      data: {
        eventCode,
        name: dto.name.trim(),
        venue: dto.venue.trim(),
        category: dto.category.trim(),
        dateTime: new Date(dto.dateTime),
        ticketPrice: new Prisma.Decimal(dto.ticketPrice.toString()),
        seatsAvailable: dto.seatsAvailable,
      },
    });
  }

  async findUpcoming() {
    return this.prisma.event.findMany({
      where: {
        dateTime: { gt: new Date() },
      },
      orderBy: { dateTime: 'asc' },
    });
  }

  async search(query: SearchEventsDto) {
    if (
      query.minPrice !== undefined &&
      query.maxPrice !== undefined &&
      query.minPrice > query.maxPrice
    ) {
      throw new BadRequestException('minPrice cannot exceed maxPrice');
    }

    const startDate = query.startDate ? new Date(query.startDate) : undefined;
    const endDate = query.endDate ? new Date(query.endDate) : undefined;
    if (startDate && endDate && startDate > endDate) {
      throw new BadRequestException('startDate cannot be after endDate');
    }

    const now = new Date();
    const andConditions: Prisma.EventWhereInput[] = [{ dateTime: { gt: now } }];

    if (query.name) {
      andConditions.push({
        name: { contains: query.name.trim(), mode: 'insensitive' },
      });
    }
    if (query.venue) {
      andConditions.push({
        venue: { contains: query.venue.trim(), mode: 'insensitive' },
      });
    }
    if (query.category) {
      andConditions.push({
        category: { equals: query.category.trim(), mode: 'insensitive' },
      });
    }
    if (startDate) {
      andConditions.push({ dateTime: { gte: startDate } });
    }
    if (endDate) {
      andConditions.push({ dateTime: { lte: endDate } });
    }
    if (query.minPrice !== undefined) {
      andConditions.push({
        ticketPrice: { gte: new Prisma.Decimal(query.minPrice.toString()) },
      });
    }
    if (query.maxPrice !== undefined) {
      andConditions.push({
        ticketPrice: { lte: new Prisma.Decimal(query.maxPrice.toString()) },
      });
    }

    return this.prisma.event.findMany({
      where: { AND: andConditions },
      orderBy: { dateTime: 'asc' },
    });
  }

  async update(id: string, dto: UpdateEventDto) {
    const existing = await this.prisma.event.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Event not found');
    }

    const eventCode = dto.eventCode.trim().toUpperCase();
    const duplicate = await this.prisma.event.findFirst({
      where: {
        eventCode,
        NOT: { id },
      },
    });
    if (duplicate) {
      throw new ConflictException('Event code already exists');
    }

    return this.prisma.event.update({
      where: { id },
      data: {
        eventCode,
        name: dto.name.trim(),
        venue: dto.venue.trim(),
        category: dto.category.trim(),
        dateTime: new Date(dto.dateTime),
        ticketPrice: new Prisma.Decimal(dto.ticketPrice.toString()),
      },
    });
  }

  async remove(id: string) {
    const existing = await this.prisma.event.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Event not found');
    }

    const bookingCount = await this.prisma.booking.count({
      where: { eventId: id },
    });
    if (bookingCount > 0) {
      throw new ConflictException(
        'Cannot delete event with existing booking records',
      );
    }

    return this.prisma.event.delete({ where: { id } });
  }

  async addSeats(id: string, dto: AddSeatsDto) {
    const existing = await this.prisma.event.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Event not found');
    }

    if (existing.dateTime <= new Date()) {
      throw new BadRequestException('Cannot add seats to a past event');
    }

    return this.prisma.event.update({
      where: { id },
      data: {
        seatsAvailable: { increment: dto.seats },
      },
    });
  }
}
