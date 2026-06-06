import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Switch,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { StaffStackParamList } from '../../navigation/types';
import { colors, spacing, typography, radius, shadow } from '../../theme';
import { Input, Loader, EmptyState } from '../../components';
import { productApi } from '../../api';
import { apiError } from '../../api/client';
import { Product } from '../../types/models';

type Props = NativeStackScreenProps<StaffStackParamList, 'MenuAvailability'>;

export const MenuAvailabilityScreen: React.FC<Props> = ({ navigation }) => {
  const [products, setProducts] = useState<Product[]>([]);
  const [filtered, setFiltered] = useState<Product[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const fetchProducts = useCallback(async () => {
    try {
      const result = await productApi.list({ limit: 100 });
      setProducts(result.items);
      setFiltered(result.items);
    } catch (e) {
      Alert.alert('Error', apiError(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  useEffect(() => {
    const q = search.trim().toLowerCase();
    if (!q) {
      setFiltered(products);
    } else {
      setFiltered(
        products.filter(
          (p) =>
            p.name.toLowerCase().includes(q) ||
            (p.description ?? '').toLowerCase().includes(q)
        )
      );
    }
  }, [search, products]);

  const handleToggle = async (product: Product, value: boolean) => {
    setTogglingId(product.id);
    // Optimistic update
    const update = (list: Product[]) =>
      list.map((p) => (p.id === product.id ? { ...p, isAvailable: value } : p));
    setProducts((prev) => update(prev));
    setFiltered((prev) => update(prev));
    try {
      await productApi.setAvailability(product.id, value);
    } catch (e) {
      // Revert on error
      const revert = (list: Product[]) =>
        list.map((p) => (p.id === product.id ? { ...p, isAvailable: !value } : p));
      setProducts((prev) => revert(prev));
      setFiltered((prev) => revert(prev));
      Alert.alert('Update failed', apiError(e));
    } finally {
      setTogglingId(null);
    }
  };

  if (loading) return <Loader label="Loading menu..." />;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Icon name="arrow-back" size={22} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Menu Availability</Text>
        <View style={styles.headerRight}>
          <Text style={styles.countText}>
            {products.filter((p) => !p.isAvailable).length} unavailable
          </Text>
        </View>
      </View>

      {/* Search */}
      <View style={styles.searchWrap}>
        <Input
          placeholder="Search products..."
          value={search}
          onChangeText={setSearch}
          style={styles.searchInput}
        />
      </View>

      {filtered.length === 0 ? (
        <EmptyState
          icon="search-outline"
          title="No products found"
          subtitle="Try a different search term"
        />
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => (
            <View style={[styles.productRow, !item.isAvailable && styles.productRowUnavailable]}>
              <View style={styles.productInfo}>
                <Text style={[styles.productName, !item.isAvailable && styles.productNameMuted]}>
                  {item.name}
                </Text>
                {item.description ? (
                  <Text style={styles.productDesc} numberOfLines={1}>
                    {item.description}
                  </Text>
                ) : null}
                <Text style={styles.productPrice}>
                  ₹{Number(item.basePrice).toFixed(0)}
                </Text>
              </View>
              <View style={styles.switchWrap}>
                {!item.isAvailable && (
                  <Text style={styles.unavailableTag}>Off</Text>
                )}
                <Switch
                  value={item.isAvailable}
                  onValueChange={(val) => handleToggle(item, val)}
                  disabled={togglingId === item.id}
                  trackColor={{ false: colors.border, true: `${colors.primary}66` }}
                  thumbColor={item.isAvailable ? colors.primary : colors.textMuted}
                />
              </View>
            </View>
          )}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
        />
      )}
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
  headerRight: { alignItems: 'flex-end' },
  countText: { ...typography.caption, color: colors.danger, fontWeight: '600' },
  searchWrap: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.xs,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  searchInput: { marginBottom: 0 },
  listContent: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.xxl },
  productRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.md,
    ...shadow.card,
    marginVertical: spacing.xs,
  },
  productRowUnavailable: { opacity: 0.7, backgroundColor: colors.cream },
  productInfo: { flex: 1, marginRight: spacing.md },
  productName: { ...typography.title, color: colors.text },
  productNameMuted: { color: colors.textMuted, textDecorationLine: 'line-through' },
  productDesc: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
  productPrice: { ...typography.caption, color: colors.primary, fontWeight: '600', marginTop: spacing.xs },
  switchWrap: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  unavailableTag: {
    ...typography.caption,
    color: colors.danger,
    fontWeight: '700',
    backgroundColor: `${colors.danger}18`,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.pill,
  },
  separator: { height: 0 },
});
