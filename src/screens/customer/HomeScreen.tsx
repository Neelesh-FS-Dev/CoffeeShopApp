import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { CustomerStackParamList } from '../../navigation/types';
import { colors, spacing, typography, radius, shadow } from '../../theme';
import {
  Card,
  Loader,
  EmptyState,
  SectionHeader,
} from '../../components';
import { ProductCard } from '../../components/ProductCard';
import { productApi } from '../../api';
import { apiError } from '../../api/client';
import { useAppSelector } from '../../store';
import { selectCartCount } from '../../store/cartSlice';
import { Category, Product } from '../../types/models';

type Nav = NativeStackNavigationProp<CustomerStackParamList>;

export const HomeScreen: React.FC = () => {
  const navigation = useNavigation<Nav>();
  const cartItems = useAppSelector((s) => s.cart.items);
  const cartCount = selectCartCount(cartItems);
  const user = useAppSelector((s) => s.auth.user);

  const [categories, setCategories] = useState<Category[]>([]);
  const [featured, setFeatured] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const [catRes, featRes] = await Promise.all([
        productApi.categories(),
        productApi.list({ featured: true, limit: 10 }),
      ]);
      setCategories(catRes);
      setFeatured(featRes.items);
    } catch (e) {
      Alert.alert('Error', apiError(e));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const onRefresh = () => {
    setRefreshing(true);
    load();
  };

  if (loading) return <Loader label="Loading..." />;

  const greeting = user?.name ? `Hey, ${user.name} 👋` : 'Welcome back!';

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>{greeting}</Text>
          <Text style={styles.tagline}>What would you like today?</Text>
        </View>
        <View style={styles.headerIcons}>
          <TouchableOpacity
            style={styles.iconBtn}
            onPress={() => navigation.navigate('Notifications')}
          >
            <Icon name="notifications-outline" size={24} color={colors.text} />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.iconBtn}
            onPress={() => navigation.navigate('Cart')}
          >
            <Icon name="bag-outline" size={24} color={colors.text} />
            {cartCount > 0 && (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{cartCount}</Text>
              </View>
            )}
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
      >
        {/* Promo banner */}
        <Card style={styles.promo}>
          <View style={styles.promoContent}>
            <Icon name="cafe" size={32} color={colors.white} />
            <View style={styles.promoText}>
              <Text style={styles.promoTitle}>20% off today!</Text>
              <Text style={styles.promoSub}>Use code COFFEE20 at checkout</Text>
            </View>
          </View>
        </Card>

        {/* Categories */}
        <SectionHeader title="Categories" />
        {categories.length > 0 ? (
          <FlatList
            data={categories}
            horizontal
            keyExtractor={(item) => item.id}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.catList}
            renderItem={({ item }) => (
              <TouchableOpacity
                style={styles.catChip}
                onPress={() =>
                  navigation.navigate('Tabs', {
                    screen: 'MenuTab',
                    params: { categoryId: item.id },
                  })
                }
              >
                <Text style={styles.catChipText}>{item.name}</Text>
              </TouchableOpacity>
            )}
          />
        ) : null}

        {/* Featured products */}
        <SectionHeader
          title="Featured"
          action="See all"
          onAction={() => navigation.navigate('Tabs', { screen: 'MenuTab', params: {} })}
        />
        {featured.length === 0 ? (
          <EmptyState title="No featured items" subtitle="Check back soon!" />
        ) : (
          <FlatList
            data={featured}
            horizontal
            keyExtractor={(item) => item.id}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.featList}
            renderItem={({ item }) => (
              <View style={styles.featCard}>
                <ProductCard
                  product={item}
                  onPress={() => navigation.navigate('ProductDetail', { productId: item.id })}
                  onAdd={() => navigation.navigate('ProductDetail', { productId: item.id })}
                  horizontal={false}
                />
              </View>
            )}
          />
        )}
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
  greeting: { ...typography.h2, color: colors.text },
  tagline: { ...typography.body, color: colors.textSecondary, marginTop: 2 },
  headerIcons: { flexDirection: 'row', alignItems: 'center' },
  iconBtn: { marginLeft: spacing.md, position: 'relative' },
  badge: {
    position: 'absolute',
    top: -4,
    right: -6,
    backgroundColor: colors.danger,
    borderRadius: radius.pill,
    minWidth: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  badgeText: { color: colors.white, fontSize: 10, fontWeight: '700' },
  scroll: { paddingBottom: spacing.xxl },
  promo: {
    marginHorizontal: spacing.lg,
    marginTop: spacing.md,
    backgroundColor: colors.primary,
  },
  promoContent: { flexDirection: 'row', alignItems: 'center' },
  promoText: { marginLeft: spacing.md, flex: 1 },
  promoTitle: { ...typography.h3, color: colors.white },
  promoSub: { ...typography.body, color: colors.cream, marginTop: 2 },
  catList: { paddingHorizontal: spacing.lg, paddingBottom: spacing.sm },
  catChip: {
    backgroundColor: colors.surface,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    marginRight: spacing.sm,
    ...shadow.card,
  },
  catChipText: { ...typography.body, color: colors.text, fontWeight: '600' },
  featList: { paddingHorizontal: spacing.lg, paddingBottom: spacing.sm },
  featCard: { width: 200, marginRight: spacing.md },
});
