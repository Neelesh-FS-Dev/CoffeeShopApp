import { Request, Response } from 'express';
import { z } from 'zod';
import { randomUUID } from 'crypto';
import QRCode from 'qrcode';
import { catchAsync } from '../utils/catchAsync';
import { ok, created } from '../utils/response';
import { ApiError } from '../utils/ApiError';
import { Table, Order } from '../models';
import { OrderStatus } from '../types';
import { socketEmit } from '../services/socket.service';

export const createTableSchema = z.object({
  body: z.object({
    label: z.string().min(1).max(40),
    capacity: z.number().int().positive().max(50).optional(),
  }),
});

export const scanTableSchema = z.object({
  body: z.object({ qrCode: z.string().min(1) }),
});

/* The QR encodes an opaque token (qrCode). We render a PNG data-URL so admin
 * can print it; the token is what the staff/customer app scans. */
async function generateQrDataUrl(token: string): Promise<string> {
  const payload = JSON.stringify({ t: 'table', code: token });
  return QRCode.toDataURL(payload, { width: 400, margin: 1 });
}

export const listTables = catchAsync(async (_req: Request, res: Response) => {
  const tables = await Table.findAll({ order: [['label', 'ASC']] });
  return ok(res, tables);
});

export const createTable = catchAsync(async (req: Request, res: Response) => {
  const { label, capacity } = req.body;
  const exists = await Table.findOne({ where: { label } });
  if (exists) throw ApiError.conflict('A table with this label already exists');

  const qrCode = randomUUID();
  const qrImageUrl = await generateQrDataUrl(qrCode);
  const table = await Table.create({ label, capacity: capacity ?? 2, qrCode, qrImageUrl });
  return created(res, table, 'Table created');
});

/* Regenerate the QR token+image (e.g. if a printed code leaks). */
export const regenerateQr = catchAsync(async (req: Request, res: Response) => {
  const table = await Table.findByPk(req.params.id);
  if (!table) throw ApiError.notFound('Table not found');
  table.qrCode = randomUUID();
  table.qrImageUrl = await generateQrDataUrl(table.qrCode);
  await table.save();
  return ok(res, table, 'QR regenerated');
});

export const deleteTable = catchAsync(async (req: Request, res: Response) => {
  const table = await Table.findByPk(req.params.id);
  if (!table) throw ApiError.notFound('Table not found');
  await table.destroy();
  return ok(res, null, 'Table deleted');
});

/* Scanning a table QR (by customer for dine-in, or staff attaching an order).
 * Marks it occupied and emits table:occupied to admins/staff. Returns the
 * table so the client can attach tableId to a new dine-in order. */
export const scanTable = catchAsync(async (req: Request, res: Response) => {
  const { qrCode } = req.body;
  const table = await Table.findOne({ where: { qrCode } });
  if (!table || !table.isActive) throw ApiError.notFound('Table not found');

  table.isOccupied = true;
  await table.save();

  socketEmit.tableOccupied({
    tableId: table.id,
    label: table.label,
    scannedBy: req.user!.id,
    role: req.user!.role,
    at: new Date(),
  });

  return ok(res, { table }, `Table ${table.label} scanned`);
});

/* Staff attaches an existing order to a scanned table. */
export const attachOrderToTable = catchAsync(async (req: Request, res: Response) => {
  const { qrCode } = req.body;
  const orderId = req.params.orderId;
  const table = await Table.findOne({ where: { qrCode } });
  if (!table) throw ApiError.notFound('Table not found');
  const order = await Order.findByPk(orderId);
  if (!order) throw ApiError.notFound('Order not found');
  if (order.status === OrderStatus.COMPLETED || order.status === OrderStatus.CANCELLED) {
    throw ApiError.badRequest('Order is already closed');
  }

  order.tableId = table.id;
  await order.save();
  table.isOccupied = true;
  await table.save();

  socketEmit.tableOccupied({ tableId: table.id, label: table.label, orderId: order.id, at: new Date() });
  return ok(res, { orderId: order.id, tableId: table.id }, 'Order attached to table');
});
