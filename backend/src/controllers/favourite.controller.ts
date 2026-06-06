import { Request, Response } from 'express';
import { catchAsync } from '../utils/catchAsync';
import { ok } from '../utils/response';
import { ApiError } from '../utils/ApiError';
import { Favourite, Product, Category } from '../models';

export const listFavourites = catchAsync(async (req: Request, res: Response) => {
  const favs = await Favourite.findAll({
    where: { userId: req.user!.id },
    include: [{ model: Product, as: 'product', include: [{ model: Category, as: 'category' }] }],
    order: [['createdAt', 'DESC']],
  });
  return ok(res, favs.map((f) => ({ ...f.toJSON(), isFavourite: true })));
});

/* Toggle a product as favourite. Returns the new state. */
export const toggleFavourite = catchAsync(async (req: Request, res: Response) => {
  const productId = req.params.productId;
  const product = await Product.findByPk(productId);
  if (!product) throw ApiError.notFound('Product not found');

  const existing = await Favourite.findOne({ where: { userId: req.user!.id, productId } });
  if (existing) {
    await existing.destroy();
    return ok(res, { productId, isFavourite: false }, 'Removed from favourites');
  }
  await Favourite.create({ userId: req.user!.id, productId });
  return ok(res, { productId, isFavourite: true }, 'Added to favourites');
});
