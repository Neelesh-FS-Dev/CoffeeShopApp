import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Image,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { CustomerStackParamList } from '../../navigation/types';
import { colors, spacing, typography, radius, shadow } from '../../theme';
import { Button, Input, Loader, QuantityStepper } from '../../components';
import { productApi, userApi } from '../../api';
import { apiError } from '../../api/client';
import { useAppDispatch } from '../../store';
import { addItem } from '../../store/cartSlice';
import { CustomizationGroup, CustomizationSelection, Product } from '../../types/models';
import { formatCurrency } from '../../utils/format';

type Props = NativeStackScreenProps<CustomerStackParamList, 'ProductDetail'>;

const PLACEHOLDER = 'https://via.placeholder.com/600x400?text=Coffee';

export const ProductDetailScreen: React.FC<Props> = ({ route, navigation }) => {
  const { productId } = route.params;
  const dispatch = useAppDispatch();

  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [selections, setSelections] = useState<CustomizationSelection[]>([]);
  const [quantity, setQuantity] = useState(1);
  const [notes, setNotes] = useState('');
  const [isFavourite, setIsFavourite] = useState(false);

  const load = useCallback(async () => {
    try {
      const p = await productApi.get(productId);
      setProduct(p);
      setIsFavourite(!!p.isFavourite);

      // Pre-select defaults
      const defaultSelections: CustomizationSelection[] = [];
      for (const group of p.customizationGroups ?? []) {
        for (const opt of group.options) {
          if (opt.isDefault) {
            defaultSelections.push({
              groupId: group.id,
              groupName: group.name,
              optionId: opt.id,
              optionName: opt.name,
              priceDelta: opt.priceDelta,
            });
          }
        }
      }
      setSelections(defaultSelections);
    } catch (e) {
      Alert.alert('Error', apiError(e));
    } finally {
      setLoading(false);
    }
  }, [productId]);

  useEffect(() => {
    load();
  }, [load]);

  const handleOptionSelect = (group: CustomizationGroup, optionId: string) => {
    const option = group.options.find((o) => o.id === optionId);
    if (!option) return;

    const sel: CustomizationSelection = {
      groupId: group.id,
      groupName: group.name,
      optionId: option.id,
      optionName: option.name,
      priceDelta: option.priceDelta,
    };

    if (group.multiSelect) {
      // Toggle
      const exists = selections.find((s) => s.groupId === group.id && s.optionId === optionId);
      if (exists) {
        setSelections((prev) => prev.filter((s) => !(s.groupId === group.id && s.optionId === optionId)));
      } else {
        setSelections((prev) => [...prev, sel]);
      }
    } else {
      // Single select — replace group selection
      setSelections((prev) => [...prev.filter((s) => s.groupId !== group.id), sel]);
    }
  };

  const isOptionSelected = (groupId: string, optionId: string) =>
    selections.some((s) => s.groupId === groupId && s.optionId === optionId);

  const unitPrice = product
    ? product.basePrice + selections.reduce((sum, s) => sum + s.priceDelta, 0)
    : 0;

  const handleAddToCart = () => {
    if (!product) return;

    // Validate required groups
    for (const group of product.customizationGroups ?? []) {
      if (group.required) {
        const hasSelection = selections.some((s) => s.groupId === group.id);
        if (!hasSelection) {
          Alert.alert('Required', `Please select an option for "${group.name}"`);
          return;
        }
      }
    }

    dispatch(addItem({ product, selections, quantity, notes: notes || undefined }));
    navigation.goBack();
  };

  const handleToggleFavourite = async () => {
    if (!product) return;
    try {
      const res = await userApi.toggleFavourite(product.id);
      setIsFavourite(res.isFavourite);
    } catch (e) {
      Alert.alert('Error', apiError(e));
    }
  };

  if (loading) return <Loader label="Loading product..." />;
  if (!product) return null;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Image + back/fav */}
        <View>
          <Image source={{ uri: product.imageUrl || PLACEHOLDER }} style={styles.image} />
          <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
            <Icon name="chevron-back" size={24} color={colors.text} />
          </TouchableOpacity>
          <TouchableOpacity style={styles.favBtn} onPress={handleToggleFavourite}>
            <Icon
              name={isFavourite ? 'heart' : 'heart-outline'}
              size={24}
              color={isFavourite ? colors.danger : colors.white}
            />
          </TouchableOpacity>
        </View>

        <View style={styles.body}>
          {/* Name + rating */}
          <View style={styles.nameRow}>
            <Text style={styles.name}>{product.name}</Text>
            {product.ratingCount > 0 && (
              <View style={styles.rating}>
                <Icon name="star" size={14} color={colors.accent} />
                <Text style={styles.ratingText}>
                  {product.ratingAvg.toFixed(1)} ({product.ratingCount})
                </Text>
              </View>
            )}
          </View>

          <Text style={styles.basePrice}>{formatCurrency(product.basePrice)}</Text>

          {product.description ? (
            <Text style={styles.description}>{product.description}</Text>
          ) : null}

          {/* Customization groups */}
          {(product.customizationGroups ?? []).map((group) => (
            <View key={group.id} style={styles.group}>
              <View style={styles.groupHeader}>
                <Text style={styles.groupName}>{group.name}</Text>
                {group.required && (
                  <View style={styles.requiredBadge}>
                    <Text style={styles.requiredText}>Required</Text>
                  </View>
                )}
              </View>
              {group.options.map((option) => {
                const selected = isOptionSelected(group.id, option.id);
                return (
                  <TouchableOpacity
                    key={option.id}
                    style={[styles.option, selected && styles.optionSelected]}
                    onPress={() => handleOptionSelect(group, option.id)}
                    disabled={!option.isAvailable}
                  >
                    <View style={styles.optionLeft}>
                      <View style={[styles.selector, selected && styles.selectorActive]}>
                        {selected && (
                          <Icon
                            name={group.multiSelect ? 'checkmark' : 'ellipse'}
                            size={12}
                            color={colors.white}
                          />
                        )}
                      </View>
                      <Text style={[styles.optionName, !option.isAvailable && styles.optionUnavailable]}>
                        {option.name}
                      </Text>
                    </View>
                    {option.priceDelta !== 0 && (
                      <Text style={styles.optionDelta}>
                        {option.priceDelta > 0 ? '+' : ''}
                        {formatCurrency(option.priceDelta)}
                      </Text>
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          ))}

          {/* Notes */}
          <Input
            label="Special instructions (optional)"
            placeholder="e.g. less sugar, extra hot..."
            value={notes}
            onChangeText={setNotes}
            multiline
            style={styles.notesInput}
          />

          {/* Quantity */}
          <View style={styles.qtyRow}>
            <Text style={styles.qtyLabel}>Quantity</Text>
            <QuantityStepper value={quantity} onChange={setQuantity} min={1} />
          </View>
        </View>

        {/* Bottom spacer for sticky bar */}
        <View style={{ height: 90 }} />
      </ScrollView>

      {/* Sticky bottom bar */}
      <View style={styles.bottomBar}>
        <View style={styles.priceBlock}>
          <Text style={styles.priceLabel}>Total</Text>
          <Text style={styles.totalPrice}>{formatCurrency(unitPrice * quantity)}</Text>
        </View>
        <Button
          title="Add to Cart"
          onPress={handleAddToCart}
          style={styles.addBtn}
          fullWidth={false}
        />
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  scroll: { paddingBottom: spacing.md },
  image: { width: '100%', height: 280, backgroundColor: colors.cream },
  backBtn: {
    position: 'absolute',
    top: spacing.lg,
    left: spacing.lg,
    backgroundColor: colors.surface,
    borderRadius: radius.pill,
    padding: spacing.sm,
    ...shadow.card,
  },
  favBtn: {
    position: 'absolute',
    top: spacing.lg,
    right: spacing.lg,
    backgroundColor: 'rgba(0,0,0,0.4)',
    borderRadius: radius.pill,
    padding: spacing.sm,
  },
  body: { padding: spacing.lg },
  nameRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
  name: { ...typography.h2, color: colors.text, flex: 1 },
  rating: { flexDirection: 'row', alignItems: 'center', marginLeft: spacing.sm },
  ratingText: { ...typography.caption, color: colors.textSecondary, marginLeft: 4 },
  basePrice: { ...typography.h3, color: colors.primary, marginTop: spacing.xs },
  description: { ...typography.body, color: colors.textSecondary, marginTop: spacing.md, lineHeight: 22 },
  group: {
    marginTop: spacing.lg,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    ...shadow.card,
  },
  groupHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.md },
  groupName: { ...typography.title, color: colors.text, flex: 1 },
  requiredBadge: {
    backgroundColor: `${colors.primary}22`,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.pill,
  },
  requiredText: { ...typography.caption, color: colors.primary, fontWeight: '700' },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    marginBottom: spacing.xs,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
  },
  optionSelected: { borderColor: colors.primary, backgroundColor: `${colors.primary}11` },
  optionLeft: { flexDirection: 'row', alignItems: 'center' },
  selector: {
    width: 20,
    height: 20,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.sm,
  },
  selectorActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  optionName: { ...typography.body, color: colors.text },
  optionUnavailable: { color: colors.textMuted },
  optionDelta: { ...typography.body, color: colors.primaryLight, fontWeight: '600' },
  notesInput: { marginTop: spacing.lg, height: 80, textAlignVertical: 'top', paddingTop: spacing.sm },
  qtyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.lg,
  },
  qtyLabel: { ...typography.title, color: colors.text },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: colors.surface,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.lg,
    ...shadow.card,
  },
  priceBlock: {},
  priceLabel: { ...typography.caption, color: colors.textSecondary },
  totalPrice: { ...typography.h3, color: colors.primary },
  addBtn: { paddingHorizontal: spacing.xl },
});
