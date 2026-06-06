import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
  Alert,
  Platform,
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { AdminStackParamList } from '../../navigation/types';
import { colors, spacing, typography, radius } from '../../theme';
import { Button, Card, Input, Loader, EmptyState, PillGroup, SectionHeader } from '../../components';
import { couponApi, productApi } from '../../api';
import { apiError } from '../../api/client';
import { Coupon, CouponType, Product } from '../../types/models';
import { formatCurrency, formatDate } from '../../utils/format';

type Nav = NativeStackNavigationProp<AdminStackParamList>;

const TYPE_OPTIONS: { label: string; value: CouponType }[] = [
  { label: 'Flat', value: 'flat' },
  { label: '%', value: 'percent' },
  { label: 'Free Item', value: 'free_item' },
  { label: 'Loyalty', value: 'loyalty_multiplier' },
];

export const CouponManagerScreen: React.FC = () => {
  useNavigation<Nav>();
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Form state
  const [code, setCode] = useState('');
  const [type, setType] = useState<CouponType>('flat');
  const [value, setValue] = useState('');
  const [minOrderValue, setMinOrderValue] = useState('');
  const [maxDiscount, setMaxDiscount] = useState('');
  const [freeProductId, setFreeProductId] = useState('');
  const [loyaltyMultiplier, setLoyaltyMultiplier] = useState('');
  const [expiresAt, setExpiresAt] = useState<Date | null>(null);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [creating, setCreating] = useState(false);

  const load = useCallback(async () => {
    try {
      const [list, prods] = await Promise.all([
        couponApi.list(),
        productApi.list({ limit: 100 }),
      ]);
      setCoupons(list);
      setProducts(prods.items);
    } catch (e) {
      Alert.alert('Error', apiError(e));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const onRefresh = () => { setRefreshing(true); load(); };

  const handleDelete = (coupon: Coupon) => {
    Alert.alert('Delete Coupon', `Delete coupon "${coupon.code}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive', onPress: async () => {
          try {
            await couponApi.remove(coupon.id);
            load();
          } catch (e) {
            Alert.alert('Error', apiError(e));
          }
        },
      },
    ]);
  };

  const handleCreate = async () => {
    if (!code.trim()) { Alert.alert('Validation', 'Coupon code is required.'); return; }

    const body: Partial<Coupon> = {
      code: code.trim().toUpperCase(),
      type,
      value: value ? Number(value) : 0,
      minOrderValue: minOrderValue ? Number(minOrderValue) : 0,
      maxDiscount: maxDiscount ? Number(maxDiscount) : undefined,
      loyaltyMultiplier: loyaltyMultiplier ? Number(loyaltyMultiplier) : 1,
      expiresAt: expiresAt ? expiresAt.toISOString() : undefined,
    } as Partial<Coupon>;

    if (type === 'free_item' && freeProductId) {
      (body as Record<string, unknown>).freeProductId = freeProductId;
    }

    setCreating(true);
    try {
      await couponApi.create(body);
      setCode(''); setValue(''); setMinOrderValue(''); setMaxDiscount('');
      setFreeProductId(''); setLoyaltyMultiplier(''); setExpiresAt(null);
      load();
    } catch (e) {
      Alert.alert('Error', apiError(e));
    } finally {
      setCreating(false);
    }
  };

  if (loading) return <Loader label="Loading coupons…" />;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.navBar}>
        <Text style={styles.navTitle}>Coupon Manager</Text>
      </View>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
      >
        {/* Create form */}
        <Card style={styles.formCard}>
          <SectionHeader title="Create Coupon" />
          <Input label="Code *" value={code} onChangeText={setCode} placeholder="SAVE20" autoCapitalize="characters" />
          <Text style={styles.fieldLabel}>Type</Text>
          <View style={styles.pillWrap}>
            <PillGroup options={TYPE_OPTIONS} value={type} onChange={setType} />
          </View>

          {(type === 'flat' || type === 'percent') && (
            <>
              <Input label={type === 'flat' ? 'Discount Amount (₹)' : 'Discount %'} value={value} onChangeText={setValue} keyboardType="numeric" placeholder="0" />
              <Input label="Min Order Value (₹)" value={minOrderValue} onChangeText={setMinOrderValue} keyboardType="numeric" placeholder="0" />
              {type === 'percent' && (
                <Input label="Max Discount (₹)" value={maxDiscount} onChangeText={setMaxDiscount} keyboardType="numeric" placeholder="Optional" />
              )}
            </>
          )}

          {type === 'free_item' && (
            <>
              <Text style={styles.fieldLabel}>Free Product</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.productScroll}>
                {products.map((p) => (
                  <TouchableOpacity
                    key={p.id}
                    style={[styles.productChip, freeProductId === p.id && styles.productChipActive]}
                    onPress={() => setFreeProductId(p.id)}
                  >
                    <Text style={[styles.productChipText, freeProductId === p.id && styles.productChipTextActive]} numberOfLines={1}>
                      {p.name}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </>
          )}

          {type === 'loyalty_multiplier' && (
            <Input label="Loyalty Multiplier" value={loyaltyMultiplier} onChangeText={setLoyaltyMultiplier} keyboardType="numeric" placeholder="2" />
          )}

          <TouchableOpacity style={styles.datePicker} onPress={() => setShowDatePicker(true)}>
            <Icon name="calendar-outline" size={18} color={colors.primary} />
            <Text style={styles.datePickerText}>
              {expiresAt ? `Expires: ${formatDate(expiresAt.toISOString())}` : 'Set Expiry (optional)'}
            </Text>
            {expiresAt && (
              <TouchableOpacity onPress={() => setExpiresAt(null)}>
                <Icon name="close-circle" size={16} color={colors.textMuted} />
              </TouchableOpacity>
            )}
          </TouchableOpacity>

          {showDatePicker && (
            <DateTimePicker
              value={expiresAt ?? new Date()}
              mode="date"
              minimumDate={new Date()}
              display={Platform.OS === 'ios' ? 'inline' : 'default'}
              onChange={(_, date) => {
                setShowDatePicker(Platform.OS === 'ios');
                if (date) setExpiresAt(date);
              }}
            />
          )}

          <Button title="Create Coupon" onPress={handleCreate} loading={creating} style={styles.createBtn} />
        </Card>

        {/* Coupon list */}
        <SectionHeader title={`Coupons (${coupons.length})`} />
        {coupons.length === 0 ? (
          <EmptyState icon="pricetag-outline" title="No coupons yet" subtitle="Create your first coupon above." />
        ) : (
          coupons.map((c) => (
            <Card key={c.id} style={styles.couponCard}>
              <View style={styles.couponHeader}>
                <Text style={styles.couponCode}>{c.code}</Text>
                <TouchableOpacity onPress={() => handleDelete(c)}>
                  <Icon name="trash-outline" size={18} color={colors.danger} />
                </TouchableOpacity>
              </View>
              <Text style={styles.couponDesc}>{c.description ?? c.type}</Text>
              <View style={styles.couponMeta}>
                <Text style={styles.couponMetaText}>
                  {c.type === 'flat' && `₹${c.value} off`}
                  {c.type === 'percent' && `${c.value}% off`}
                  {c.type === 'free_item' && 'Free item'}
                  {c.type === 'loyalty_multiplier' && `${c.loyaltyMultiplier}x loyalty`}
                </Text>
                {c.minOrderValue > 0 && (
                  <Text style={styles.couponMetaText}>Min: {formatCurrency(c.minOrderValue)}</Text>
                )}
                <Text style={styles.couponMetaText}>Used: {c.usedCount}</Text>
                {c.expiresAt && <Text style={styles.couponMetaText}>Exp: {formatDate(c.expiresAt)}</Text>}
              </View>
            </Card>
          ))
        )}
        <View style={{ height: spacing.xxl }} />
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  navBar: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md, backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.border },
  navTitle: { ...typography.h2, color: colors.text },
  scroll: { flex: 1 },
  content: { padding: spacing.lg },
  formCard: { marginBottom: spacing.md },
  fieldLabel: { ...typography.caption, color: colors.textSecondary, marginBottom: spacing.xs, fontWeight: '600' },
  pillWrap: { marginBottom: spacing.md },
  productScroll: { marginBottom: spacing.md },
  productChip: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.pill, backgroundColor: colors.cream, borderWidth: 1, borderColor: colors.border, marginRight: spacing.sm },
  productChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  productChipText: { ...typography.caption, color: colors.textSecondary, fontWeight: '600' },
  productChipTextActive: { color: colors.white },
  datePicker: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, marginBottom: spacing.md },
  datePickerText: { flex: 1, ...typography.body, color: colors.text },
  createBtn: { marginTop: spacing.xs },
  couponCard: { marginBottom: spacing.sm },
  couponHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.xs },
  couponCode: { ...typography.title, color: colors.primary, letterSpacing: 1 },
  couponDesc: { ...typography.caption, color: colors.textSecondary, marginBottom: spacing.sm },
  couponMeta: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  couponMetaText: { ...typography.caption, color: colors.textMuted, backgroundColor: colors.cream, paddingHorizontal: spacing.sm, paddingVertical: 3, borderRadius: radius.sm },
});
