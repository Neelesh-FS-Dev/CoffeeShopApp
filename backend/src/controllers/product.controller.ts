import { Request, Response } from 'express';
import { z } from 'zod';
import { Op } from 'sequelize';
import { catchAsync } from '../utils/catchAsync';
import { ok, created, getPagination, paginate } from '../utils/response';
import { ApiError } from '../utils/ApiError';
import { cache } from '../config/redis';
import {
  Product,
  Category,
  CustomizationGroup,
  CustomizationOption,
  Favourite,
  sequelize,
} from '../models';
import { uploadImage } from '../services/cloudinary.service';

const CACHE_TTL = 300; // 5 min
const productInclude = [
  { model: Category, as: 'category' },
  {
    model: CustomizationGroup,
    as: 'customizationGroups',
    include: [{ model: CustomizationOption, as: 'options' }],
  },
];

/* ---------- Public reads ---------- */

export const listProducts = catchAsync(async (req: Request, res: Response) => {
  const { page, limit, offset } = getPagination(req.query);
  const { categoryId, search, featured } = req.query as Record<string, string>;

  const where: Record<string, unknown> = {};
  if (categoryId) where.categoryId = categoryId;
  if (featured === 'true') where.isFeatured = true;
  if (search) where.name = { [Op.iLike]: `%${search}%` };

  const { rows, count } = await Product.findAndCountAll({
    where,
    include: productInclude,
    order: [['isFeatured', 'DESC'], ['soldCount', 'DESC'], ['name', 'ASC']],
    limit,
    offset,
    distinct: true,
  });

  // Mark favourites if the request is authenticated.
  let favSet = new Set<string>();
  if (req.user) {
    const favs = await Favourite.findAll({ where: { userId: req.user.id }, attributes: ['productId'] });
    favSet = new Set(favs.map((f) => f.productId));
  }

  const items = rows.map((p) => ({ ...p.toJSON(), isFavourite: favSet.has(p.id) }));
  return ok(res, paginate(items, page, limit, count));
});

export const getProduct = catchAsync(async (req: Request, res: Response) => {
  const product = await Product.findByPk(req.params.id, { include: productInclude });
  if (!product) throw ApiError.notFound('Product not found');

  let isFavourite = false;
  if (req.user) {
    isFavourite = !!(await Favourite.findOne({
      where: { userId: req.user.id, productId: product.id },
    }));
  }
  return ok(res, { ...product.toJSON(), isFavourite });
});

export const listCategories = catchAsync(async (_req: Request, res: Response) => {
  const cached = await cache.get('categories:all');
  if (cached) return ok(res, cached);

  const categories = await Category.findAll({
    where: { isActive: true },
    order: [['sortOrder', 'ASC'], ['name', 'ASC']],
  });
  await cache.set('categories:all', categories, CACHE_TTL);
  return ok(res, categories);
});

/* ---------- Admin: Categories ---------- */

export const categorySchema = z.object({
  body: z.object({
    name: z.string().min(1).max(80),
    description: z.string().max(500).optional(),
    imageUrl: z.string().url().optional(),
    sortOrder: z.number().int().optional(),
    isActive: z.boolean().optional(),
  }),
});

export const createCategory = catchAsync(async (req: Request, res: Response) => {
  const category = await Category.create(req.body);
  await cache.del('categories:all');
  return created(res, category, 'Category created');
});

export const updateCategory = catchAsync(async (req: Request, res: Response) => {
  const category = await Category.findByPk(req.params.id);
  if (!category) throw ApiError.notFound('Category not found');
  await category.update(req.body);
  await cache.del('categories:all');
  return ok(res, category, 'Category updated');
});

export const deleteCategory = catchAsync(async (req: Request, res: Response) => {
  const category = await Category.findByPk(req.params.id);
  if (!category) throw ApiError.notFound('Category not found');
  const productCount = await Product.count({ where: { categoryId: category.id } });
  if (productCount > 0) throw ApiError.conflict('Cannot delete a category that still has products');
  await category.destroy();
  await cache.del('categories:all');
  return ok(res, null, 'Category deleted');
});

/* ---------- Admin: Products ---------- */

const customizationGroupSchema = z.object({
  name: z.string().min(1),
  required: z.boolean().optional(),
  multiSelect: z.boolean().optional(),
  sortOrder: z.number().int().optional(),
  options: z
    .array(
      z.object({
        name: z.string().min(1),
        priceDelta: z.number().optional(),
        isDefault: z.boolean().optional(),
        isAvailable: z.boolean().optional(),
        sortOrder: z.number().int().optional(),
      })
    )
    .optional(),
});

export const createProductSchema = z.object({
  body: z.object({
    categoryId: z.string().uuid(),
    name: z.string().min(1).max(120),
    description: z.string().max(2000).optional(),
    imageUrl: z.string().url().optional(),
    basePrice: z.number().nonnegative(),
    preparationTime: z.number().int().positive().optional(),
    isAvailable: z.boolean().optional(),
    isFeatured: z.boolean().optional(),
    tags: z.array(z.string()).optional(),
    customizationGroups: z.array(customizationGroupSchema).optional(),
  }),
});

export const updateProductSchema = z.object({
  body: createProductSchema.shape.body.partial(),
});

async function syncCustomizationGroups(productId: string, groups: z.infer<typeof customizationGroupSchema>[], transaction: import('sequelize').Transaction) {
  // Replace strategy: drop existing groups (cascade options) then recreate.
  await CustomizationGroup.destroy({ where: { productId }, transaction });
  for (const g of groups) {
    const group = await CustomizationGroup.create(
      { productId, name: g.name, required: g.required ?? false, multiSelect: g.multiSelect ?? false, sortOrder: g.sortOrder ?? 0 },
      { transaction }
    );
    if (g.options?.length) {
      await CustomizationOption.bulkCreate(
        g.options.map((o) => ({
          groupId: group.id,
          name: o.name,
          priceDelta: o.priceDelta ?? 0,
          isDefault: o.isDefault ?? false,
          isAvailable: o.isAvailable ?? true,
          sortOrder: o.sortOrder ?? 0,
        })),
        { transaction }
      );
    }
  }
}

export const createProduct = catchAsync(async (req: Request, res: Response) => {
  const { customizationGroups, ...data } = req.body;
  const product = await sequelize.transaction(async (transaction) => {
    const p = await Product.create(data, { transaction });
    if (customizationGroups?.length) await syncCustomizationGroups(p.id, customizationGroups, transaction);
    return p;
  });
  const full = await Product.findByPk(product.id, { include: productInclude });
  return created(res, full, 'Product created');
});

export const updateProduct = catchAsync(async (req: Request, res: Response) => {
  const product = await Product.findByPk(req.params.id);
  if (!product) throw ApiError.notFound('Product not found');
  const { customizationGroups, ...data } = req.body;
  await sequelize.transaction(async (transaction) => {
    await product.update(data, { transaction });
    if (customizationGroups) await syncCustomizationGroups(product.id, customizationGroups, transaction);
  });
  const full = await Product.findByPk(product.id, { include: productInclude });
  return ok(res, full, 'Product updated');
});

export const deleteProduct = catchAsync(async (req: Request, res: Response) => {
  const product = await Product.findByPk(req.params.id);
  if (!product) throw ApiError.notFound('Product not found');
  await product.destroy();
  return ok(res, null, 'Product deleted');
});

export const availabilitySchema = z.object({
  body: z.object({ isAvailable: z.boolean() }),
});

/* PATCH availability - used by both admin and staff "mark unavailable". */
export const setAvailability = catchAsync(async (req: Request, res: Response) => {
  const product = await Product.findByPk(req.params.id);
  if (!product) throw ApiError.notFound('Product not found');
  product.isAvailable = req.body.isAvailable;
  await product.save();
  return ok(res, { id: product.id, isAvailable: product.isAvailable }, 'Availability updated');
});

/* POST image upload (multipart). Returns a Cloudinary URL the client then
 * passes back as imageUrl on create/update. */
export const uploadProductImage = catchAsync(async (req: Request, res: Response) => {
  if (!req.file) throw ApiError.badRequest('No image file provided');
  const url = await uploadImage(req.file.buffer, 'coffeeshop/products');
  return ok(res, { url }, 'Image uploaded');
});
