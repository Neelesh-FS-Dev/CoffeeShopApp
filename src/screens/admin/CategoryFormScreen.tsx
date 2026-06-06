import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { AdminStackParamList } from '../../navigation/types';
import { colors, spacing, typography } from '../../theme';
import { Button, Input } from '../../components';
import { productApi } from '../../api';
import { apiError } from '../../api/client';

type Props = NativeStackScreenProps<AdminStackParamList, 'CategoryForm'>;

export const CategoryFormScreen: React.FC<Props> = ({ route, navigation }) => {
  const { categoryId } = route.params ?? {};
  const isEdit = !!categoryId;

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [sortOrder, setSortOrder] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [initializing, setInitializing] = useState(isEdit);

  const loadCategory = useCallback(async () => {
    if (!categoryId) return;
    try {
      // We fetch all categories and find the one we need
      const cats = await productApi.categories();
      const cat = cats.find((c) => c.id === categoryId);
      if (cat) {
        setName(cat.name);
        setDescription(cat.description ?? '');
        setSortOrder(cat.sortOrder != null ? String(cat.sortOrder) : '');
        setImageUrl(cat.imageUrl ?? '');
      }
    } catch (e) {
      Alert.alert('Error', apiError(e));
    } finally {
      setInitializing(false);
    }
  }, [categoryId]);

  useEffect(() => {
    if (isEdit) { loadCategory(); } else { setInitializing(false); }
  }, [isEdit, loadCategory]);

  const handleSave = async () => {
    if (!name.trim()) { Alert.alert('Validation', 'Category name is required.'); return; }

    const body = {
      name: name.trim(),
      description: description.trim() || undefined,
      sortOrder: sortOrder ? Number(sortOrder) : undefined,
      imageUrl: imageUrl.trim() || undefined,
    };

    setLoading(true);
    try {
      if (isEdit) {
        await productApi.updateCategory(categoryId!, body);
      } else {
        await productApi.createCategory(body);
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
        <Text style={styles.navTitle}>{isEdit ? 'Edit Category' : 'New Category'}</Text>
        <View style={{ width: 24 }} />
      </View>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Input
          label="Category Name *"
          value={name}
          onChangeText={setName}
          placeholder="e.g. Hot Beverages"
        />
        <Input
          label="Description"
          value={description}
          onChangeText={setDescription}
          placeholder="Brief description…"
          multiline
          numberOfLines={3}
          style={styles.multiline}
        />
        <Input
          label="Sort Order"
          value={sortOrder}
          onChangeText={setSortOrder}
          keyboardType="numeric"
          placeholder="0"
        />
        <Input
          label="Image URL (optional)"
          value={imageUrl}
          onChangeText={setImageUrl}
          placeholder="https://…"
          autoCapitalize="none"
        />
        <Button
          title={isEdit ? 'Save Changes' : 'Create Category'}
          onPress={handleSave}
          loading={loading}
          style={styles.saveBtn}
        />
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  navBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  navTitle: { ...typography.h3, color: colors.text },
  scroll: { flex: 1 },
  content: { padding: spacing.lg, paddingBottom: spacing.xxl },
  multiline: { height: 80, textAlignVertical: 'top', paddingTop: spacing.md },
  saveBtn: { marginTop: spacing.lg },
});
