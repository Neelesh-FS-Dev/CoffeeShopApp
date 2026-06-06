import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { StaffStackParamList } from './types';
import { colors } from '../theme';
import { LiveOrdersScreen } from '../screens/staff/LiveOrdersScreen';
import { OrderDetailScreen } from '../screens/staff/OrderDetailScreen';
import { MenuAvailabilityScreen } from '../screens/staff/MenuAvailabilityScreen';
import { StaffBookingsScreen } from '../screens/staff/StaffBookingsScreen';
import { StaffScanTableScreen } from '../screens/staff/StaffScanTableScreen';

const Stack = createNativeStackNavigator<StaffStackParamList>();

export const StaffNavigator: React.FC = () => (
  <Stack.Navigator
    initialRouteName="LiveOrders"
    screenOptions={{ headerTintColor: colors.primary, headerTitleStyle: { color: colors.text } }}
  >
    <Stack.Screen name="LiveOrders" component={LiveOrdersScreen} options={{ title: 'Live Orders' }} />
    <Stack.Screen name="OrderDetail" component={OrderDetailScreen} options={{ title: 'Order Detail' }} />
    <Stack.Screen name="MenuAvailability" component={MenuAvailabilityScreen} options={{ title: 'Menu Availability' }} />
    <Stack.Screen name="StaffBookings" component={StaffBookingsScreen} options={{ title: "Today's Bookings" }} />
    <Stack.Screen name="ScanTable" component={StaffScanTableScreen} options={{ headerShown: false, presentation: 'fullScreenModal' }} />
  </Stack.Navigator>
);
