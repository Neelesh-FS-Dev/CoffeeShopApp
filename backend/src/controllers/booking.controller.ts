import { Request, Response } from 'express';
import { z } from 'zod';
import { Op } from 'sequelize';
import { catchAsync } from '../utils/catchAsync';
import { ok, created, getPagination, paginate } from '../utils/response';
import { ApiError } from '../utils/ApiError';
import { Booking, Table, User } from '../models';
import { BookingStatus } from '../types';
import { notifyUser } from '../services/fcm.service';

const SLOT_MINUTES = 60;

export const createBookingSchema = z.object({
  body: z.object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    slotStart: z.string().datetime(),
    partySize: z.number().int().positive().max(20).optional(),
    tableId: z.string().uuid().optional(),
    guestName: z.string().max(80).optional(),
    notes: z.string().max(300).optional(),
  }),
});

export const updateBookingSchema = z.object({
  body: z.object({
    status: z.nativeEnum(BookingStatus).optional(),
    tableId: z.string().uuid().nullable().optional(),
  }),
});

/* Returns available time slots + free tables for a given date. The client uses
 * this to render the time-slot grid and table selector. */
export const getAvailability = catchAsync(async (req: Request, res: Response) => {
  const date = (req.query.date as string) || new Date().toISOString().slice(0, 10);
  const partySize = parseInt((req.query.partySize as string) || '2', 10);

  const tables = await Table.findAll({ where: { isActive: true, capacity: { [Op.gte]: partySize } } });
  const bookings = await Booking.findAll({
    where: { date, status: { [Op.in]: [BookingStatus.PENDING, BookingStatus.CONFIRMED, BookingStatus.SEATED] } },
  });

  // Generate hourly slots 09:00 - 21:00.
  const slots: { slotStart: string; slotEnd: string; availableTables: number }[] = [];
  for (let hour = 9; hour < 21; hour++) {
    const start = new Date(`${date}T${String(hour).padStart(2, '0')}:00:00`);
    const end = new Date(start.getTime() + SLOT_MINUTES * 60 * 1000);
    const overlapping = bookings.filter(
      (b) => b.slotStart.getTime() < end.getTime() && b.slotEnd.getTime() > start.getTime()
    );
    const bookedTableIds = new Set(overlapping.map((b) => b.tableId).filter(Boolean));
    const free = tables.filter((t) => !bookedTableIds.has(t.id));
    slots.push({
      slotStart: start.toISOString(),
      slotEnd: end.toISOString(),
      availableTables: free.length,
    });
  }

  return ok(res, { date, slots, tables });
});

export const createBooking = catchAsync(async (req: Request, res: Response) => {
  const { date, slotStart, partySize, tableId, guestName, notes } = req.body;
  const start = new Date(slotStart);
  const end = new Date(start.getTime() + SLOT_MINUTES * 60 * 1000);

  // If a specific table requested, ensure it's free for the slot.
  if (tableId) {
    const table = await Table.findByPk(tableId);
    if (!table || !table.isActive) throw ApiError.badRequest('Invalid table');
    const clash = await Booking.findOne({
      where: {
        tableId,
        status: { [Op.in]: [BookingStatus.PENDING, BookingStatus.CONFIRMED, BookingStatus.SEATED] },
        slotStart: { [Op.lt]: end },
        slotEnd: { [Op.gt]: start },
      },
    });
    if (clash) throw ApiError.conflict('That table is already booked for this slot');
  }

  const booking = await Booking.create({
    customerId: req.user!.id,
    tableId: tableId ?? null,
    guestName: guestName ?? null,
    partySize: partySize ?? 2,
    date,
    slotStart: start,
    slotEnd: end,
    status: BookingStatus.PENDING,
    notes: notes ?? null,
  });

  return created(res, booking, 'Booking requested');
});

export const getMyBookings = catchAsync(async (req: Request, res: Response) => {
  const { page, limit, offset } = getPagination(req.query);
  const { rows, count } = await Booking.findAndCountAll({
    where: { customerId: req.user!.id },
    include: [{ model: Table, as: 'table' }],
    order: [['slotStart', 'DESC']],
    limit,
    offset,
  });
  return ok(res, paginate(rows, page, limit, count));
});

/* ---------- Admin ---------- */

export const getAdminBookings = catchAsync(async (req: Request, res: Response) => {
  const { date, status } = req.query as Record<string, string>;
  const where: Record<string, unknown> = {};
  if (date) where.date = date;
  if (status) where.status = status;
  const bookings = await Booking.findAll({
    where,
    include: [
      { model: Table, as: 'table' },
      { model: User, as: 'customer', attributes: ['id', 'name', 'phone'] },
    ],
    order: [['slotStart', 'ASC']],
  });
  return ok(res, bookings);
});

export const updateBooking = catchAsync(async (req: Request, res: Response) => {
  const booking = await Booking.findByPk(req.params.id);
  if (!booking) throw ApiError.notFound('Booking not found');

  const { status, tableId } = req.body;
  if (tableId !== undefined) booking.tableId = tableId;
  if (status) booking.status = status;
  await booking.save();

  // Notify the customer when their booking is confirmed.
  if (status === BookingStatus.CONFIRMED) {
    await notifyUser(booking.customerId, {
      title: 'Booking confirmed 🎉',
      body: `Your table is confirmed for ${booking.slotStart.toLocaleString()}`,
      type: 'booking',
      data: { bookingId: booking.id },
    }).catch(() => undefined);
  }

  return ok(res, booking, 'Booking updated');
});
