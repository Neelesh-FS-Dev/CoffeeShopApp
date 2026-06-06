import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
  Image,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { AdminStackParamList } from '../../navigation/types';
import { colors, spacing, typography, radius } from '../../theme';
import { Button, Card, Input, Loader, EmptyState, SectionHeader } from '../../components';
import { tableApi } from '../../api';
import { apiError } from '../../api/client';
import { Table } from '../../types/models';

type Nav = NativeStackNavigationProp<AdminStackParamList>;

export const TableManagerScreen: React.FC = () => {
  useNavigation<Nav>();
  const [tables, setTables] = useState<Table[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [label, setLabel] = useState('');
  const [capacity, setCapacity] = useState('');
  const [adding, setAdding] = useState(false);

  const load = useCallback(async () => {
    try {
      const list = await tableApi.list();
      setTables(list);
    } catch (e) {
      Alert.alert('Error', apiError(e));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const onRefresh = () => { setRefreshing(true); load(); };

  const handleAdd = async () => {
    if (!label.trim()) { Alert.alert('Validation', 'Table label is required.'); return; }
    setAdding(true);
    try {
      await tableApi.create({ label: label.trim(), capacity: capacity ? Number(capacity) : undefined });
      setLabel('');
      setCapacity('');
      load();
    } catch (e) {
      Alert.alert('Error', apiError(e));
    } finally {
      setAdding(false);
    }
  };

  const handleRegenQr = async (table: Table) => {
    try {
      await tableApi.regenerateQr(table.id);
      load();
    } catch (e) {
      Alert.alert('Error', apiError(e));
    }
  };

  const handleDelete = (table: Table) => {
    Alert.alert('Delete Table', `Delete table "${table.label}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive', onPress: async () => {
          try {
            await tableApi.remove(table.id);
            load();
          } catch (e) {
            Alert.alert('Error', apiError(e));
          }
        },
      },
    ]);
  };

  if (loading) return <Loader label="Loading tables…" />;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.navBar}>
        <Text style={styles.navTitle}>Table Manager</Text>
      </View>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
      >
        {/* Add table form */}
        <Card style={styles.formCard}>
          <SectionHeader title="Add Table" />
          <Input label="Label" value={label} onChangeText={setLabel} placeholder="e.g. Table 1" />
          <Input label="Capacity" value={capacity} onChangeText={setCapacity} keyboardType="numeric" placeholder="4" />
          <Button title="Add Table" onPress={handleAdd} loading={adding} />
        </Card>

        {/* Table list */}
        <SectionHeader title={`Tables (${tables.length})`} />
        {tables.length === 0 ? (
          <EmptyState icon="grid-outline" title="No tables yet" subtitle="Add your first table above." />
        ) : (
          tables.map((table) => (
            <Card key={table.id} style={styles.tableCard}>
              <View style={styles.tableRow}>
                <View style={styles.tableInfo}>
                  <Text style={styles.tableLabel}>{table.label}</Text>
                  <Text style={styles.tableMeta}>Capacity: {table.capacity}</Text>
                  <View style={[styles.occupiedBadge, { backgroundColor: table.isOccupied ? `${colors.danger}22` : `${colors.success}22` }]}>
                    <View style={[styles.occupiedDot, { backgroundColor: table.isOccupied ? colors.danger : colors.success }]} />
                    <Text style={[styles.occupiedText, { color: table.isOccupied ? colors.danger : colors.success }]}>
                      {table.isOccupied ? 'Occupied' : 'Free'}
                    </Text>
                  </View>
                </View>
                {table.qrImageUrl ? (
                  <Image source={{ uri: table.qrImageUrl }} style={styles.qrImage} resizeMode="contain" />
                ) : (
                  <View style={styles.qrPlaceholder}>
                    <Icon name="qr-code-outline" size={32} color={colors.textMuted} />
                  </View>
                )}
              </View>
              <View style={styles.tableActions}>
                <TouchableOpacity style={styles.actionBtn} onPress={() => handleRegenQr(table)}>
                  <Icon name="refresh-outline" size={16} color={colors.primary} />
                  <Text style={styles.actionBtnText}>Regen QR</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.actionBtn, styles.deleteBtn]} onPress={() => handleDelete(table)}>
                  <Icon name="trash-outline" size={16} color={colors.danger} />
                  <Text style={[styles.actionBtnText, { color: colors.danger }]}>Delete</Text>
                </TouchableOpacity>
              </View>
            </Card>
          ))
        )}
        <View style={{ height: spacing.xxl }} />
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  navBar: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md, backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.border },
  navTitle: { ...typography.h2, color: colors.text },
  scroll: { flex: 1 },
  content: { padding: spacing.lg },
  formCard: { marginBottom: spacing.md },
  tableCard: { marginBottom: spacing.md },
  tableRow: { flexDirection: 'row', alignItems: 'flex-start' },
  tableInfo: { flex: 1 },
  tableLabel: { ...typography.title, color: colors.text },
  tableMeta: { ...typography.caption, color: colors.textSecondary, marginTop: 2, marginBottom: spacing.sm },
  occupiedBadge: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.sm, paddingVertical: 4, borderRadius: radius.pill, alignSelf: 'flex-start' },
  occupiedDot: { width: 6, height: 6, borderRadius: 3, marginRight: 4 },
  occupiedText: { ...typography.caption, fontWeight: '700' },
  qrImage: { width: 80, height: 80, borderRadius: radius.sm, backgroundColor: colors.cream },
  qrPlaceholder: { width: 80, height: 80, borderRadius: radius.sm, backgroundColor: colors.cream, alignItems: 'center', justifyContent: 'center' },
  tableActions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.sm },
  actionBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.sm, backgroundColor: `${colors.primary}11` },
  deleteBtn: { backgroundColor: `${colors.danger}11` },
  actionBtnText: { ...typography.caption, color: colors.primary, fontWeight: '600' },
});
