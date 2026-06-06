import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { CustomerStackParamList, CustomerTabParamList } from '../../navigation/types';
import { colors, spacing, typography, radius, shadow } from '../../theme';
import { Input, Loader, EmptyState } from '../../components';
import { ProductCard } from '../../components/ProductCard';
import { productApi } from '../../api';
import { apiError } from '../../api/client';
import { Category, Product } from '../../types/models';

type Nav = NativeStackNavigationProp<CustomerStackParamList>;
type MenuRoute = RouteProp<CustomerTabParamList, 'MenuTab'>;

export const MenuScreen: React.FC = () => {
  const navigation = useNavigation<Nav>();
  const route = useRoute<MenuRoute>();
  const initialCategoryId = route.params?.categoryId;

  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string | undefined>(initialCategoryId);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadingProducts, setLoadingProducts] = useState(false);

  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const loadCategories = useCallback(async () => {
    try {
      const cats = await productApi.categories();
      setCategories(cats);
    } catch (e) {
      Alert.alert('Error', apiError(e));
    } finally {
      setLoading(false);
    }
  }, []);

  const loadProducts = useCallback(async (categoryId?: string, searchText?: string) => {
    setLoadingProducts(true);
    try {
      const res = await productApi.list({
        categoryId: categoryId || undefined,
        search: searchText || undefined,
        limit: 50,
      });
      setProducts(res.items);
    } catch (e) {
      Alert.alert('Error', apiError(e));
    } finally {
      setLoadingProducts(false);
    }
  }, []);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  useEffect(() => {
    loadProducts(selectedCategory, search);
  }, [selectedCategory, loadProducts]);

  const handleSearch = (text: string) => {
    setSearch(text);
    if (searchTimer.current) clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => {
      loadProducts(selectedCategory, text);
    }, 400);
  };

  if (loading) return <Loader label="Loading menu..." />;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.searchRow}>
        <Input
          placeholder="Search coffee, snacks..."
          value={search}
          onChangeText={handleSearch}
          returnKeyType="search"
          onSubmitEditing={() => loadProducts(selectedCategory, search)}
          style={styles.searchInput}
        />
      </View>

      {/* Category chips */}
      <FlatList
        data={[{ id: '', name: 'All' } as Category, ...categories]}
        horizontal
        keyExtractor={(item) => item.id}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.catList}
        renderItem={({ item }) => {
          const active = (item.id === '' && !selectedCategory) || item.id === selectedCategory;
          return (
            <TouchableOpacity
              style={[styles.chip, active && styles.chipActive]}
              onPress={() => setSelectedCategory(item.id || undefined)}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>{item.name}</Text>
            </TouchableOpacity>
          );
        }}
      />

      {loadingProducts ? (
        <Loader label="Loading products..." />
      ) : products.length === 0 ? (
        <EmptyState icon="cafe-outline" title="No products found" subtitle="Try a different search or category" />
      ) : (
        <FlatList
          data={products}
          keyExtractor={(item) => item.id}
          numColumns={2}
          contentContainerStyle={styles.grid}
          renderItem={({ item }) => (
            <ProductCard
              product={item}
              onPress={() => navigation.navigate('ProductDetail', { productId: item.id })}
              onAdd={() => navigation.navigate('ProductDetail', { productId: item.id })}
            />
          )}
        />
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  searchRow: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.xs,
  },
  searchInput: { marginBottom: 0 },
  catList: { paddingHorizontal: spacing.lg, paddingVertical: spacing.sm },
  chip: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    marginRight: spacing.sm,
    ...shadow.card,
  },
  chipActive: { backgroundColor: colors.primary },
  chipText: { ...typography.body, color: colors.textSecondary, fontWeight: '600' },
  chipTextActive: { color: colors.white },
  grid: { paddingHorizontal: spacing.sm, paddingBottom: spacing.xxl },
});
