import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  RefreshControl,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { AdminStackParamList } from '../../navigation/types';
import { colors, spacing, typography } from '../../theme';
import { EmptyState, Loader, PillGroup } from '../../components';
import { OrderCard } from '../../components/OrderCard';
import { orderApi } from '../../api';
import { apiError } from '../../api/client';
import { Order } from '../../types/models';

type Nav = NativeStackNavigationProp<AdminStackParamList>;

type StatusFilter = 'all' | 'pending' | 'preparing' | 'ready' | 'completed' | 'cancelled';

const STATUS_OPTIONS: { label: string; value: StatusFilter }[] = [
  { label: 'All', value: 'all' },
  { label: 'Pending', value: 'pending' },
  { label: 'Preparing', value: 'preparing' },
  { label: 'Ready', value: 'ready' },
  { label: 'Done', value: 'completed' },
  { label: 'Cancelled', value: 'cancelled' },
];

export const AdminOrdersScreen: React.FC = () => {
  useNavigation<Nav>();
  const [orders, setOrders] = useState<Order[]>([]);
  const [status, setStatus] = useState<StatusFilter>('all');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const statusRef = useRef(status);
  statusRef.current = status;

  const load = useCallback(async (pageNum: number, filter: StatusFilter, replace: boolean) => {
    try {
      const params: { status?: string; page: number } = { page: pageNum };
      if (filter !== 'all') params.status = filter;
      const result = await orderApi.adminList(params);
      setOrders((prev) => replace ? result.items : [...prev, ...result.items]);
      setTotalPages(result.totalPages);
      setPage(result.page);
    } catch (e) {
      Alert.alert('Error', apiError(e));
    } finally {
      setLoading(false);
      setRefreshing(false);
      setLoadingMore(false);
    }
  }, []);

  useEffect(() => {
    setLoading(true);
    setOrders([]);
    load(1, status, true);
  }, [status, load]);

  const onRefresh = () => {
    setRefreshing(true);
    load(1, status, true);
  };

  const onStatusChange = (s: StatusFilter) => {
    setStatus(s);
  };

  const onEndReached = () => {
    if (loadingMore || page >= totalPages) return;
    setLoadingMore(true);
    load(page + 1, statusRef.current, false);
  };

  if (loading) return <Loader label="Loading orders…" />;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.navBar}>
        <Text style={styles.navTitle}>Orders</Text>
      </View>
      <View style={styles.filterWrap}>
        <PillGroup options={STATUS_OPTIONS} value={status} onChange={onStatusChange} />
      </View>
      <FlatList
        data={orders}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <OrderCard order={item} />}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
        onEndReached={onEndReached}
        onEndReachedThreshold={0.2}
        ListEmptyComponent={
          <EmptyState icon="receipt-outline" title="No orders" subtitle="No orders match this filter." />
        }
        ListFooterComponent={
          loadingMore ? <ActivityIndicator color={colors.primary} style={styles.moreLoader} /> : null
        }
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  navBar: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md, backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.border },
  navTitle: { ...typography.h2, color: colors.text },
  filterWrap: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md, backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.border },
  list: { padding: spacing.lg, paddingBottom: spacing.xxl },
  moreLoader: { marginVertical: spacing.lg },
});
