import { sequelize } from '../config/database';
import { User } from './User';
import { Category } from './Category';
import { Product } from './Product';
import { CustomizationGroup } from './CustomizationGroup';
import { CustomizationOption } from './CustomizationOption';
import { Order } from './Order';
import { OrderItem } from './OrderItem';
import { Payment } from './Payment';
import { Coupon } from './Coupon';
import { CouponRedemption } from './CouponRedemption';
import { LoyaltyTransaction } from './LoyaltyTransaction';
import { Table } from './Table';
import { Booking } from './Booking';
import { Review } from './Review';
import { Favourite } from './Favourite';
import { Notification } from './Notification';
import { DeviceToken } from './DeviceToken';
import { Shift } from './Shift';

/* ---- Associations ---- */

// Category <-> Product
Category.hasMany(Product, { foreignKey: 'categoryId', as: 'products' });
Product.belongsTo(Category, { foreignKey: 'categoryId', as: 'category' });

// Product <-> CustomizationGroup <-> CustomizationOption
Product.hasMany(CustomizationGroup, { foreignKey: 'productId', as: 'customizationGroups', onDelete: 'CASCADE' });
CustomizationGroup.belongsTo(Product, { foreignKey: 'productId', as: 'product' });
CustomizationGroup.hasMany(CustomizationOption, { foreignKey: 'groupId', as: 'options', onDelete: 'CASCADE' });
CustomizationOption.belongsTo(CustomizationGroup, { foreignKey: 'groupId', as: 'group' });

// User <-> Order
User.hasMany(Order, { foreignKey: 'customerId', as: 'orders' });
Order.belongsTo(User, { foreignKey: 'customerId', as: 'customer' });
Order.belongsTo(User, { foreignKey: 'staffId', as: 'staff' });

// Order <-> OrderItem
Order.hasMany(OrderItem, { foreignKey: 'orderId', as: 'items', onDelete: 'CASCADE' });
OrderItem.belongsTo(Order, { foreignKey: 'orderId', as: 'order' });
OrderItem.belongsTo(Product, { foreignKey: 'productId', as: 'product' });

// Order <-> Payment
Order.hasMany(Payment, { foreignKey: 'orderId', as: 'payments' });
Payment.belongsTo(Order, { foreignKey: 'orderId', as: 'order' });

// Table <-> Order / Booking
Table.hasMany(Order, { foreignKey: 'tableId', as: 'orders' });
Order.belongsTo(Table, { foreignKey: 'tableId', as: 'table' });
Table.hasMany(Booking, { foreignKey: 'tableId', as: 'bookings' });
Booking.belongsTo(Table, { foreignKey: 'tableId', as: 'table' });

// User <-> Booking
User.hasMany(Booking, { foreignKey: 'customerId', as: 'bookings' });
Booking.belongsTo(User, { foreignKey: 'customerId', as: 'customer' });

// Loyalty
User.hasMany(LoyaltyTransaction, { foreignKey: 'userId', as: 'loyaltyTransactions' });
LoyaltyTransaction.belongsTo(User, { foreignKey: 'userId', as: 'user' });
LoyaltyTransaction.belongsTo(Order, { foreignKey: 'orderId', as: 'order' });

// Coupons
Coupon.hasMany(CouponRedemption, { foreignKey: 'couponId', as: 'redemptions' });
CouponRedemption.belongsTo(Coupon, { foreignKey: 'couponId', as: 'coupon' });
CouponRedemption.belongsTo(User, { foreignKey: 'userId', as: 'user' });
CouponRedemption.belongsTo(Order, { foreignKey: 'orderId', as: 'order' });
Coupon.belongsTo(Product, { foreignKey: 'freeProductId', as: 'freeProduct' });

// Reviews
User.hasMany(Review, { foreignKey: 'userId', as: 'reviews' });
Review.belongsTo(User, { foreignKey: 'userId', as: 'user' });
Product.hasMany(Review, { foreignKey: 'productId', as: 'reviews' });
Review.belongsTo(Product, { foreignKey: 'productId', as: 'product' });
Review.belongsTo(Order, { foreignKey: 'orderId', as: 'order' });

// Favourites
User.belongsToMany(Product, { through: Favourite, foreignKey: 'userId', otherKey: 'productId', as: 'favourites' });
Product.belongsToMany(User, { through: Favourite, foreignKey: 'productId', otherKey: 'userId', as: 'favouritedBy' });
Favourite.belongsTo(Product, { foreignKey: 'productId', as: 'product' });
Favourite.belongsTo(User, { foreignKey: 'userId', as: 'user' });

// Notifications
User.hasMany(Notification, { foreignKey: 'userId', as: 'notifications' });
Notification.belongsTo(User, { foreignKey: 'userId', as: 'user' });

// Device tokens
User.hasMany(DeviceToken, { foreignKey: 'userId', as: 'deviceTokens', onDelete: 'CASCADE' });
DeviceToken.belongsTo(User, { foreignKey: 'userId', as: 'user' });

// Shifts
User.hasMany(Shift, { foreignKey: 'staffId', as: 'shifts' });
Shift.belongsTo(User, { foreignKey: 'staffId', as: 'staff' });

export {
  sequelize,
  User,
  Category,
  Product,
  CustomizationGroup,
  CustomizationOption,
  Order,
  OrderItem,
  Payment,
  Coupon,
  CouponRedemption,
  LoyaltyTransaction,
  Table,
  Booking,
  Review,
  Favourite,
  Notification,
  DeviceToken,
  Shift,
};

export const db = {
  sequelize,
  User,
  Category,
  Product,
  CustomizationGroup,
  CustomizationOption,
  Order,
  OrderItem,
  Payment,
  Coupon,
  CouponRedemption,
  LoyaltyTransaction,
  Table,
  Booking,
  Review,
  Favourite,
  Notification,
  DeviceToken,
  Shift,
};
