import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { AdminStackParamList } from '../../navigation/types';
import { colors, spacing, typography, radius } from '../../theme';
import { useAppDispatch, useAppSelector } from '../../store';
import { logout } from '../../store/authSlice';

type Nav = NativeStackNavigationProp<AdminStackParamList>;

interface MenuItem {
  label: string;
  icon: string;
  color?: string;
  onPress: (nav: Nav, dispatch: ReturnType<typeof useAppDispatch>) => void;
}

const MENU_ITEMS: MenuItem[] = [
  {
    label: 'Orders',
    icon: 'receipt-outline',
    onPress: (nav) => nav.navigate('AdminOrders'),
  },
  {
    label: 'Table Manager',
    icon: 'grid-outline',
    onPress: (nav) => nav.navigate('TableManager'),
  },
  {
    label: 'Coupon Manager',
    icon: 'pricetag-outline',
    onPress: (nav) => nav.navigate('CouponManager'),
  },
  {
    label: 'Staff Manager',
    icon: 'people-outline',
    onPress: (nav) => nav.navigate('StaffManager'),
  },
  {
    label: 'Bookings Calendar',
    icon: 'calendar-outline',
    onPress: (nav) => nav.navigate('BookingsCalendar'),
  },
  {
    label: 'Shift Scheduler',
    icon: 'time-outline',
    onPress: (nav) => nav.navigate('ShiftScheduler'),
  },
  {
    label: 'Broadcast',
    icon: 'megaphone-outline',
    onPress: (nav) => nav.navigate('Broadcast'),
  },
];

export const MoreScreen: React.FC = () => {
  const navigation = useNavigation<Nav>();
  const dispatch = useAppDispatch();
  const user = useAppSelector((s) => s.auth.user);

  const handleLogout = () => {
    Alert.alert('Logout', 'Are you sure you want to log out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Logout',
        style: 'destructive',
        onPress: () => dispatch(logout()),
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <View style={styles.avatar}>
          <Icon name="person" size={28} color={colors.primaryLight} />
        </View>
        <View>
          <Text style={styles.userName}>{user?.name ?? 'Admin'}</Text>
          <Text style={styles.userEmail}>{user?.email ?? ''}</Text>
        </View>
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        <View style={styles.menuGroup}>
          {MENU_ITEMS.map((item) => (
            <TouchableOpacity
              key={item.label}
              style={styles.menuRow}
              activeOpacity={0.7}
              onPress={() => item.onPress(navigation, dispatch)}
            >
              <View style={styles.menuIconWrap}>
                <Icon name={item.icon} size={22} color={item.color ?? colors.primary} />
              </View>
              <Text style={[styles.menuLabel, item.color ? { color: item.color } : null]}>{item.label}</Text>
              <Icon name="chevron-forward" size={18} color={colors.textMuted} />
            </TouchableOpacity>
          ))}
        </View>

        {/* Logout */}
        <View style={[styles.menuGroup, styles.logoutGroup]}>
          <TouchableOpacity style={styles.menuRow} activeOpacity={0.7} onPress={handleLogout}>
            <View style={[styles.menuIconWrap, styles.logoutIconWrap]}>
              <Icon name="log-out-outline" size={22} color={colors.danger} />
            </View>
            <Text style={[styles.menuLabel, styles.logoutLabel]}>Logout</Text>
            <Icon name="chevron-forward" size={18} color={colors.textMuted} />
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.lg, backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.border },
  avatar: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.cream, alignItems: 'center', justifyContent: 'center' },
  userName: { ...typography.h3, color: colors.text },
  userEmail: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
  scroll: { flex: 1 },
  content: { padding: spacing.lg, paddingBottom: spacing.xxl },
  menuGroup: { backgroundColor: colors.surface, borderRadius: radius.lg, overflow: 'hidden', marginBottom: spacing.md },
  menuRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: spacing.md, paddingHorizontal: spacing.lg, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  menuIconWrap: { width: 36, height: 36, borderRadius: 10, backgroundColor: `${colors.primary}11`, alignItems: 'center', justifyContent: 'center', marginRight: spacing.md },
  menuLabel: { flex: 1, ...typography.body, color: colors.text, fontWeight: '600' },
  logoutGroup: { marginTop: spacing.md },
  logoutIconWrap: { backgroundColor: `${colors.danger}11` },
  logoutLabel: { color: colors.danger },
});
