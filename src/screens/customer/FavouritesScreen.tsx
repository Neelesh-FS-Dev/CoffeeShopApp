import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Alert,
  RefreshControl,
  TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { CustomerStackParamList } from '../../navigation/types';
import { colors, spacing, typography } from '../../theme';
import { EmptyState, Loader } from '../../components';
import { ProductCard } from '../../components/ProductCard';
import { userApi } from '../../api';
import { apiError } from '../../api/client';
import { Product } from '../../types/models';

type Nav = NativeStackNavigationProp<CustomerStackParamList>;

export const FavouritesScreen: React.FC = () => {
  const navigation = useNavigation<Nav>();

  const [favourites, setFavourites] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await userApi.favourites();
      setFavourites(res.map((f) => ({ ...f.product, isFavourite: true })));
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

  const handleToggle = async (productId: string) => {
    try {
      await userApi.toggleFavourite(productId);
      setFavourites((prev) => prev.filter((p) => p.id !== productId));
    } catch (e) {
      Alert.alert('Error', apiError(e));
    }
  };

  if (loading) return <Loader label="Loading favourites..." />;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Icon name="chevron-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Favourites</Text>
        <View style={{ width: 24 }} />
      </View>

      {favourites.length === 0 ? (
        <EmptyState
          icon="heart-outline"
          title="No favourites yet"
          subtitle="Tap the heart on a product to save it here"
        />
      ) : (
        <FlatList
          data={favourites}
          keyExtractor={(item) => item.id}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
          }
          renderItem={({ item }) => (
            <View style={styles.cardWrap}>
              <ProductCard
                product={item}
                onPress={() => navigation.navigate('ProductDetail', { productId: item.id })}
                onToggleFavourite={() => handleToggle(item.id)}
                onAdd={() => navigation.navigate('ProductDetail', { productId: item.id })}
              />
            </View>
          )}
        />
      )}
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
  cardWrap: { width: 200, marginRight: spacing.md },
});
