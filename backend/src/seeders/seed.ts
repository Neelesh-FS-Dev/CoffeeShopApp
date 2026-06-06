import { randomUUID } from 'crypto';
import QRCode from 'qrcode';
import { sequelize } from '../config/database';
import { logger } from '../config/logger';
import {
  User,
  Category,
  Product,
  CustomizationGroup,
  CustomizationOption,
  Table,
  Coupon,
} from '../models';
import { UserRole, CouponType } from '../types';

/* Idempotent-ish seed: wipes & recreates the schema, then inserts a realistic
 * demo dataset (users, menu, customizations, tables, coupons). */

async function seed() {
  await sequelize.authenticate();
  await sequelize.sync({ force: true });
  logger.info('Schema recreated, seeding demo data...');

  /* ---- Users ---- */
  const admin = User.build({ name: 'Owner Admin', email: 'admin@coffeeshop.com', role: UserRole.ADMIN });
  await admin.setPassword('admin123');
  await admin.save();

  const barista = User.build({ name: 'Barista Bob', email: 'staff@coffeeshop.com', role: UserRole.STAFF });
  await barista.setPassword('staff123');
  await barista.save();

  const customer = await User.create({
    name: 'Demo Customer',
    phone: '+919999999999',
    role: UserRole.CUSTOMER,
    loyaltyPoints: 250,
    birthday: '1995-06-06',
  });

  /* ---- Categories ---- */
  const categoryData = [
    { name: 'Espresso', description: 'Classic espresso-based drinks', sortOrder: 1 },
    { name: 'Cold Brew', description: 'Slow-steeped, smooth & chilled', sortOrder: 2 },
    { name: 'Pastries', description: 'Freshly baked treats', sortOrder: 3 },
    { name: 'Tea', description: 'Loose-leaf and herbal infusions', sortOrder: 4 },
  ];
  const categories = await Category.bulkCreate(categoryData);
  const byName = (n: string) => categories.find((c) => c.name === n)!;

  /* ---- Standard customization groups helper ---- */
  async function addDrinkCustomizations(productId: string) {
    const size = await CustomizationGroup.create({ productId, name: 'Size', required: true, sortOrder: 1 });
    await CustomizationOption.bulkCreate([
      { groupId: size.id, name: 'Small', priceDelta: 0, isDefault: true, sortOrder: 1 },
      { groupId: size.id, name: 'Medium', priceDelta: 30, sortOrder: 2 },
      { groupId: size.id, name: 'Large', priceDelta: 50, sortOrder: 3 },
    ]);

    const milk = await CustomizationGroup.create({ productId, name: 'Milk type', required: false, sortOrder: 2 });
    await CustomizationOption.bulkCreate([
      { groupId: milk.id, name: 'Whole milk', priceDelta: 0, isDefault: true, sortOrder: 1 },
      { groupId: milk.id, name: 'Skimmed', priceDelta: 0, sortOrder: 2 },
      { groupId: milk.id, name: 'Almond', priceDelta: 40, sortOrder: 3 },
      { groupId: milk.id, name: 'Oat', priceDelta: 40, sortOrder: 4 },
    ]);

    const syrup = await CustomizationGroup.create({ productId, name: 'Syrup', required: false, multiSelect: true, sortOrder: 3 });
    await CustomizationOption.bulkCreate([
      { groupId: syrup.id, name: 'None', priceDelta: 0, isDefault: true, sortOrder: 1 },
      { groupId: syrup.id, name: 'Vanilla', priceDelta: 25, sortOrder: 2 },
      { groupId: syrup.id, name: 'Caramel', priceDelta: 25, sortOrder: 3 },
      { groupId: syrup.id, name: 'Hazelnut', priceDelta: 25, sortOrder: 4 },
    ]);

    const sugar = await CustomizationGroup.create({ productId, name: 'Sugar level', required: false, sortOrder: 4 });
    await CustomizationOption.bulkCreate([
      { groupId: sugar.id, name: 'No sugar', priceDelta: 0, sortOrder: 1 },
      { groupId: sugar.id, name: 'Less', priceDelta: 0, sortOrder: 2 },
      { groupId: sugar.id, name: 'Normal', priceDelta: 0, isDefault: true, sortOrder: 3 },
      { groupId: sugar.id, name: 'Extra', priceDelta: 0, sortOrder: 4 },
    ]);

    const temp = await CustomizationGroup.create({ productId, name: 'Temperature', required: true, sortOrder: 5 });
    await CustomizationOption.bulkCreate([
      { groupId: temp.id, name: 'Hot', priceDelta: 0, isDefault: true, sortOrder: 1 },
      { groupId: temp.id, name: 'Iced', priceDelta: 10, sortOrder: 2 },
    ]);
  }

  /* ---- Products ---- */
  const productSeed = [
    { cat: 'Espresso', name: 'Cappuccino', description: 'Rich espresso with steamed milk foam', basePrice: 180, prep: 5, featured: true, drink: true, tags: ['bestseller'] },
    { cat: 'Espresso', name: 'Latte', description: 'Smooth espresso with steamed milk', basePrice: 190, prep: 5, featured: true, drink: true, tags: ['popular'] },
    { cat: 'Espresso', name: 'Americano', description: 'Espresso diluted with hot water', basePrice: 150, prep: 4, drink: true, tags: [] },
    { cat: 'Espresso', name: 'Flat White', description: 'Velvety microfoam over a double shot', basePrice: 200, prep: 5, drink: true, tags: [] },
    { cat: 'Cold Brew', name: 'Classic Cold Brew', description: '18-hour steeped cold brew', basePrice: 220, prep: 3, featured: true, drink: true, tags: ['new'] },
    { cat: 'Cold Brew', name: 'Vanilla Sweet Cream Cold Brew', description: 'Cold brew topped with vanilla cream', basePrice: 250, prep: 4, drink: true, tags: [] },
    { cat: 'Pastries', name: 'Butter Croissant', description: 'Flaky, all-butter croissant', basePrice: 120, prep: 2, drink: false, tags: ['veg'] },
    { cat: 'Pastries', name: 'Chocolate Chip Cookie', description: 'Warm gooey cookie', basePrice: 90, prep: 2, drink: false, tags: ['veg'] },
    { cat: 'Pastries', name: 'Blueberry Muffin', description: 'Bursting with blueberries', basePrice: 110, prep: 2, drink: false, tags: ['veg'] },
    { cat: 'Tea', name: 'Masala Chai', description: 'Spiced Indian milk tea', basePrice: 100, prep: 4, drink: true, tags: ['veg'] },
    { cat: 'Tea', name: 'Green Tea', description: 'Light and refreshing', basePrice: 90, prep: 3, drink: true, tags: ['veg'] },
  ];

  let cookieId = '';
  for (const p of productSeed) {
    const product = await Product.create({
      categoryId: byName(p.cat).id,
      name: p.name,
      description: p.description,
      basePrice: p.basePrice,
      preparationTime: p.prep,
      isFeatured: p.featured ?? false,
      tags: p.tags,
      imageUrl: `https://source.unsplash.com/featured/?coffee,${encodeURIComponent(p.name)}`,
    });
    if (p.drink) await addDrinkCustomizations(product.id);
    if (p.name === 'Chocolate Chip Cookie') cookieId = product.id;
  }

  /* ---- Tables (with QR) ---- */
  for (let i = 1; i <= 8; i++) {
    const qrCode = randomUUID();
    const qrImageUrl = await QRCode.toDataURL(JSON.stringify({ t: 'table', code: qrCode }), { width: 400, margin: 1 });
    await Table.create({ label: `T${i}`, capacity: i % 2 === 0 ? 4 : 2, qrCode, qrImageUrl });
  }

  /* ---- Coupons (the four documented types) ---- */
  const inOneMonth = new Date();
  inOneMonth.setMonth(inOneMonth.getMonth() + 1);

  await Coupon.bulkCreate([
    {
      code: 'FLAT50',
      type: CouponType.FLAT,
      description: '₹50 off on orders above ₹300',
      value: 50,
      minOrderValue: 300,
      expiresAt: inOneMonth,
    },
    {
      code: 'SAVE10',
      type: CouponType.PERCENT,
      description: '10% off, up to ₹100',
      value: 10,
      maxDiscount: 100,
      expiresAt: inOneMonth,
    },
    {
      code: 'FREECOOKIE',
      type: CouponType.FREE_ITEM,
      description: 'A free chocolate chip cookie',
      freeProductId: cookieId,
      minOrderValue: 200,
      expiresAt: inOneMonth,
    },
    {
      code: 'LOYALTY2X',
      type: CouponType.LOYALTY_MULTIPLIER,
      description: 'Double loyalty points on this order',
      loyaltyMultiplier: 2,
      expiresAt: inOneMonth,
    },
  ]);

  logger.info('✅ Seed complete');
  logger.info('   Admin    : admin@coffeeshop.com / admin123');
  logger.info('   Staff    : staff@coffeeshop.com / staff123');
  logger.info('   Customer : phone +919999999999 (OTP printed in dev mode)');
}

seed()
  .then(() => process.exit(0))
  .catch((err) => {
    logger.error('Seed failed', err);
    process.exit(1);
  });
