import { Request, Response } from 'express';
import { z } from 'zod';
import { catchAsync } from '../utils/catchAsync';
import { ok, created, getPagination, paginate } from '../utils/response';
import { ApiError } from '../utils/ApiError';
import { sequelize, Review, Product, Order, User } from '../models';
import { OrderStatus } from '../types';

export const createReviewSchema = z.object({
  body: z.object({
    productId: z.string().uuid().optional(),
    orderId: z.string().uuid().optional(),
    rating: z.number().int().min(1).max(5),
    comment: z.string().max(1000).optional(),
  }),
});

/* Create a review for a product and/or order. Recomputes the product's
 * denormalised rating average atomically. */
export const createReview = catchAsync(async (req: Request, res: Response) => {
  const { productId, orderId, rating, comment } = req.body;
  const userId = req.user!.id;

  if (!productId && !orderId) throw ApiError.badRequest('A product or order reference is required');

  // If reviewing within an order, ensure the user owns a completed order.
  if (orderId) {
    const order = await Order.findByPk(orderId);
    if (!order || order.customerId !== userId) throw ApiError.notFound('Order not found');
    if (order.status !== OrderStatus.COMPLETED) {
      throw ApiError.badRequest('You can only review completed orders');
    }
  }

  const review = await sequelize.transaction(async (transaction) => {
    const newReview = await Review.create(
      { userId, productId: productId ?? null, orderId: orderId ?? null, rating, comment: comment ?? null },
      { transaction }
    );

    if (productId) {
      const product = await Product.findByPk(productId, { transaction });
      if (product) {
        const newCount = product.ratingCount + 1;
        const newAvg = (product.ratingAvg * product.ratingCount + rating) / newCount;
        product.ratingCount = newCount;
        product.ratingAvg = Math.round(newAvg * 100) / 100;
        await product.save({ transaction });
      }
    }
    return newReview;
  });

  return created(res, review, 'Review submitted');
});

export const getProductReviews = catchAsync(async (req: Request, res: Response) => {
  const { page, limit, offset } = getPagination(req.query);
  const { rows, count } = await Review.findAndCountAll({
    where: { productId: req.params.productId },
    include: [{ model: User, as: 'user', attributes: ['id', 'name', 'avatarUrl'] }],
    order: [['createdAt', 'DESC']],
    limit,
    offset,
  });
  return ok(res, paginate(rows, page, limit, count));
});
