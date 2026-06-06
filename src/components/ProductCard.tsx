import React from 'react';
import { View, Text, Image, StyleSheet, TouchableOpacity } from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import { colors, radius, spacing, typography, shadow } from '../theme';
import { Product } from '../types/models';
import { formatCurrency } from '../utils/format';

interface Props {
  product: Product;
  onPress: () => void;
  onToggleFavourite?: () => void;
  onAdd?: () => void;
  horizontal?: boolean;
}

const PLACEHOLDER = 'https://via.placeholder.com/300x200?text=Coffee';

export const ProductCard: React.FC<Props> = ({ product, onPress, onToggleFavourite, onAdd, horizontal }) => {
  return (
    <TouchableOpacity
      activeOpacity={0.9}
      onPress={onPress}
      style={[styles.card, horizontal ? styles.horizontal : styles.grid]}
    >
      <View>
        <Image source={{ uri: product.imageUrl || PLACEHOLDER }} style={horizontal ? styles.imgH : styles.imgGrid} />
        {!product.isAvailable && (
          <View style={styles.unavailable}>
            <Text style={styles.unavailableText}>Unavailable</Text>
          </View>
        )}
        {onToggleFavourite && (
          <TouchableOpacity style={styles.fav} onPress={onToggleFavourite}>
            <Icon
              name={product.isFavourite ? 'heart' : 'heart-outline'}
              size={18}
              color={product.isFavourite ? colors.danger : colors.white}
            />
          </TouchableOpacity>
        )}
      </View>
      <View style={styles.body}>
        <Text numberOfLines={1} style={styles.name}>
          {product.name}
        </Text>
        {product.ratingCount > 0 && (
          <View style={styles.rating}>
            <Icon name="star" size={12} color={colors.accent} />
            <Text style={styles.ratingText}>
              {product.ratingAvg.toFixed(1)} ({product.ratingCount})
            </Text>
          </View>
        )}
        <Text numberOfLines={2} style={styles.desc}>
          {product.description}
        </Text>
        <View style={styles.footer}>
          <Text style={styles.price}>{formatCurrency(product.basePrice)}</Text>
          {onAdd && product.isAvailable && (
            <TouchableOpacity style={styles.addBtn} onPress={onAdd}>
              <Icon name="add" size={18} color={colors.white} />
            </TouchableOpacity>
          )}
        </View>
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radius.lg, overflow: 'hidden', ...shadow.card },
  grid: { flex: 1, margin: spacing.sm },
  horizontal: { flexDirection: 'row', marginBottom: spacing.md },
  imgGrid: { width: '100%', height: 120, backgroundColor: colors.cream },
  imgH: { width: 110, height: 110, backgroundColor: colors.cream },
  unavailable: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: colors.overlay, alignItems: 'center', justifyContent: 'center' },
  unavailableText: { color: colors.white, ...typography.caption, fontWeight: '700' },
  fav: { position: 'absolute', top: spacing.sm, right: spacing.sm, backgroundColor: 'rgba(0,0,0,0.35)', borderRadius: radius.pill, padding: 6 },
  body: { padding: spacing.md, flex: 1 },
  name: { ...typography.title, color: colors.text },
  rating: { flexDirection: 'row', alignItems: 'center', marginTop: 2 },
  ratingText: { ...typography.caption, color: colors.textSecondary, marginLeft: 4 },
  desc: { ...typography.caption, color: colors.textMuted, marginTop: spacing.xs, flex: 1 },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: spacing.sm },
  price: { ...typography.title, color: colors.primary },
  addBtn: { backgroundColor: colors.primary, borderRadius: radius.pill, width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
});
