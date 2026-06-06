import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Switch,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';
import DateTimePicker from '@react-native-community/datetimepicker';
import RazorpayCheckout from 'react-native-razorpay';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { CustomerStackParamList } from '../../navigation/types';
import { colors, spacing, typography, radius, shadow } from '../../theme';
import { Button, Card, Input, Loader, PillGroup } from '../../components';
import { cartToOrderLines, loyaltyApi, orderApi, paymentApi } from '../../api';
import { apiError } from '../../api/client';
import { useAppDispatch, useAppSelector } from '../../store';
import { clearCart, selectCartSubtotal, setRedeemPoints } from '../../store/cartSlice';
import { Address, PaymentMethod } from '../../types/models';
import { formatCurrency, formatDateTime } from '../../utils/format';

type Nav = NativeStackNavigationProp<CustomerStackParamList>;

const PAYMENT_OPTIONS: { label: string; value: PaymentMethod }[] = [
  { label: 'Razorpay', value: 'razorpay' },
  { label: 'Cash on Delivery', value: 'cod' },
  { label: 'Loyalty', value: 'loyalty' },
];

export const CheckoutScreen: React.FC = () => {
  const navigation = useNavigation<Nav>();
  const dispatch = useAppDispatch();
  const cart = useAppSelector((s) => s.cart);
  const user = useAppSelector((s) => s.auth.user);
  const subtotal = selectCartSubtotal(cart.items);

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('razorpay');
  const [selectedAddress, setSelectedAddress] = useState<Address | null>(
    user?.addresses?.find((a) => a.isDefault) ?? user?.addresses?.[0] ?? null
  );
  const [loyaltyBalance, setLoyaltyBalance] = useState<{ points: number; valueRupees: number } | null>(null);
  const [redeemEnabled, setRedeemEnabled] = useState(false);
  const [redeemPointsInput, setRedeemPointsInput] = useState('');
  const [scheduleEnabled, setScheduleEnabled] = useState(false);
  const [scheduledDate, setScheduledDate] = useState(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [notes, setNotes] = useState('');
  const [placing, setPlacing] = useState(false);

  const loadLoyalty = useCallback(async () => {
    try {
      const bal = await loyaltyApi.balance();
      setLoyaltyBalance({ points: bal.points, valueRupees: bal.valueRupees });
    } catch {
      // non-critical
    }
  }, []);

  useEffect(() => {
    loadLoyalty();
  }, [loadLoyalty]);

  const handleRedeemToggle = (val: boolean) => {
    setRedeemEnabled(val);
    if (!val) {
      setRedeemPointsInput('');
      dispatch(setRedeemPoints(0));
    }
  };

  const handleRedeemInput = (val: string) => {
    setRedeemPointsInput(val);
    const pts = parseInt(val, 10);
    if (!isNaN(pts) && loyaltyBalance) {
      const capped = Math.min(pts, loyaltyBalance.points);
      dispatch(setRedeemPoints(capped));
    } else {
      dispatch(setRedeemPoints(0));
    }
  };

  const handlePlaceOrder = async () => {
    if (cart.items.length === 0) {
      Alert.alert('Empty cart', 'Add items before placing an order.');
      return;
    }
    if (cart.orderType === 'delivery' && !selectedAddress) {
      Alert.alert('Address required', 'Please add a delivery address.');
      return;
    }
    if (cart.orderType === 'dine_in' && !cart.tableId) {
      Alert.alert('Table required', 'Please scan a table QR code first.');
      return;
    }

    setPlacing(true);
    try {
      const redeemPts = redeemEnabled ? (parseInt(redeemPointsInput, 10) || 0) : 0;

      const orderBody = {
        items: cartToOrderLines(cart.items),
        type: cart.orderType,
        tableId: cart.tableId ?? undefined,
        deliveryAddress: cart.orderType === 'delivery' && selectedAddress
          ? {
              line1: selectedAddress.line1,
              line2: selectedAddress.line2,
              city: selectedAddress.city,
              pincode: selectedAddress.pincode,
            }
          : undefined,
        couponCode: cart.couponCode ?? undefined,
        redeemPoints: redeemPts > 0 ? redeemPts : undefined,
        paymentMethod,
        scheduledFor: scheduleEnabled ? scheduledDate.toISOString() : undefined,
        notes: notes || undefined,
      };

      const order = await orderApi.create(orderBody);

      if (paymentMethod === 'razorpay') {
        const payOrder = await paymentApi.createOrder(order.id);
        try {
          const res = await RazorpayCheckout.open({
            key: payOrder.keyId,
            amount: payOrder.amount,
            currency: payOrder.currency || 'INR',
            order_id: payOrder.razorpayOrderId,
            name: 'Coffee Shop',
            prefill: {
              contact: user?.phone || '',
              name: user?.name || '',
            },
            theme: { color: colors.primary },
          });
          await paymentApi.verify({
            orderId: order.id,
            razorpayOrderId: payOrder.razorpayOrderId,
            razorpayPaymentId: res.razorpay_payment_id,
            razorpaySignature: res.razorpay_signature,
          });
        } catch (payErr: unknown) {
          // User cancelled or payment failed
          const msg = (payErr as { description?: string })?.description || 'Payment cancelled';
          Alert.alert('Payment', msg);
          setPlacing(false);
          return;
        }
      }

      dispatch(clearCart());
      navigation.replace('OrderTracking', { orderId: order.id });
    } catch (e) {
      Alert.alert('Order failed', apiError(e));
      setPlacing(false);
    }
  };

  if (placing) return <Loader label="Placing your order..." />;

  const total = Math.max(0, subtotal - cart.couponDiscount - (redeemEnabled ? cart.redeemPoints / 10 : 0));

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Icon name="chevron-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Checkout</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Order type info */}
        <Card style={styles.section}>
          <Text style={styles.sectionTitle}>Order Type</Text>
          <Text style={styles.orderTypeText}>
            {cart.orderType === 'dine_in' ? 'Dine-in' : cart.orderType === 'takeaway' ? 'Takeaway' : 'Delivery'}
          </Text>
        </Card>

        {/* Delivery address */}
        {cart.orderType === 'delivery' && (
          <Card style={styles.section}>
            <Text style={styles.sectionTitle}>Delivery Address</Text>
            {user?.addresses && user.addresses.length > 0 ? (
              user.addresses.map((addr) => (
                <TouchableOpacity
                  key={addr.id}
                  style={[styles.addressRow, selectedAddress?.id === addr.id && styles.addressSelected]}
                  onPress={() => setSelectedAddress(addr)}
                >
                  <View style={[styles.radio, selectedAddress?.id === addr.id && styles.radioActive]}>
                    {selectedAddress?.id === addr.id && (
                      <View style={styles.radioDot} />
                    )}
                  </View>
                  <View style={styles.addressInfo}>
                    <Text style={styles.addressLabel}>{addr.label}</Text>
                    <Text style={styles.addressLine}>
                      {addr.line1}{addr.line2 ? `, ${addr.line2}` : ''}, {addr.city} {addr.pincode}
                    </Text>
                  </View>
                </TouchableOpacity>
              ))
            ) : (
              <Button
                title="Add Address"
                variant="outline"
                onPress={() => navigation.navigate('AddressBook')}
              />
            )}
          </Card>
        )}

        {/* Dine-in table */}
        {cart.orderType === 'dine_in' && (
          <Card style={styles.section}>
            <Text style={styles.sectionTitle}>Table</Text>
            {cart.tableId ? (
              <View style={styles.tableRow}>
                <Icon name="qr-code" size={20} color={colors.success} />
                <Text style={styles.tableText}>Table scanned ({cart.tableId.slice(0, 8)}...)</Text>
              </View>
            ) : (
              <Button
                title="Scan Table QR"
                variant="outline"
                onPress={() => navigation.navigate('ScanTable')}
              />
            )}
          </Card>
        )}

        {/* Payment method */}
        <Card style={styles.section}>
          <Text style={styles.sectionTitle}>Payment Method</Text>
          <PillGroup
            options={PAYMENT_OPTIONS}
            value={paymentMethod}
            onChange={setPaymentMethod}
          />
        </Card>

        {/* Loyalty redemption */}
        {loyaltyBalance && loyaltyBalance.points > 0 && (
          <Card style={styles.section}>
            <View style={styles.loyaltyHeader}>
              <View>
                <Text style={styles.sectionTitle}>Redeem Loyalty Points</Text>
                <Text style={styles.loyaltyBalance}>
                  Available: {loyaltyBalance.points} pts (≈{formatCurrency(loyaltyBalance.valueRupees)})
                </Text>
              </View>
              <Switch
                value={redeemEnabled}
                onValueChange={handleRedeemToggle}
                trackColor={{ true: colors.primary }}
                thumbColor={colors.white}
              />
            </View>
            {redeemEnabled && (
              <Input
                label="Points to redeem"
                keyboardType="numeric"
                placeholder={`Max ${loyaltyBalance.points}`}
                value={redeemPointsInput}
                onChangeText={handleRedeemInput}
              />
            )}
          </Card>
        )}

        {/* Schedule order */}
        <Card style={styles.section}>
          <View style={styles.scheduleHeader}>
            <Text style={styles.sectionTitle}>Schedule Order</Text>
            <Switch
              value={scheduleEnabled}
              onValueChange={setScheduleEnabled}
              trackColor={{ true: colors.primary }}
              thumbColor={colors.white}
            />
          </View>
          {scheduleEnabled && (
            <View>
              <TouchableOpacity
                style={styles.dateBtn}
                onPress={() => setShowDatePicker(true)}
              >
                <Icon name="calendar-outline" size={18} color={colors.primary} />
                <Text style={styles.dateBtnText}>{formatDateTime(scheduledDate)}</Text>
              </TouchableOpacity>
              {showDatePicker && (
                <DateTimePicker
                  value={scheduledDate}
                  mode="datetime"
                  display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                  minimumDate={new Date()}
                  onChange={(_, date) => {
                    setShowDatePicker(Platform.OS === 'ios');
                    if (date) setScheduledDate(date);
                  }}
                />
              )}
            </View>
          )}
        </Card>

        {/* Notes */}
        <Input
          label="Order notes (optional)"
          placeholder="Any special instructions..."
          value={notes}
          onChangeText={setNotes}
          multiline
          style={styles.notesInput}
        />

        {/* Summary */}
        <Card style={styles.section}>
          <Text style={styles.sectionTitle}>Summary</Text>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Subtotal</Text>
            <Text style={styles.summaryValue}>{formatCurrency(subtotal)}</Text>
          </View>
          {cart.couponDiscount > 0 && (
            <View style={styles.summaryRow}>
              <Text style={[styles.summaryLabel, { color: colors.success }]}>Coupon ({cart.couponCode})</Text>
              <Text style={[styles.summaryValue, { color: colors.success }]}>−{formatCurrency(cart.couponDiscount)}</Text>
            </View>
          )}
          {redeemEnabled && cart.redeemPoints > 0 && (
            <View style={styles.summaryRow}>
              <Text style={[styles.summaryLabel, { color: colors.success }]}>Loyalty ({cart.redeemPoints} pts)</Text>
              <Text style={[styles.summaryValue, { color: colors.success }]}>−{formatCurrency(cart.redeemPoints / 10)}</Text>
            </View>
          )}
          <View style={[styles.summaryRow, styles.summaryTotal]}>
            <Text style={styles.totalLabel}>Total</Text>
            <Text style={styles.totalValue}>{formatCurrency(total)}</Text>
          </View>
        </Card>

        <Button
          title="Place Order"
          onPress={handlePlaceOrder}
          style={styles.placeBtn}
        />
      </ScrollView>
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
  scroll: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xxl },
  section: { marginTop: spacing.md },
  sectionTitle: { ...typography.title, color: colors.text, marginBottom: spacing.md },
  orderTypeText: { ...typography.body, color: colors.primary, fontWeight: '600', textTransform: 'capitalize' },
  addressRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.sm,
  },
  addressSelected: { borderColor: colors.primary, backgroundColor: `${colors.primary}11` },
  radio: {
    width: 20,
    height: 20,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
    marginTop: 2,
  },
  radioActive: { borderColor: colors.primary },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.primary },
  addressInfo: { flex: 1 },
  addressLabel: { ...typography.title, color: colors.text },
  addressLine: { ...typography.body, color: colors.textSecondary, marginTop: 2 },
  tableRow: { flexDirection: 'row', alignItems: 'center' },
  tableText: { ...typography.body, color: colors.success, marginLeft: spacing.sm, fontWeight: '600' },
  loyaltyHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.md },
  loyaltyBalance: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
  scheduleHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.sm },
  dateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.primary,
  },
  dateBtnText: { ...typography.body, color: colors.primary, marginLeft: spacing.sm },
  notesInput: { marginTop: spacing.md, height: 80, textAlignVertical: 'top', paddingTop: spacing.sm },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: spacing.sm },
  summaryLabel: { ...typography.body, color: colors.textSecondary },
  summaryValue: { ...typography.body, color: colors.text, fontWeight: '600' },
  summaryTotal: { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.md, marginTop: spacing.sm },
  totalLabel: { ...typography.title, color: colors.text },
  totalValue: { ...typography.h3, color: colors.primary },
  placeBtn: { marginTop: spacing.xl },
});
