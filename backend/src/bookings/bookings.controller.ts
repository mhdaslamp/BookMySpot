import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { BookingsService } from './bookings.service';
import { BookTicketsDto } from './dto/book-tickets.dto';

@UseGuards(JwtAuthGuard)
@Controller()
export class BookingsController {
  constructor(private readonly bookingsService: BookingsService) {}

  @Post('events/:id/book')
  book(
    @Param('id') eventId: string,
    @Body() dto: BookTicketsDto,
    @Req() req: { user: { sub: string } },
  ) {
    return this.bookingsService.book(req.user.sub, eventId, dto);
  }

  @Get('bookings/me')
  findMyBookings(@Req() req: { user: { sub: string } }) {
    return this.bookingsService.findMyBookings(req.user.sub);
  }

  @Post('bookings/:id/cancel')
  @HttpCode(HttpStatus.OK)
  cancel(
    @Param('id') bookingId: string,
    @Req() req: { user: { sub: string } },
  ) {
    return this.bookingsService.cancel(req.user.sub, bookingId);
  }
}
