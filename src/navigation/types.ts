import { NavigatorScreenParams } from '@react-navigation/native';

/* ---- Auth ---- */
export type AuthStackParamList = {
  Splash: undefined;
  Onboarding: undefined;
  PhoneLogin: undefined;
  OtpVerify: { phone: string; devCode?: string };
  StaffLogin: undefined;
};

/* ---- Customer ---- */
export type CustomerTabParamList = {
  HomeTab: undefined;
  MenuTab: { categoryId?: string } | undefined;
  OrdersTab: undefined;
  LoyaltyTab: undefined;
  ProfileTab: undefined;
};

export type CustomerStackParamList = {
  Tabs: NavigatorScreenParams<CustomerTabParamList>;
  ProductDetail: { productId: string };
  Cart: undefined;
  Checkout: undefined;
  OrderTracking: { orderId: string };
  TableBooking: undefined;
  Notifications: undefined;
  Favourites: undefined;
  AddressBook: undefined;
  ScanTable: undefined;
};

/* ---- Staff ---- */
export type StaffStackParamList = {
  LiveOrders: undefined;
  OrderDetail: { orderId: string };
  MenuAvailability: undefined;
  StaffBookings: undefined;
  ScanTable: { orderId: string };
};

/* ---- Admin ---- */
export type AdminTabParamList = {
  DashboardTab: undefined;
  AnalyticsTab: undefined;
  MenuManagerTab: undefined;
  MoreTab: undefined;
};

export type AdminStackParamList = {
  AdminTabs: NavigatorScreenParams<AdminTabParamList>;
  ProductForm: { productId?: string };
  CategoryForm: { categoryId?: string };
  TableManager: undefined;
  CouponManager: undefined;
  StaffManager: undefined;
  BookingsCalendar: undefined;
  Broadcast: undefined;
  ShiftScheduler: undefined;
  AdminOrders: undefined;
};
