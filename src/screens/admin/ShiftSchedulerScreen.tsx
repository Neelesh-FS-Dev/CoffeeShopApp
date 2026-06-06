import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
  Alert,
  Platform,
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { AdminStackParamList } from '../../navigation/types';
import { colors, spacing, typography, radius } from '../../theme';
import { Button, Card, Input, Loader, EmptyState, SectionHeader } from '../../components';
import { adminApi } from '../../api';
import { apiError } from '../../api/client';
import { User } from '../../types/models';
import { formatDate, formatTime } from '../../utils/format';

type Nav = NativeStackNavigationProp<AdminStackParamList>;

interface Shift {
  id: string;
  staffId: string;
  staffName?: string;
  date: string;
  startTime: string;
  endTime: string;
  role?: string;
}

const combineDateAndTime = (date: Date, time: Date): string => {
  const d = new Date(date);
  d.setHours(time.getHours(), time.getMinutes(), 0, 0);
  return d.toISOString();
};

export const ShiftSchedulerScreen: React.FC = () => {
  useNavigation<Nav>();
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [staff, setStaff] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Form state
  const [selectedStaffId, setSelectedStaffId] = useState('');
  const [shiftDate, setShiftDate] = useState(new Date());
  const [startTime, setStartTime] = useState(new Date());
  const [endTime, setEndTime] = useState(new Date());
  const [shiftRole, setShiftRole] = useState('');
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showStartPicker, setShowStartPicker] = useState(false);
  const [showEndPicker, setShowEndPicker] = useState(false);
  const [scheduling, setScheduling] = useState(false);

  const load = useCallback(async () => {
    try {
      const [shiftsData, staffData] = await Promise.all([
        adminApi.listShifts(),
        adminApi.listStaff(),
      ]);
      setShifts(shiftsData ?? []);
      setStaff(staffData);
      if (staffData.length > 0 && !selectedStaffId) {
        setSelectedStaffId(staffData[0].id);
      }
    } catch (e) {
      Alert.alert('Error', apiError(e));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { load(); }, [load]);

  const onRefresh = () => { setRefreshing(true); load(); };

  const handleSchedule = async () => {
    if (!selectedStaffId) { Alert.alert('Validation', 'Select a staff member.'); return; }

    setScheduling(true);
    try {
      await adminApi.createShift({
        staffId: selectedStaffId,
        startTime: combineDateAndTime(shiftDate, startTime),
        endTime: combineDateAndTime(shiftDate, endTime),
        role: shiftRole.trim() || undefined,
      });
      setShiftRole('');
      load();
    } catch (e) {
      Alert.alert('Error', apiError(e));
    } finally {
      setScheduling(false);
    }
  };

  const handleDelete = (shift: Shift) => {
    Alert.alert('Delete Shift', 'Remove this shift?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive', onPress: async () => {
          try {
            await adminApi.deleteShift(shift.id);
            load();
          } catch (e) {
            Alert.alert('Error', apiError(e));
          }
        },
      },
    ]);
  };

  if (loading) return <Loader label="Loading shifts…" />;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.navBar}>
        <Text style={styles.navTitle}>Shift Scheduler</Text>
      </View>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
      >
        {/* Schedule form */}
        <Card style={styles.formCard}>
          <SectionHeader title="Schedule Shift" />

          {/* Staff picker */}
          <Text style={styles.fieldLabel}>Staff Member *</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.staffScroll}>
            {staff.map((s) => (
              <TouchableOpacity
                key={s.id}
                style={[styles.staffChip, selectedStaffId === s.id && styles.staffChipActive]}
                onPress={() => setSelectedStaffId(s.id)}
              >
                <Text style={[styles.staffChipText, selectedStaffId === s.id && styles.staffChipTextActive]} numberOfLines={1}>
                  {s.name ?? s.email ?? 'Staff'}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          {/* Date */}
          <TouchableOpacity style={styles.pickerRow} onPress={() => setShowDatePicker(true)}>
            <Icon name="calendar-outline" size={18} color={colors.primary} />
            <Text style={styles.pickerText}>Date: {formatDate(shiftDate.toISOString())}</Text>
          </TouchableOpacity>
          {showDatePicker && (
            <DateTimePicker
              value={shiftDate}
              mode="date"
              display={Platform.OS === 'ios' ? 'inline' : 'default'}
              onChange={(_, d) => { setShowDatePicker(Platform.OS === 'ios'); if (d) setShiftDate(d); }}
            />
          )}

          {/* Start time */}
          <TouchableOpacity style={styles.pickerRow} onPress={() => setShowStartPicker(true)}>
            <Icon name="time-outline" size={18} color={colors.primary} />
            <Text style={styles.pickerText}>Start: {formatTime(startTime.toISOString())}</Text>
          </TouchableOpacity>
          {showStartPicker && (
            <DateTimePicker
              value={startTime}
              mode="time"
              display={Platform.OS === 'ios' ? 'spinner' : 'default'}
              onChange={(_, t) => { setShowStartPicker(Platform.OS === 'ios'); if (t) setStartTime(t); }}
            />
          )}

          {/* End time */}
          <TouchableOpacity style={styles.pickerRow} onPress={() => setShowEndPicker(true)}>
            <Icon name="time-outline" size={18} color={colors.primaryLight} />
            <Text style={styles.pickerText}>End: {formatTime(endTime.toISOString())}</Text>
          </TouchableOpacity>
          {showEndPicker && (
            <DateTimePicker
              value={endTime}
              mode="time"
              display={Platform.OS === 'ios' ? 'spinner' : 'default'}
              onChange={(_, t) => { setShowEndPicker(Platform.OS === 'ios'); if (t) setEndTime(t); }}
            />
          )}

          <Input label="Role (optional)" value={shiftRole} onChangeText={setShiftRole} placeholder="e.g. Barista, Cashier" />

          <Button title="Schedule Shift" onPress={handleSchedule} loading={scheduling} />
        </Card>

        {/* Shifts list */}
        <SectionHeader title={`Shifts (${shifts.length})`} />
        {shifts.length === 0 ? (
          <EmptyState icon="time-outline" title="No shifts scheduled" subtitle="Create your first shift above." />
        ) : (
          shifts.map((shift) => {
            const member = staff.find((s) => s.id === shift.staffId);
            return (
              <Card key={shift.id} style={styles.shiftCard}>
                <View style={styles.shiftRow}>
                  <View style={styles.shiftInfo}>
                    <Text style={styles.shiftName}>{shift.staffName ?? member?.name ?? member?.email ?? 'Staff'}</Text>
                    <View style={styles.shiftMeta}>
                      <Icon name="calendar-outline" size={13} color={colors.textMuted} />
                      <Text style={styles.shiftMetaText}>{formatDate(shift.date)}</Text>
                    </View>
                    <View style={styles.shiftMeta}>
                      <Icon name="time-outline" size={13} color={colors.textMuted} />
                      <Text style={styles.shiftMetaText}>{formatTime(shift.startTime)} – {formatTime(shift.endTime)}</Text>
                    </View>
                    {shift.role ? (
                      <View style={styles.rolePill}>
                        <Text style={styles.rolePillText}>{shift.role}</Text>
                      </View>
                    ) : null}
                  </View>
                  <TouchableOpacity style={styles.deleteBtn} onPress={() => handleDelete(shift)}>
                    <Icon name="trash-outline" size={18} color={colors.danger} />
                  </TouchableOpacity>
                </View>
              </Card>
            );
          })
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
  fieldLabel: { ...typography.caption, color: colors.textSecondary, fontWeight: '600', marginBottom: spacing.xs },
  staffScroll: { marginBottom: spacing.md },
  staffChip: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.pill, backgroundColor: colors.cream, borderWidth: 1, borderColor: colors.border, marginRight: spacing.sm },
  staffChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  staffChipText: { ...typography.caption, color: colors.textSecondary, fontWeight: '600' },
  staffChipTextActive: { color: colors.white },
  pickerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, marginBottom: spacing.sm },
  pickerText: { ...typography.body, color: colors.text },
  shiftCard: { marginBottom: spacing.sm, padding: spacing.md },
  shiftRow: { flexDirection: 'row', alignItems: 'flex-start' },
  shiftInfo: { flex: 1 },
  shiftName: { ...typography.title, color: colors.text, marginBottom: spacing.xs },
  shiftMeta: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 3 },
  shiftMetaText: { ...typography.caption, color: colors.textSecondary },
  rolePill: { paddingHorizontal: spacing.sm, paddingVertical: 3, borderRadius: radius.pill, backgroundColor: `${colors.primary}22`, alignSelf: 'flex-start', marginTop: spacing.xs },
  rolePillText: { ...typography.caption, color: colors.primary, fontWeight: '700' },
  deleteBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: `${colors.danger}11`, alignItems: 'center', justifyContent: 'center' },
});
