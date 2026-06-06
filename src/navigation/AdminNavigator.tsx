import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import Icon from 'react-native-vector-icons/Ionicons';
import { AdminStackParamList, AdminTabParamList } from './types';
import { colors } from '../theme';

import { DashboardScreen } from '../screens/admin/DashboardScreen';
import { AnalyticsScreen } from '../screens/admin/AnalyticsScreen';
import { MenuManagerScreen } from '../screens/admin/MenuManagerScreen';
import { MoreScreen } from '../screens/admin/MoreScreen';
import { ProductFormScreen } from '../screens/admin/ProductFormScreen';
import { CategoryFormScreen } from '../screens/admin/CategoryFormScreen';
import { TableManagerScreen } from '../screens/admin/TableManagerScreen';
import { CouponManagerScreen } from '../screens/admin/CouponManagerScreen';
import { StaffManagerScreen } from '../screens/admin/StaffManagerScreen';
import { BookingsCalendarScreen } from '../screens/admin/BookingsCalendarScreen';
import { BroadcastScreen } from '../screens/admin/BroadcastScreen';
import { ShiftSchedulerScreen } from '../screens/admin/ShiftSchedulerScreen';
import { AdminOrdersScreen } from '../screens/admin/AdminOrdersScreen';

const Tab = createBottomTabNavigator<AdminTabParamList>();
const Stack = createNativeStackNavigator<AdminStackParamList>();

const TAB_ICONS: Record<keyof AdminTabParamList, string> = {
  DashboardTab: 'speedometer',
  AnalyticsTab: 'bar-chart',
  MenuManagerTab: 'fast-food',
  MoreTab: 'ellipsis-horizontal-circle',
};

const AdminTabs: React.FC = () => (
  <Tab.Navigator
    screenOptions={({ route }) => ({
      headerShown: false,
      tabBarActiveTintColor: colors.primary,
      tabBarInactiveTintColor: colors.textMuted,
      tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border, height: 60, paddingBottom: 8, paddingTop: 6 },
      tabBarIcon: ({ color, size, focused }) => {
        const base = TAB_ICONS[route.name as keyof AdminTabParamList];
        return <Icon name={focused ? base : `${base}-outline`} size={size} color={color} />;
      },
    })}
  >
    <Tab.Screen name="DashboardTab" component={DashboardScreen} options={{ title: 'Dashboard' }} />
    <Tab.Screen name="AnalyticsTab" component={AnalyticsScreen} options={{ title: 'Analytics' }} />
    <Tab.Screen name="MenuManagerTab" component={MenuManagerScreen} options={{ title: 'Menu' }} />
    <Tab.Screen name="MoreTab" component={MoreScreen} options={{ title: 'More' }} />
  </Tab.Navigator>
);

export const AdminNavigator: React.FC = () => (
  <Stack.Navigator screenOptions={{ headerTintColor: colors.primary, headerTitleStyle: { color: colors.text } }}>
    <Stack.Screen name="AdminTabs" component={AdminTabs} options={{ headerShown: false }} />
    <Stack.Screen name="ProductForm" component={ProductFormScreen} options={{ title: 'Product' }} />
    <Stack.Screen name="CategoryForm" component={CategoryFormScreen} options={{ title: 'Category' }} />
    <Stack.Screen name="TableManager" component={TableManagerScreen} options={{ title: 'Tables & QR' }} />
    <Stack.Screen name="CouponManager" component={CouponManagerScreen} options={{ title: 'Coupons' }} />
    <Stack.Screen name="StaffManager" component={StaffManagerScreen} options={{ title: 'Staff' }} />
    <Stack.Screen name="BookingsCalendar" component={BookingsCalendarScreen} options={{ title: 'Bookings' }} />
    <Stack.Screen name="Broadcast" component={BroadcastScreen} options={{ title: 'Broadcast' }} />
    <Stack.Screen name="ShiftScheduler" component={ShiftSchedulerScreen} options={{ title: 'Shifts' }} />
    <Stack.Screen name="AdminOrders" component={AdminOrdersScreen} options={{ title: 'All Orders' }} />
  </Stack.Navigator>
);
