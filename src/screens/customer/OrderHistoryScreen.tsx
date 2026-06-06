import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { CustomerStackParamList } from '../../navigation/types';
import { colors, spacing, typography } from '../../theme';
import { Button, EmptyState, Loader } from '../../components';
import { OrderCard } from '../../components/OrderCard';
import { orderApi, productApi } from '../../api';
import { apiError } from '../../api/client';
import { useAppDispatch } from '../../store';
import { addItem } from '../../store/cartSlice';
import { Order } from '../../types/models';

type Nav = NativeStackNavigationProp<CustomerStackParamList>;

export const OrderHistoryScreen: React.FC = () => {
  const navigation = useNavigation<Nav>();
  const dispatch = useAppDispatch();

  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loadingMore, setLoadingMore] = useState(false);
  const [reorderingId, setReorderingId] = useState<string | null>(null);

  const loadOrders = useCallback(async (pageNum = 1, append = false) => {
    try {
      const res = await orderApi.myOrders(pageNum);
      setTotalPages(res.totalPages);
      setOrders((prev) => (append ? [...prev, ...res.items] : res.items));
    } catch (e) {
      Alert.alert('Error', apiError(e));
    } finally {
      setLoading(false);
      setRefreshing(false);
      setLoadingMore(false);
    }
  }, []);

  useEffect(() => {
    loadOrders(1);
  }, [loadOrders]);

  const onRefresh = () => {
    setRefreshing(true);
    setPage(1);
    loadOrders(1);
  };

  const onEndReached = () => {
    if (loadingMore || page >= totalPages) return;
    const nextPage = page + 1;
    setPage(nextPage);
    setLoadingMore(true);
    loadOrders(nextPage, true);
  };

  const handleReorder = async (order: Order) => {
    setReorderingId(order.id);
    try {
      const { items } = await orderApi.reorder(order.id);
      // For each line, fetch product and dispatch addItem
      await Promise.all(
        items.map(async (line) => {
          try {
            const product = await productApi.get(line.productId);
            // Build CustomizationSelection from product groups by matching optionIds
            const selections = (line.customizations ?? []).flatMap((c) => {
              for (const group of product.customizationGroups ?? []) {
                const opt = group.options.find((o) => o.id === c.optionId);
                if (opt) {
                  return [{
                    groupId: group.id,
                    groupName: group.name,
                    optionId: opt.id,
                    optionName: opt.name,
                    priceDelta: opt.priceDelta,
                  }];
                }
              }
              return [];
            });
            dispatch(addItem({ product, selections, quantity: line.quantity, notes: line.notes ?? undefined }));
          } catch {
            // skip items we can't fetch
          }
        })
      );
      navigation.navigate('Cart');
    } catch (e) {
      Alert.alert('Reorder failed', apiError(e));
    } finally {
      setReorderingId(null);
    }
  };

  if (loading) return <Loader label="Loading orders..." />;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>Order History</Text>
      </View>

      {orders.length === 0 ? (
        <EmptyState
          icon="receipt-outline"
          title="No orders yet"
          subtitle="Your order history will appear here"
        />
      ) : (
        <FlatList
          data={orders}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          refreshing={refreshing}
          onRefresh={onRefresh}
          onEndReached={onEndReached}
          onEndReachedThreshold={0.3}
          ListFooterComponent={loadingMore ? <Loader label="Loading more..." /> : null}
          renderItem={({ item }) => (
            <View>
              <OrderCard
                order={item}
                onPress={() => navigation.navigate('OrderTracking', { orderId: item.id })}
              />
              {item.status === 'completed' && (
                <TouchableOpacity
                  style={styles.reorderBtn}
                  disabled={reorderingId === item.id}
                  onPress={() => handleReorder(item)}
                >
                  <Text style={styles.reorderText}>
                    {reorderingId === item.id ? 'Adding...' : 'Reorder'}
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          )}
        />
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  headerRow: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  title: { ...typography.h2, color: colors.text },
  list: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xxl },
  reorderBtn: {
    alignSelf: 'flex-end',
    marginTop: -spacing.md,
    marginBottom: spacing.md,
    marginRight: spacing.xs,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xs,
    backgroundColor: colors.cream,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.primary,
  },
  reorderText: { ...typography.caption, color: colors.primary, fontWeight: '700' },
});
