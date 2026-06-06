import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import Icon from 'react-native-vector-icons/Ionicons';
import { CustomerStackParamList, CustomerTabParamList } from './types';
import { colors } from '../theme';
import { useAppSelector } from '../store';
import { selectCartCount } from '../store/cartSlice';
import { View, Text, StyleSheet } from 'react-native';

import { HomeScreen } from '../screens/customer/HomeScreen';
import { MenuScreen } from '../screens/customer/MenuScreen';
import { OrderHistoryScreen } from '../screens/customer/OrderHistoryScreen';
import { LoyaltyWalletScreen } from '../screens/customer/LoyaltyWalletScreen';
import { ProfileScreen } from '../screens/customer/ProfileScreen';
import { ProductDetailScreen } from '../screens/customer/ProductDetailScreen';
import { CartScreen } from '../screens/customer/CartScreen';
import { CheckoutScreen } from '../screens/customer/CheckoutScreen';
import { OrderTrackingScreen } from '../screens/customer/OrderTrackingScreen';
import { TableBookingScreen } from '../screens/customer/TableBookingScreen';
import { NotificationsScreen } from '../screens/customer/NotificationsScreen';
import { FavouritesScreen } from '../screens/customer/FavouritesScreen';
import { AddressBookScreen } from '../screens/customer/AddressBookScreen';
import { ScanTableScreen } from '../screens/customer/ScanTableScreen';

const Tab = createBottomTabNavigator<CustomerTabParamList>();
const Stack = createNativeStackNavigator<CustomerStackParamList>();

const TAB_ICONS: Record<keyof CustomerTabParamList, string> = {
  HomeTab: 'home',
  MenuTab: 'restaurant',
  OrdersTab: 'receipt',
  LoyaltyTab: 'gift',
  ProfileTab: 'person',
};

const CartBadge: React.FC<{ color: string }> = ({ color }) => {
  const count = useAppSelector((s) => selectCartCount(s.cart.items));
  return (
    <View>
      <Icon name="restaurant" size={22} color={color} />
      {count > 0 && (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{count > 9 ? '9+' : count}</Text>
        </View>
      )}
    </View>
  );
};

const CustomerTabs: React.FC = () => (
  <Tab.Navigator
    screenOptions={({ route }) => ({
      headerShown: false,
      tabBarActiveTintColor: colors.primary,
      tabBarInactiveTintColor: colors.textMuted,
      tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border, height: 60, paddingBottom: 8, paddingTop: 6 },
      tabBarIcon: ({ color, size, focused }) => {
        if (route.name === 'MenuTab') return <CartBadge color={color} />;
        const base = TAB_ICONS[route.name as keyof CustomerTabParamList];
        return <Icon name={focused ? base : `${base}-outline`} size={size} color={color} />;
      },
    })}
  >
    <Tab.Screen name="HomeTab" component={HomeScreen} options={{ title: 'Home' }} />
    <Tab.Screen name="MenuTab" component={MenuScreen} options={{ title: 'Menu' }} />
    <Tab.Screen name="OrdersTab" component={OrderHistoryScreen} options={{ title: 'Orders' }} />
    <Tab.Screen name="LoyaltyTab" component={LoyaltyWalletScreen} options={{ title: 'Rewards' }} />
    <Tab.Screen name="ProfileTab" component={ProfileScreen} options={{ title: 'Profile' }} />
  </Tab.Navigator>
);

export const CustomerNavigator: React.FC = () => (
  <Stack.Navigator screenOptions={{ headerShown: true, headerTintColor: colors.primary, headerTitleStyle: { color: colors.text } }}>
    <Stack.Screen name="Tabs" component={CustomerTabs} options={{ headerShown: false }} />
    <Stack.Screen name="ProductDetail" component={ProductDetailScreen} options={{ title: '' , headerTransparent: true }} />
    <Stack.Screen name="Cart" component={CartScreen} options={{ title: 'Your Cart' }} />
    <Stack.Screen name="Checkout" component={CheckoutScreen} options={{ title: 'Checkout' }} />
    <Stack.Screen name="OrderTracking" component={OrderTrackingScreen} options={{ title: 'Track Order' }} />
    <Stack.Screen name="TableBooking" component={TableBookingScreen} options={{ title: 'Book a Table' }} />
    <Stack.Screen name="Notifications" component={NotificationsScreen} options={{ title: 'Notifications' }} />
    <Stack.Screen name="Favourites" component={FavouritesScreen} options={{ title: 'Favourites' }} />
    <Stack.Screen name="AddressBook" component={AddressBookScreen} options={{ title: 'Saved Addresses' }} />
    <Stack.Screen name="ScanTable" component={ScanTableScreen} options={{ headerShown: false, presentation: 'fullScreenModal' }} />
  </Stack.Navigator>
);

const styles = StyleSheet.create({
  badge: {
    position: 'absolute',
    top: -6,
    right: -10,
    backgroundColor: colors.danger,
    borderRadius: 10,
    minWidth: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  badgeText: { color: colors.white, fontSize: 10, fontWeight: '700' },
});
