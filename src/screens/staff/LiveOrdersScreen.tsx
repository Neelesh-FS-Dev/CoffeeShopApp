import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { StaffStackParamList } from '../../navigation/types';
import { colors, spacing, typography, radius, shadow } from '../../theme';
import { Button, Loader, EmptyState, StatusBadge } from '../../components';
import { orderApi, adminApi } from '../../api';
import { apiError } from '../../api/client';
import { useAppDispatch } from '../../store';
import { logout } from '../../store/authSlice';
import { Order, OrderStatus } from '../../types/models';
import { formatCurrency, formatDateTime, ORDER_TYPE_LABEL } from '../../utils/format';
import { SocketEvents } from '../../services/socket';
import { useSocketEvent } from '../../hooks/useSocket';

type Props = NativeStackScreenProps<StaffStackParamList, 'LiveOrders'>;

interface DailySummary {
  orders: number;
  revenue: number;
  completed: number;
  cancelled: number;
}

interface BoardData {
  board: Record<string, Order[]>;
  total: number;
}

const COLUMNS: { key: OrderStatus; label: string; nextStatus: OrderStatus | null; actionLabel: string | null }[] = [
  { key: 'pending', label: 'Pending', nextStatus: 'accepted', actionLabel: 'Accept' },
  { key: 'accepted', label: 'Accepted', nextStatus: 'preparing', actionLabel: 'Start' },
  { key: 'preparing', label: 'Preparing', nextStatus: 'ready', actionLabel: 'Mark Ready' },
  { key: 'ready', label: 'Ready', nextStatus: 'completed', actionLabel: 'Complete' },
];

const COLUMN_ACCENT: Record<string, string> = {
  pending: colors.statusPending,
  accepted: colors.statusAccepted,
  preparing: colors.statusPreparing,
  ready: colors.statusReady,
};

export const LiveOrdersScreen: React.FC<Props> = ({ navigation }) => {
  const dispatch = useAppDispatch();
  const [boardData, setBoardData] = useState<BoardData | null>(null);
  const [summary, setSummary] = useState<DailySummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    try {
      const [board, sum] = await Promise.all([orderApi.live(), adminApi.dailySummary()]);
      setBoardData(board);
      setSummary(sum);
    } catch (e) {
      Alert.alert('Error', apiError(e));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useSocketEvent(SocketEvents.ORDER_NEW, () => fetchData());
  useSocketEvent(SocketEvents.ORDER_STATUS_UPDATE, () => fetchData());

  const handleAdvance = async (order: Order, nextStatus: OrderStatus) => {
    setUpdatingId(order.id);
    try {
      await orderApi.updateStatus(order.id, nextStatus);
      await fetchData();
    } catch (e) {
      Alert.alert('Update failed', apiError(e));
    } finally {
      setUpdatingId(null);
    }
  };

  const handleLogout = () => {
    Alert.alert('Logout', 'Are you sure you want to log out?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Logout', style: 'destructive', onPress: () => dispatch(logout()) },
    ]);
  };

  const onRefresh = () => {
    setRefreshing(true);
    fetchData();
  };

  if (loading) return <Loader label="Loading orders..." />;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Icon name="cafe" size={22} color={colors.primary} />
          <Text style={styles.headerTitle}>Live Orders</Text>
        </View>
        <View style={styles.headerRight}>
          <TouchableOpacity style={styles.headerBtn} onPress={() => navigation.navigate('MenuAvailability')}>
            <Icon name="fast-food-outline" size={20} color={colors.primary} />
          </TouchableOpacity>
          <TouchableOpacity style={styles.headerBtn} onPress={() => navigation.navigate('StaffBookings')}>
            <Icon name="calendar-outline" size={20} color={colors.primary} />
          </TouchableOpacity>
          <TouchableOpacity style={styles.headerBtn} onPress={handleLogout}>
            <Icon name="log-out-outline" size={20} color={colors.danger} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Summary strip */}
      {summary && (
        <View style={styles.summaryStrip}>
          <View style={styles.summaryItem}>
            <Text style={styles.summaryValue}>{summary.orders}</Text>
            <Text style={styles.summaryLabel}>Orders</Text>
          </View>
          <View style={styles.summaryDivider} />
          <View style={styles.summaryItem}>
            <Text style={styles.summaryValue}>{summary.completed}</Text>
            <Text style={styles.summaryLabel}>Completed</Text>
          </View>
          <View style={styles.summaryDivider} />
          <View style={styles.summaryItem}>
            <Text style={[styles.summaryValue, { color: colors.success }]}>{formatCurrency(summary.revenue)}</Text>
            <Text style={styles.summaryLabel}>Revenue</Text>
          </View>
          <View style={styles.summaryDivider} />
          <View style={styles.summaryItem}>
            <Text style={styles.summaryValue}>{boardData?.total ?? 0}</Text>
            <Text style={styles.summaryLabel}>Active</Text>
          </View>
        </View>
      )}

      {/* Kanban board */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.boardContainer}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {COLUMNS.map((col) => {
          const orders: Order[] = boardData?.board?.[col.key] ?? [];
          return (
            <View key={col.key} style={styles.column}>
              {/* Column header */}
              <View style={[styles.columnHeader, { borderLeftColor: COLUMN_ACCENT[col.key] }]}>
                <Text style={styles.columnTitle}>{col.label}</Text>
                <View style={[styles.columnBadge, { backgroundColor: COLUMN_ACCENT[col.key] }]}>
                  <Text style={styles.columnBadgeText}>{orders.length}</Text>
                </View>
              </View>

              <ScrollView showsVerticalScrollIndicator={false} style={styles.columnScroll}>
                {orders.length === 0 ? (
                  <View style={styles.emptyCol}>
                    <Icon name="checkmark-circle-outline" size={32} color={colors.border} />
                    <Text style={styles.emptyColText}>No orders</Text>
                  </View>
                ) : (
                  orders.map((order) => {
                    const itemCount = (order.items ?? []).reduce((n, i) => n + i.quantity, 0);
                    const isUpdating = updatingId === order.id;
                    return (
                      <View key={order.id} style={styles.orderCard}>
                        <View style={styles.cardRow}>
                          <Text style={styles.orderNumber}>{order.orderNumber}</Text>
                          <StatusBadge status={order.status} />
                        </View>
                        <Text style={styles.orderMeta}>
                          {ORDER_TYPE_LABEL[order.type]} · {itemCount} item{itemCount !== 1 ? 's' : ''}
                        </Text>
                        <Text style={styles.orderTime}>{formatDateTime(order.createdAt)}</Text>
                        <View style={styles.cardFooter}>
                          <Text style={styles.orderTotal}>{formatCurrency(order.total)}</Text>
                          <TouchableOpacity onPress={() => navigation.navigate('OrderDetail', { orderId: order.id })}>
                            <Text style={styles.viewLink}>View</Text>
                          </TouchableOpacity>
                        </View>
                        {col.nextStatus && col.actionLabel && (
                          <Button
                            title={col.actionLabel}
                            onPress={() => handleAdvance(order, col.nextStatus!)}
                            loading={isUpdating}
                            style={styles.actionBtn}
                          />
                        )}
                      </View>
                    );
                  })
                )}
              </ScrollView>
            </View>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
};

const COLUMN_WIDTH = 240;

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  headerTitle: { ...typography.h3, color: colors.text },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  headerBtn: { padding: spacing.sm },
  summaryStrip: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    marginBottom: spacing.sm,
  },
  summaryItem: { flex: 1, alignItems: 'center' },
  summaryValue: { ...typography.h3, color: colors.text },
  summaryLabel: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
  summaryDivider: { width: 1, backgroundColor: colors.border, marginHorizontal: spacing.sm },
  boardContainer: { padding: spacing.md, gap: spacing.md },
  column: {
    width: COLUMN_WIDTH,
    backgroundColor: colors.cream,
    borderRadius: radius.lg,
    padding: spacing.sm,
    maxHeight: '100%',
  },
  columnHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
    paddingLeft: spacing.sm,
    borderLeftWidth: 3,
  },
  columnTitle: { ...typography.title, color: colors.text },
  columnBadge: { borderRadius: radius.pill, minWidth: 22, height: 22, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  columnBadgeText: { ...typography.caption, color: colors.white, fontWeight: '700' },
  columnScroll: { flexGrow: 0 },
  emptyCol: { alignItems: 'center', paddingVertical: spacing.xl, gap: spacing.sm },
  emptyColText: { ...typography.caption, color: colors.textMuted },
  orderCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.sm,
    ...shadow.card,
  },
  cardRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.xs },
  orderNumber: { ...typography.title, color: colors.text },
  orderMeta: { ...typography.caption, color: colors.textSecondary },
  orderTime: { ...typography.caption, color: colors.textMuted, marginTop: 2 },
  cardFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: spacing.sm },
  orderTotal: { ...typography.title, color: colors.primary },
  viewLink: { ...typography.caption, color: colors.info, fontWeight: '600' },
  actionBtn: { marginTop: spacing.sm, height: 38 },
});
