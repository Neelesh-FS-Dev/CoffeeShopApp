import React, { useCallback, useState } from 'react';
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
import { useFocusEffect } from '@react-navigation/native';
import { AdminStackParamList } from '../../navigation/types';
import { colors, spacing, typography, radius } from '../../theme';
import { Card, Loader, SectionHeader, Button } from '../../components';
import { productApi } from '../../api';
import { apiError } from '../../api/client';
import { Category, Product } from '../../types/models';
import { formatCurrency } from '../../utils/format';

type Nav = NativeStackNavigationProp<AdminStackParamList>;

export const MenuManagerScreen: React.FC = () => {
  const navigation = useNavigation<Nav>();
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const [cats, prods] = await Promise.all([
        productApi.categories(),
        productApi.list({ limit: 100 }),
      ]);
      setCategories(cats);
      setProducts(prods.items);
    } catch (e) {
      Alert.alert('Error', apiError(e));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const onRefresh = () => { setRefreshing(true); load(); };

  const deleteCategory = (cat: Category) => {
    Alert.alert('Delete Category', `Delete "${cat.name}"? This cannot be undone.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive', onPress: async () => {
          try {
            await productApi.deleteCategory(cat.id);
            load();
          } catch (e) {
            Alert.alert('Error', apiError(e));
          }
        },
      },
    ]);
  };

  const deleteProduct = (prod: Product) => {
    Alert.alert('Delete Product', `Delete "${prod.name}"? This cannot be undone.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive', onPress: async () => {
          try {
            await productApi.remove(prod.id);
            load();
          } catch (e) {
            Alert.alert('Error', apiError(e));
          }
        },
      },
    ]);
  };

  if (loading) return <Loader label="Loading menu…" />;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
      >
        <Text style={styles.screenTitle}>Menu Manager</Text>

        {/* Categories */}
        <SectionHeader
          title="Categories"
          action="+ Add"
          onAction={() => navigation.navigate('CategoryForm', {})}
        />
        {categories.length === 0 ? (
          <Card><Text style={styles.empty}>No categories yet.</Text></Card>
        ) : (
          categories.map((cat) => (
            <Card key={cat.id} style={styles.itemCard}>
              <View style={styles.itemRow}>
                <View style={styles.itemInfo}>
                  <Text style={styles.itemName}>{cat.name}</Text>
                  {cat.description ? (
                    <Text style={styles.itemMeta} numberOfLines={1}>{cat.description}</Text>
                  ) : null}
                </View>
                <View style={styles.itemActions}>
                  <TouchableOpacity
                    style={styles.iconBtn}
                    onPress={() => navigation.navigate('CategoryForm', { categoryId: cat.id })}
                  >
                    <Icon name="create-outline" size={20} color={colors.primary} />
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.iconBtn} onPress={() => deleteCategory(cat)}>
                    <Icon name="trash-outline" size={20} color={colors.danger} />
                  </TouchableOpacity>
                </View>
              </View>
            </Card>
          ))
        )}

        {/* Products */}
        <SectionHeader
          title="Products"
          action="+ Add"
          onAction={() => navigation.navigate('ProductForm', {})}
        />
        {products.length === 0 ? (
          <Card><Text style={styles.empty}>No products yet.</Text></Card>
        ) : (
          products.map((prod) => (
            <Card key={prod.id} style={styles.itemCard}>
              <View style={styles.itemRow}>
                <View style={styles.itemInfo}>
                  <Text style={styles.itemName}>{prod.name}</Text>
                  <Text style={styles.itemMeta}>
                    {formatCurrency(prod.basePrice)} · {prod.isAvailable ? 'Available' : 'Unavailable'}
                  </Text>
                </View>
                <View style={styles.itemActions}>
                  <View style={[styles.availDot, { backgroundColor: prod.isAvailable ? colors.success : colors.danger }]} />
                  <TouchableOpacity
                    style={styles.iconBtn}
                    onPress={() => navigation.navigate('ProductForm', { productId: prod.id })}
                  >
                    <Icon name="create-outline" size={20} color={colors.primary} />
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.iconBtn} onPress={() => deleteProduct(prod)}>
                    <Icon name="trash-outline" size={20} color={colors.danger} />
                  </TouchableOpacity>
                </View>
              </View>
            </Card>
          ))
        )}

        <View style={styles.bottomPad} />
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  scroll: { flex: 1 },
  content: { padding: spacing.lg },
  screenTitle: { ...typography.h1, color: colors.text, marginBottom: spacing.sm },
  itemCard: { marginBottom: spacing.sm, padding: spacing.md },
  itemRow: { flexDirection: 'row', alignItems: 'center' },
  itemInfo: { flex: 1 },
  itemName: { ...typography.title, color: colors.text },
  itemMeta: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
  itemActions: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  iconBtn: { padding: spacing.xs },
  availDot: { width: 8, height: 8, borderRadius: 4, marginRight: spacing.xs },
  empty: { ...typography.body, color: colors.textMuted, textAlign: 'center', paddingVertical: spacing.sm },
  bottomPad: { height: spacing.xxl },
});
