import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { CustomerStackParamList } from '../../navigation/types';
import { colors, spacing, typography, radius, shadow } from '../../theme';
import { Button, Card, EmptyState, Input, PillGroup, QuantityStepper } from '../../components';
import { couponApi } from '../../api';
import { apiError } from '../../api/client';
import { useAppDispatch, useAppSelector } from '../../store';
import {
  incrementItem,
  decrementItem,
  removeItem,
  setOrderType,
  applyCoupon,
  clearCoupon,
  selectCartSubtotal,
} from '../../store/cartSlice';
import { OrderType, CartItem } from '../../types/models';
import { formatCurrency } from '../../utils/format';

type Nav = NativeStackNavigationProp<CustomerStackParamList>;

const ORDER_TYPE_OPTIONS: { label: string; value: OrderType }[] = [
  { label: 'Dine-in', value: 'dine_in' },
  { label: 'Takeaway', value: 'takeaway' },
  { label: 'Delivery', value: 'delivery' },
];

export const CartScreen: React.FC = () => {
  const navigation = useNavigation<Nav>();
  const dispatch = useAppDispatch();
  const cart = useAppSelector((s) => s.cart);
  const subtotal = selectCartSubtotal(cart.items);

  const [couponInput, setCouponInput] = useState(cart.couponCode || '');
  const [couponLoading, setCouponLoading] = useState(false);

  const applyCouponCode = async () => {
    if (!couponInput.trim()) return;
    setCouponLoading(true);
    try {
      const res = await couponApi.validate(couponInput.trim(), subtotal);
      dispatch(applyCoupon({ code: res.code, discount: res.discount }));
      Alert.alert('Coupon applied!', res.description || `You save ${formatCurrency(res.discount)}`);
    } catch (e) {
      Alert.alert('Invalid coupon', apiError(e));
    } finally {
      setCouponLoading(false);
    }
  };

  const removeCoupon = () => {
    dispatch(clearCoupon());
    setCouponInput('');
  };

  const total = Math.max(0, subtotal - cart.couponDiscount);

  if (cart.items.length === 0) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()}>
            <Icon name="chevron-back" size={24} color={colors.text} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>My Cart</Text>
          <View style={{ width: 24 }} />
        </View>
        <EmptyState
          icon="bag-outline"
          title="Your cart is empty"
          subtitle="Add some delicious items to get started"
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Icon name="chevron-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>My Cart</Text>
        <View style={{ width: 24 }} />
      </View>

      <FlatList
        data={cart.items}
        keyExtractor={(item) => item.key}
        contentContainerStyle={styles.list}
        ListFooterComponent={
          <View>
            {/* Order type */}
            <Card style={styles.section}>
              <Text style={styles.sectionTitle}>Order Type</Text>
              <PillGroup
                options={ORDER_TYPE_OPTIONS}
                value={cart.orderType}
                onChange={(v) => dispatch(setOrderType(v))}
              />
            </Card>

            {/* Coupon */}
            <Card style={styles.section}>
              <Text style={styles.sectionTitle}>Coupon</Text>
              {cart.couponCode ? (
                <View style={styles.appliedCoupon}>
                  <Icon name="pricetag" size={16} color={colors.success} />
                  <Text style={styles.appliedCode}>{cart.couponCode}</Text>
                  <Text style={styles.appliedDiscount}>−{formatCurrency(cart.couponDiscount)}</Text>
                  <TouchableOpacity onPress={removeCoupon} style={styles.removeBtn}>
                    <Icon name="close-circle" size={18} color={colors.danger} />
                  </TouchableOpacity>
                </View>
              ) : (
                <View style={styles.couponRow}>
                  <View style={styles.couponInput}>
                    <Input
                      placeholder="Enter coupon code"
                      value={couponInput}
                      onChangeText={setCouponInput}
                      autoCapitalize="characters"
                    />
                  </View>
                  <Button
                    title="Apply"
                    onPress={applyCouponCode}
                    loading={couponLoading}
                    fullWidth={false}
                    style={styles.applyBtn}
                  />
                </View>
              )}
            </Card>

            {/* Summary */}
            <Card style={styles.section}>
              <Text style={styles.sectionTitle}>Summary</Text>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Subtotal</Text>
                <Text style={styles.summaryValue}>{formatCurrency(subtotal)}</Text>
              </View>
              {cart.couponDiscount > 0 && (
                <View style={styles.summaryRow}>
                  <Text style={[styles.summaryLabel, { color: colors.success }]}>Discount</Text>
                  <Text style={[styles.summaryValue, { color: colors.success }]}>
                    −{formatCurrency(cart.couponDiscount)}
                  </Text>
                </View>
              )}
              <View style={[styles.summaryRow, styles.summaryTotal]}>
                <Text style={styles.totalLabel}>Total</Text>
                <Text style={styles.totalValue}>{formatCurrency(total)}</Text>
              </View>
            </Card>

            <Button
              title="Proceed to Checkout"
              onPress={() => navigation.navigate('Checkout')}
              style={styles.checkoutBtn}
            />
          </View>
        }
        renderItem={({ item }: { item: CartItem }) => (
          <Card style={styles.cartItem}>
            <View style={styles.itemRow}>
              <View style={styles.itemInfo}>
                <Text style={styles.itemName}>{item.product.name}</Text>
                {item.selections.length > 0 && (
                  <Text style={styles.itemOptions}>
                    {item.selections.map((s) => s.optionName).join(', ')}
                  </Text>
                )}
                <Text style={styles.itemPrice}>{formatCurrency(item.unitPrice)}</Text>
              </View>
              <View style={styles.itemControls}>
                <TouchableOpacity onPress={() => dispatch(removeItem(item.key))} style={styles.deleteBtn}>
                  <Icon name="trash-outline" size={18} color={colors.danger} />
                </TouchableOpacity>
                <QuantityStepper
                  value={item.quantity}
                  min={1}
                  onChange={(v) => {
                    if (v < item.quantity) dispatch(decrementItem(item.key));
                    else dispatch(incrementItem(item.key));
                  }}
                />
              </View>
            </View>
          </Card>
        )}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  headerTitle: { ...typography.h3, color: colors.text },
  list: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xxl },
  cartItem: { marginBottom: spacing.md },
  itemRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  itemInfo: { flex: 1, marginRight: spacing.md },
  itemName: { ...typography.title, color: colors.text },
  itemOptions: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
  itemPrice: { ...typography.body, color: colors.primary, fontWeight: '600', marginTop: 4 },
  itemControls: { alignItems: 'flex-end' },
  deleteBtn: { marginBottom: spacing.sm },
  section: { marginTop: spacing.md },
  sectionTitle: { ...typography.title, color: colors.text, marginBottom: spacing.md },
  couponRow: { flexDirection: 'row', alignItems: 'flex-start' },
  couponInput: { flex: 1, marginRight: spacing.sm },
  applyBtn: { height: 50, paddingHorizontal: spacing.lg },
  appliedCoupon: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: `${colors.success}11`,
    padding: spacing.md,
    borderRadius: radius.md,
  },
  appliedCode: { ...typography.body, color: colors.success, fontWeight: '700', marginLeft: spacing.sm, flex: 1 },
  appliedDiscount: { ...typography.body, color: colors.success, fontWeight: '600' },
  removeBtn: { marginLeft: spacing.sm },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: spacing.sm },
  summaryLabel: { ...typography.body, color: colors.textSecondary },
  summaryValue: { ...typography.body, color: colors.text, fontWeight: '600' },
  summaryTotal: { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.md, marginTop: spacing.sm },
  totalLabel: { ...typography.title, color: colors.text },
  totalValue: { ...typography.h3, color: colors.primary },
  checkoutBtn: { marginTop: spacing.xl },
});
