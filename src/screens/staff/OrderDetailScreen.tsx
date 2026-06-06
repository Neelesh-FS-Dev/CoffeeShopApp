import React, { useCallback, useEffect, useState } from 'react';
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
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { StaffStackParamList } from '../../navigation/types';
import { colors, spacing, typography, radius, shadow } from '../../theme';
import { Button, Card, Loader, EmptyState, StatusBadge } from '../../components';
import { orderApi } from '../../api';
import { apiError } from '../../api/client';
import { Order, OrderStatus } from '../../types/models';
import { formatCurrency, formatDateTime, ORDER_TYPE_LABEL } from '../../utils/format';

type Props = NativeStackScreenProps<StaffStackParamList, 'OrderDetail'>;

/* Valid next statuses for each status */
const NEXT_ACTIONS: Partial<Record<OrderStatus, { status: OrderStatus; label: string; variant: 'primary' | 'secondary' | 'danger' }[]>> = {
  pending: [
    { status: 'accepted', label: 'Accept Order', variant: 'primary' },
    { status: 'cancelled', label: 'Cancel', variant: 'danger' },
  ],
  accepted: [
    { status: 'preparing', label: 'Start Preparing', variant: 'primary' },
    { status: 'cancelled', label: 'Cancel', variant: 'danger' },
  ],
  preparing: [
    { status: 'ready', label: 'Mark Ready', variant: 'primary' },
    { status: 'cancelled', label: 'Cancel', variant: 'danger' },
  ],
  ready: [
    { status: 'completed', label: 'Mark Completed', variant: 'primary' },
    { status: 'cancelled', label: 'Cancel', variant: 'danger' },
  ],
};

const PAYMENT_METHOD_LABEL: Record<string, string> = {
  razorpay: 'Razorpay',
  cod: 'Cash on Delivery',
  loyalty: 'Loyalty Points',
};

const PAYMENT_STATUS_LABEL: Record<string, string> = {
  pending: 'Pending',
  paid: 'Paid',
  failed: 'Failed',
  refunded: 'Refunded',
};

export const OrderDetailScreen: React.FC<Props> = ({ route, navigation }) => {
  const { orderId } = route.params;
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [updatingStatus, setUpdatingStatus] = useState<string | null>(null);

  const fetchOrder = useCallback(async () => {
    try {
      const data = await orderApi.get(orderId);
      setOrder(data);
    } catch (e) {
      Alert.alert('Error', apiError(e));
    } finally {
      setLoading(false);
    }
  }, [orderId]);

  useEffect(() => {
    fetchOrder();
  }, [fetchOrder]);

  const handleStatusChange = async (nextStatus: OrderStatus) => {
    setUpdatingStatus(nextStatus);
    try {
      await orderApi.updateStatus(orderId, nextStatus);
      await fetchOrder();
    } catch (e) {
      Alert.alert('Update failed', apiError(e));
    } finally {
      setUpdatingStatus(null);
    }
  };

  if (loading) return <Loader label="Loading order..." />;
  if (!order) return <EmptyState icon="receipt-outline" title="Order not found" />;

  const actions = NEXT_ACTIONS[order.status] ?? [];

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Icon name="arrow-back" size={22} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{order.orderNumber}</Text>
        <TouchableOpacity
          style={styles.scanBtn}
          onPress={() => navigation.navigate('ScanTable', { orderId: order.id })}
        >
          <Icon name="qr-code-outline" size={22} color={colors.primary} />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* Status row */}
        <Card style={styles.card}>
          <View style={styles.statusRow}>
            <StatusBadge status={order.status} />
            <Text style={styles.typeLabel}>{ORDER_TYPE_LABEL[order.type]}</Text>
          </View>
          <Text style={styles.timeText}>{formatDateTime(order.createdAt)}</Text>
        </Card>

        {/* Customer info */}
        {order.customer && (
          <Card style={styles.card}>
            <Text style={styles.sectionTitle}>Customer</Text>
            <View style={styles.infoRow}>
              <Icon name="person-outline" size={16} color={colors.textSecondary} />
              <Text style={styles.infoText}>{order.customer.name ?? 'Guest'}</Text>
            </View>
            {order.customer.phone ? (
              <View style={styles.infoRow}>
                <Icon name="call-outline" size={16} color={colors.textSecondary} />
                <Text style={styles.infoText}>{order.customer.phone}</Text>
              </View>
            ) : null}
          </Card>
        )}

        {/* Table */}
        {order.table && (
          <Card style={styles.card}>
            <Text style={styles.sectionTitle}>Table</Text>
            <View style={styles.infoRow}>
              <Icon name="grid-outline" size={16} color={colors.textSecondary} />
              <Text style={styles.infoText}>{order.table.label}</Text>
            </View>
          </Card>
        )}

        {/* Delivery address */}
        {order.type === 'delivery' && order.deliveryAddress && (
          <Card style={styles.card}>
            <Text style={styles.sectionTitle}>Delivery Address</Text>
            <View style={styles.infoRow}>
              <Icon name="location-outline" size={16} color={colors.textSecondary} />
              <Text style={styles.infoText}>
                {order.deliveryAddress.line1}
                {order.deliveryAddress.line2 ? `, ${order.deliveryAddress.line2}` : ''}
                {`, ${order.deliveryAddress.city} - ${order.deliveryAddress.pincode}`}
              </Text>
            </View>
          </Card>
        )}

        {/* Items */}
        <Card style={styles.card}>
          <Text style={styles.sectionTitle}>Items</Text>
          {(order.items ?? []).map((item) => (
            <View key={item.id} style={styles.itemRow}>
              <View style={styles.itemLeft}>
                <Text style={styles.itemName}>{item.productName}</Text>
                {item.customizations.length > 0 && (
                  <View style={styles.customizations}>
                    {item.customizations.map((c, idx) => (
                      <Text key={idx} style={styles.customizationText}>
                        {c.groupName}: {c.optionName}
                      </Text>
                    ))}
                  </View>
                )}
                {item.notes ? (
                  <Text style={styles.itemNotes}>Note: {item.notes}</Text>
                ) : null}
              </View>
              <View style={styles.itemRight}>
                <Text style={styles.itemQty}>x{item.quantity}</Text>
                <Text style={styles.itemTotal}>{formatCurrency(item.lineTotal)}</Text>
              </View>
            </View>
          ))}
          {order.notes ? (
            <View style={styles.orderNotesBox}>
              <Icon name="document-text-outline" size={14} color={colors.textSecondary} />
              <Text style={styles.orderNotesText}>{order.notes}</Text>
            </View>
          ) : null}
        </Card>

        {/* Money summary */}
        <Card style={styles.card}>
          <Text style={styles.sectionTitle}>Summary</Text>
          <View style={styles.moneyRow}>
            <Text style={styles.moneyLabel}>Subtotal</Text>
            <Text style={styles.moneyValue}>{formatCurrency(order.subtotal)}</Text>
          </View>
          {order.discount > 0 && (
            <View style={styles.moneyRow}>
              <Text style={styles.moneyLabel}>
                Discount{order.couponCode ? ` (${order.couponCode})` : ''}
              </Text>
              <Text style={[styles.moneyValue, { color: colors.success }]}>-{formatCurrency(order.discount)}</Text>
            </View>
          )}
          {order.loyaltyRedeemed > 0 && (
            <View style={styles.moneyRow}>
              <Text style={styles.moneyLabel}>Loyalty Redeemed</Text>
              <Text style={[styles.moneyValue, { color: colors.success }]}>-{formatCurrency(order.loyaltyRedeemed)}</Text>
            </View>
          )}
          {order.deliveryFee > 0 && (
            <View style={styles.moneyRow}>
              <Text style={styles.moneyLabel}>Delivery Fee</Text>
              <Text style={styles.moneyValue}>{formatCurrency(order.deliveryFee)}</Text>
            </View>
          )}
          {order.tax > 0 && (
            <View style={styles.moneyRow}>
              <Text style={styles.moneyLabel}>Tax</Text>
              <Text style={styles.moneyValue}>{formatCurrency(order.tax)}</Text>
            </View>
          )}
          <View style={[styles.moneyRow, styles.totalRow]}>
            <Text style={styles.totalLabel}>Total</Text>
            <Text style={styles.totalValue}>{formatCurrency(order.total)}</Text>
          </View>
          <View style={styles.paymentRow}>
            <Text style={styles.paymentLabel}>
              {PAYMENT_METHOD_LABEL[order.paymentMethod] ?? order.paymentMethod}
            </Text>
            <Text
              style={[
                styles.paymentStatus,
                { color: order.paymentStatus === 'paid' ? colors.success : colors.warning },
              ]}
            >
              {PAYMENT_STATUS_LABEL[order.paymentStatus] ?? order.paymentStatus}
            </Text>
          </View>
        </Card>

        {/* Attach table button */}
        <Button
          title="Attach to Table (Scan QR)"
          variant="outline"
          onPress={() => navigation.navigate('ScanTable', { orderId: order.id })}
          style={styles.scanTableBtn}
        />

        {/* Action buttons */}
        {actions.map((action) => (
          <Button
            key={action.status}
            title={action.label}
            variant={action.variant}
            loading={updatingStatus === action.status}
            disabled={updatingStatus !== null}
            onPress={() => handleStatusChange(action.status)}
            style={styles.actionBtn}
          />
        ))}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  backBtn: { padding: spacing.xs, marginRight: spacing.sm },
  headerTitle: { ...typography.h3, color: colors.text, flex: 1 },
  scanBtn: { padding: spacing.xs },
  content: { padding: spacing.lg, gap: spacing.sm, paddingBottom: spacing.xxl },
  card: { marginBottom: 0 },
  statusRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  typeLabel: { ...typography.body, color: colors.textSecondary, fontWeight: '600' },
  timeText: { ...typography.caption, color: colors.textMuted, marginTop: spacing.xs },
  sectionTitle: { ...typography.title, color: colors.text, marginBottom: spacing.sm },
  infoRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm, marginBottom: spacing.xs },
  infoText: { ...typography.body, color: colors.text, flex: 1 },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  itemLeft: { flex: 1, marginRight: spacing.sm },
  itemName: { ...typography.body, color: colors.text, fontWeight: '600' },
  customizations: { marginTop: 2 },
  customizationText: { ...typography.caption, color: colors.textSecondary },
  itemNotes: { ...typography.caption, color: colors.textMuted, fontStyle: 'italic', marginTop: 2 },
  itemRight: { alignItems: 'flex-end' },
  itemQty: { ...typography.caption, color: colors.textSecondary },
  itemTotal: { ...typography.body, color: colors.text, fontWeight: '600' },
  orderNotesBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.xs,
    marginTop: spacing.sm,
    backgroundColor: colors.cream,
    borderRadius: radius.sm,
    padding: spacing.sm,
  },
  orderNotesText: { ...typography.caption, color: colors.textSecondary, flex: 1 },
  moneyRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: spacing.xs },
  moneyLabel: { ...typography.body, color: colors.textSecondary },
  moneyValue: { ...typography.body, color: colors.text },
  totalRow: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.sm,
    marginTop: spacing.xs,
    marginBottom: spacing.sm,
  },
  totalLabel: { ...typography.title, color: colors.text },
  totalValue: { ...typography.h3, color: colors.primary },
  paymentRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  paymentLabel: { ...typography.caption, color: colors.textSecondary },
  paymentStatus: { ...typography.caption, fontWeight: '700' },
  scanTableBtn: { marginBottom: spacing.sm },
  actionBtn: { marginBottom: spacing.sm },
});
