import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Switch,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { CustomerStackParamList } from '../../navigation/types';
import { colors, spacing, typography, radius, shadow } from '../../theme';
import { Button, Card, Input, Loader } from '../../components';
import { userApi } from '../../api';
import { apiError } from '../../api/client';
import { Address } from '../../types/models';

type Nav = NativeStackNavigationProp<CustomerStackParamList>;

const EMPTY_FORM = { label: '', line1: '', line2: '', city: '', pincode: '', isDefault: false };

export const AddressBookScreen: React.FC = () => {
  const navigation = useNavigation<Nav>();

  const [addresses, setAddresses] = useState<Address[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const profile = await userApi.profile();
      setAddresses(profile.addresses ?? []);
    } catch (e) {
      Alert.alert('Error', apiError(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleSave = async () => {
    if (!form.label.trim() || !form.line1.trim() || !form.city.trim() || !form.pincode.trim()) {
      Alert.alert('Incomplete', 'Please fill in all required fields.');
      return;
    }
    setSaving(true);
    try {
      await userApi.addAddress({
        label: form.label.trim(),
        line1: form.line1.trim(),
        line2: form.line2.trim() || undefined,
        city: form.city.trim(),
        pincode: form.pincode.trim(),
        isDefault: form.isDefault,
      });
      setForm(EMPTY_FORM);
      setShowForm(false);
      await load();
    } catch (e) {
      Alert.alert('Error', apiError(e));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    Alert.alert('Delete Address', 'Are you sure you want to delete this address?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          setDeletingId(id);
          try {
            await userApi.deleteAddress(id);
            await load();
          } catch (e) {
            Alert.alert('Error', apiError(e));
          } finally {
            setDeletingId(null);
          }
        },
      },
    ]);
  };

  if (loading) return <Loader label="Loading addresses..." />;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Icon name="chevron-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Address Book</Text>
        <TouchableOpacity onPress={() => setShowForm((v) => !v)}>
          <Icon name={showForm ? 'close' : 'add'} size={24} color={colors.primary} />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Existing addresses */}
        {addresses.length === 0 && !showForm && (
          <Text style={styles.emptyText}>No saved addresses. Tap + to add one.</Text>
        )}
        {addresses.map((addr) => (
          <Card key={addr.id} style={styles.addrCard}>
            <View style={styles.addrRow}>
              <View style={styles.addrInfo}>
                <View style={styles.addrLabelRow}>
                  <Icon name="location-outline" size={16} color={colors.primary} />
                  <Text style={styles.addrLabel}>{addr.label}</Text>
                  {addr.isDefault && (
                    <View style={styles.defaultBadge}>
                      <Text style={styles.defaultText}>Default</Text>
                    </View>
                  )}
                </View>
                <Text style={styles.addrLine}>
                  {addr.line1}{addr.line2 ? `, ${addr.line2}` : ''}
                </Text>
                <Text style={styles.addrLine}>{addr.city} — {addr.pincode}</Text>
              </View>
              <TouchableOpacity
                onPress={() => handleDelete(addr.id)}
                disabled={deletingId === addr.id}
                style={styles.deleteBtn}
              >
                <Icon name="trash-outline" size={20} color={deletingId === addr.id ? colors.textMuted : colors.danger} />
              </TouchableOpacity>
            </View>
          </Card>
        ))}

        {/* Add form */}
        {showForm && (
          <Card style={styles.formCard}>
            <Text style={styles.formTitle}>New Address</Text>
            <Input
              label="Label *"
              placeholder="Home, Work, Other..."
              value={form.label}
              onChangeText={(v) => setForm((f) => ({ ...f, label: v }))}
            />
            <Input
              label="Address Line 1 *"
              placeholder="Street, building..."
              value={form.line1}
              onChangeText={(v) => setForm((f) => ({ ...f, line1: v }))}
            />
            <Input
              label="Address Line 2"
              placeholder="Apartment, floor..."
              value={form.line2}
              onChangeText={(v) => setForm((f) => ({ ...f, line2: v }))}
            />
            <Input
              label="City *"
              placeholder="City"
              value={form.city}
              onChangeText={(v) => setForm((f) => ({ ...f, city: v }))}
            />
            <Input
              label="Pincode *"
              placeholder="6-digit pincode"
              value={form.pincode}
              onChangeText={(v) => setForm((f) => ({ ...f, pincode: v }))}
              keyboardType="numeric"
              maxLength={6}
            />
            <View style={styles.defaultRow}>
              <Text style={styles.defaultLabel}>Set as default</Text>
              <Switch
                value={form.isDefault}
                onValueChange={(v) => setForm((f) => ({ ...f, isDefault: v }))}
                trackColor={{ true: colors.primary }}
                thumbColor={colors.white}
              />
            </View>
            <Button title="Save Address" onPress={handleSave} loading={saving} style={styles.saveBtn} />
          </Card>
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
  headerTitle: { ...typography.h3, color: colors.text },
  scroll: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xxl },
  emptyText: { ...typography.body, color: colors.textMuted, textAlign: 'center', marginTop: spacing.xxl },
  addrCard: { marginBottom: spacing.md },
  addrRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
  addrInfo: { flex: 1 },
  addrLabelRow: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.xs },
  addrLabel: { ...typography.title, color: colors.text, marginLeft: spacing.xs },
  defaultBadge: {
    backgroundColor: `${colors.primary}22`,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.pill,
    marginLeft: spacing.sm,
  },
  defaultText: { ...typography.caption, color: colors.primary, fontWeight: '700' },
  addrLine: { ...typography.body, color: colors.textSecondary, marginTop: 2 },
  deleteBtn: { padding: spacing.xs },
  formCard: { marginTop: spacing.md },
  formTitle: { ...typography.h3, color: colors.text, marginBottom: spacing.md },
  defaultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  defaultLabel: { ...typography.body, color: colors.text },
  saveBtn: { marginTop: spacing.xs },
});
