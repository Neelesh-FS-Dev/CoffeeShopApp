import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { AdminStackParamList } from '../../navigation/types';
import { colors, spacing, typography, radius } from '../../theme';
import { Button, Card, Input, SectionHeader } from '../../components';
import { productApi } from '../../api';
import { apiError } from '../../api/client';
import { Category } from '../../types/models';

type Props = NativeStackScreenProps<AdminStackParamList, 'ProductForm'>;

interface OptionDraft { name: string; priceDelta: string }
interface GroupDraft { name: string; required: boolean; multiSelect: boolean; options: OptionDraft[] }

export const ProductFormScreen: React.FC<Props> = ({ route, navigation }) => {
  const { productId } = route.params ?? {};
  const isEdit = !!productId;

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [basePrice, setBasePrice] = useState('');
  const [preparationTime, setPreparationTime] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [isFeatured, setIsFeatured] = useState(false);
  const [tags, setTags] = useState('');
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [groups, setGroups] = useState<GroupDraft[]>([]);
  const [loading, setLoading] = useState(false);
  const [initializing, setInitializing] = useState(true);

  const loadCategories = useCallback(async () => {
    try {
      const cats = await productApi.categories();
      setCategories(cats);
    } catch (e) {
      Alert.alert('Error', apiError(e));
    }
  }, []);

  const loadProduct = useCallback(async () => {
    if (!productId) return;
    try {
      const p = await productApi.get(productId);
      setName(p.name);
      setDescription(p.description ?? '');
      setBasePrice(String(p.basePrice));
      setPreparationTime(String(p.preparationTime));
      setImageUrl(p.imageUrl ?? '');
      setIsFeatured(p.isFeatured);
      setTags((p.tags ?? []).join(', '));
      setCategoryId(p.categoryId);
      setGroups(
        (p.customizationGroups ?? []).map((g) => ({
          name: g.name,
          required: g.required,
          multiSelect: g.multiSelect,
          options: (g.options ?? []).map((o) => ({ name: o.name, priceDelta: String(o.priceDelta) })),
        }))
      );
    } catch (e) {
      Alert.alert('Error', apiError(e));
    }
  }, [productId]);

  useEffect(() => {
    Promise.all([loadCategories(), loadProduct()]).finally(() => setInitializing(false));
  }, [loadCategories, loadProduct]);

  const addGroup = () => setGroups((prev) => [...prev, { name: '', required: false, multiSelect: false, options: [] }]);

  const removeGroup = (gi: number) => setGroups((prev) => prev.filter((_, i) => i !== gi));

  const updateGroup = (gi: number, patch: Partial<GroupDraft>) =>
    setGroups((prev) => prev.map((g, i) => (i === gi ? { ...g, ...patch } : g)));

  const addOption = (gi: number) =>
    setGroups((prev) =>
      prev.map((g, i) => (i === gi ? { ...g, options: [...g.options, { name: '', priceDelta: '0' }] } : g))
    );

  const removeOption = (gi: number, oi: number) =>
    setGroups((prev) =>
      prev.map((g, i) => (i === gi ? { ...g, options: g.options.filter((_, j) => j !== oi) } : g))
    );

  const updateOption = (gi: number, oi: number, patch: Partial<OptionDraft>) =>
    setGroups((prev) =>
      prev.map((g, i) =>
        i === gi ? { ...g, options: g.options.map((o, j) => (j === oi ? { ...o, ...patch } : o)) } : g
      )
    );

  const handleSave = async () => {
    if (!name.trim()) { Alert.alert('Validation', 'Product name is required.'); return; }
    if (!basePrice || isNaN(Number(basePrice))) { Alert.alert('Validation', 'Enter a valid base price.'); return; }
    if (!categoryId) { Alert.alert('Validation', 'Select a category.'); return; }

    const body = {
      name: name.trim(),
      description: description.trim() || undefined,
      basePrice: Number(basePrice),
      preparationTime: preparationTime ? Number(preparationTime) : undefined,
      categoryId,
      isFeatured,
      tags: tags.split(',').map((t) => t.trim()).filter(Boolean),
      imageUrl: imageUrl.trim() || undefined,
      customizationGroups: groups.map((g) => ({
        name: g.name,
        required: g.required,
        multiSelect: g.multiSelect,
        options: g.options.map((o) => ({ name: o.name, priceDelta: Number(o.priceDelta) || 0 })),
      })),
    };

    setLoading(true);
    try {
      if (isEdit) {
        await productApi.update(productId!, body);
      } else {
        await productApi.create(body);
      }
      navigation.goBack();
    } catch (e) {
      Alert.alert('Error', apiError(e));
      setLoading(false);
    }
  };

  if (initializing) return null;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.navBar}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Icon name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.navTitle}>{isEdit ? 'Edit Product' : 'New Product'}</Text>
        <View style={{ width: 24 }} />
      </View>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Input label="Product Name *" value={name} onChangeText={setName} placeholder="e.g. Cappuccino" />
        <Input label="Description" value={description} onChangeText={setDescription} placeholder="Short description…" multiline numberOfLines={3} style={styles.multiline} />
        <Input label="Base Price (₹) *" value={basePrice} onChangeText={setBasePrice} keyboardType="numeric" placeholder="0" />
        <Input label="Preparation Time (mins)" value={preparationTime} onChangeText={setPreparationTime} keyboardType="numeric" placeholder="5" />
        <Input label="Image URL" value={imageUrl} onChangeText={setImageUrl} placeholder="https://…" autoCapitalize="none" />
        <Input label="Tags (comma separated)" value={tags} onChangeText={setTags} placeholder="hot, coffee, popular" />

        <SectionHeader title="Category *" />
        <View style={styles.chips}>
          {categories.map((cat) => (
            <TouchableOpacity
              key={cat.id}
              style={[styles.chip, categoryId === cat.id && styles.chipActive]}
              onPress={() => setCategoryId(cat.id)}
            >
              <Text style={[styles.chipText, categoryId === cat.id && styles.chipTextActive]}>{cat.name}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.switchRow}>
          <Text style={styles.switchLabel}>Featured</Text>
          <Switch
            value={isFeatured}
            onValueChange={setIsFeatured}
            trackColor={{ true: colors.primary }}
            thumbColor={colors.white}
          />
        </View>

        <SectionHeader title="Customization Groups" action="+ Add Group" onAction={addGroup} />
        {groups.map((grp, gi) => (
          <Card key={gi} style={styles.groupCard}>
            <View style={styles.groupHeader}>
              <Text style={styles.groupTitle}>Group {gi + 1}</Text>
              <TouchableOpacity onPress={() => removeGroup(gi)}>
                <Icon name="close-circle" size={20} color={colors.danger} />
              </TouchableOpacity>
            </View>
            <Input label="Group Name" value={grp.name} onChangeText={(v) => updateGroup(gi, { name: v })} placeholder="e.g. Milk Type" />
            <View style={styles.switchRow}>
              <Text style={styles.switchLabel}>Required</Text>
              <Switch value={grp.required} onValueChange={(v) => updateGroup(gi, { required: v })} trackColor={{ true: colors.primary }} thumbColor={colors.white} />
            </View>
            <View style={styles.switchRow}>
              <Text style={styles.switchLabel}>Multi-select</Text>
              <Switch value={grp.multiSelect} onValueChange={(v) => updateGroup(gi, { multiSelect: v })} trackColor={{ true: colors.primary }} thumbColor={colors.white} />
            </View>
            <Text style={styles.optionsTitle}>Options</Text>
            {grp.options.map((opt, oi) => (
              <View key={oi} style={styles.optionRow}>
                <View style={styles.optNameWrap}>
                  <Input label="" value={opt.name} onChangeText={(v) => updateOption(gi, oi, { name: v })} placeholder="Option name" />
                </View>
                <View style={styles.optPriceWrap}>
                  <Input label="" value={opt.priceDelta} onChangeText={(v) => updateOption(gi, oi, { priceDelta: v })} placeholder="+₹0" keyboardType="numeric" />
                </View>
                <TouchableOpacity onPress={() => removeOption(gi, oi)} style={styles.optRemove}>
                  <Icon name="close" size={18} color={colors.danger} />
                </TouchableOpacity>
              </View>
            ))}
            <Button title="+ Add Option" variant="outline" onPress={() => addOption(gi)} style={styles.addOptBtn} />
          </Card>
        ))}

        <Button title={isEdit ? 'Save Changes' : 'Create Product'} onPress={handleSave} loading={loading} style={styles.saveBtn} />
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  navBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.lg, paddingVertical: spacing.md, backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.border },
  navTitle: { ...typography.h3, color: colors.text },
  scroll: { flex: 1 },
  content: { padding: spacing.lg, paddingBottom: spacing.xxl },
  multiline: { height: 80, textAlignVertical: 'top', paddingTop: spacing.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.md },
  chip: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.pill, backgroundColor: colors.cream, borderWidth: 1, borderColor: colors.border },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { ...typography.caption, color: colors.textSecondary, fontWeight: '600' },
  chipTextActive: { color: colors.white },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.md, backgroundColor: colors.surface, padding: spacing.md, borderRadius: radius.md },
  switchLabel: { ...typography.body, color: colors.text },
  groupCard: { marginBottom: spacing.md },
  groupHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.sm },
  groupTitle: { ...typography.title, color: colors.text },
  optionsTitle: { ...typography.caption, color: colors.textSecondary, fontWeight: '600', marginBottom: spacing.sm },
  optionRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.xs },
  optNameWrap: { flex: 2 },
  optPriceWrap: { flex: 1 },
  optRemove: { padding: spacing.xs },
  addOptBtn: { height: 40, marginTop: spacing.xs },
  saveBtn: { marginTop: spacing.lg },
});
