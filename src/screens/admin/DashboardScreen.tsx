import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { AdminStackParamList } from '../../navigation/types';
import { colors, spacing, typography, radius, shadow } from '../../theme';
import { Card, Loader, SectionHeader } from '../../components';
import { adminApi } from '../../api';
import { apiError } from '../../api/client';
import { useAppDispatch, useAppSelector } from '../../store';
import { logout } from '../../store/authSlice';
import { formatCurrency } from '../../utils/format';

type Nav = NativeStackNavigationProp<AdminStackParamList>;

interface DashboardData {
  todayRevenue: number;
  todayOrders: number;
  newCustomers: number;
  activeOrders: number;
  totalProducts: number;
}

const QUICK_ACTIONS: {
  label: string;
  icon: string;
  action: (nav: Nav) => void;
}[] = [
  { label: 'Orders', icon: 'receipt-outline', action: (nav) => nav.navigate('AdminOrders') },
  { label: 'Menu', icon: 'fast-food-outline', action: (nav) => nav.navigate('AdminTabs', { screen: 'MenuManagerTab' }) },
  { label: 'Tables', icon: 'grid-outline', action: (nav) => nav.navigate('TableManager') },
  { label: 'Coupons', icon: 'pricetag-outline', action: (nav) => nav.navigate('CouponManager') },
  { label: 'Staff', icon: 'people-outline', action: (nav) => nav.navigate('StaffManager') },
  { label: 'Bookings', icon: 'calendar-outline', action: (nav) => nav.navigate('BookingsCalendar') },
  { label: 'Broadcast', icon: 'megaphone-outline', action: (nav) => nav.navigate('Broadcast') },
  { label: 'Shifts', icon: 'time-outline', action: (nav) => nav.navigate('ShiftScheduler') },
  { label: 'Analytics', icon: 'bar-chart-outline', action: (nav) => nav.navigate('AdminTabs', { screen: 'AnalyticsTab' }) },
];

export const DashboardScreen: React.FC = () => {
  const navigation = useNavigation<Nav>();
  const dispatch = useAppDispatch();
  const user = useAppSelector((s) => s.auth.user);
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const result = await adminApi.dashboard();
      setData(result);
    } catch (e) {
      Alert.alert('Error', apiError(e));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const onRefresh = () => { setRefreshing(true); load(); };

  const handleLogout = () => {
    Alert.alert('Logout', 'Are you sure you want to log out?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Logout', style: 'destructive', onPress: () => dispatch(logout()) },
    ]);
  };

  if (loading) return <Loader label="Loading dashboard…" />;

  const greeting = () => {
    const h = new Date().getHours();
    if (h < 12) return 'Good morning';
    if (h < 17) return 'Good afternoon';
    return 'Good evening';
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
      >
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.greeting}>{greeting()},</Text>
            <Text style={styles.name}>{user?.name ?? 'Admin'}</Text>
          </View>
          <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
            <Icon name="log-out-outline" size={22} color={colors.danger} />
          </TouchableOpacity>
        </View>

        {/* Stat cards */}
        <SectionHeader title="Today at a Glance" />
        <View style={styles.statsGrid}>
          <StatCard label="Revenue" value={formatCurrency(data?.todayRevenue ?? 0)} icon="cash-outline" color={colors.success} />
          <StatCard label="Orders" value={String(data?.todayOrders ?? 0)} icon="receipt-outline" color={colors.primary} />
          <StatCard label="New Customers" value={String(data?.newCustomers ?? 0)} icon="person-add-outline" color={colors.info} />
          <StatCard label="Active Orders" value={String(data?.activeOrders ?? 0)} icon="flame-outline" color={colors.warning} />
        </View>

        {/* Quick actions */}
        <SectionHeader title="Quick Actions" />
        <View style={styles.actionsGrid}>
          {QUICK_ACTIONS.map((a) => (
            <TouchableOpacity key={a.label} style={styles.actionItem} onPress={() => a.action(navigation)}>
              <View style={styles.actionIcon}>
                <Icon name={a.icon} size={24} color={colors.primary} />
              </View>
              <Text style={styles.actionLabel}>{a.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const StatCard: React.FC<{ label: string; value: string; icon: string; color: string }> = ({
  label, value, icon, color,
}) => (
  <Card style={styles.statCard}>
    <View style={[styles.statIcon, { backgroundColor: `${color}22` }]}>
      <Icon name={icon} size={20} color={color} />
    </View>
    <Text style={styles.statValue}>{value}</Text>
    <Text style={styles.statLabel}>{label}</Text>
  </Card>
);

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  scroll: { flex: 1 },
  content: { padding: spacing.lg, paddingBottom: spacing.xxl },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.md },
  greeting: { ...typography.body, color: colors.textSecondary },
  name: { ...typography.h2, color: colors.text },
  logoutBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: `${colors.danger}15`, alignItems: 'center', justifyContent: 'center' },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  statCard: { width: '47%', alignItems: 'center', paddingVertical: spacing.lg },
  statIcon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.sm },
  statValue: { ...typography.h2, color: colors.text },
  statLabel: { ...typography.caption, color: colors.textSecondary, marginTop: 2, textAlign: 'center' },
  actionsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  actionItem: { width: '30%', alignItems: 'center', backgroundColor: colors.surface, borderRadius: radius.lg, paddingVertical: spacing.lg, ...shadow.card },
  actionIcon: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.cream, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.sm },
  actionLabel: { ...typography.caption, color: colors.text, fontWeight: '600', textAlign: 'center' },
});
