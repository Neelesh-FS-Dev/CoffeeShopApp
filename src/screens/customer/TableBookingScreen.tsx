import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { CustomerStackParamList } from '../../navigation/types';
import { colors, spacing, typography, radius, shadow } from '../../theme';
import { Button, Card, Input, Loader, QuantityStepper } from '../../components';
import { bookingApi } from '../../api';
import { apiError } from '../../api/client';
import { Booking, Table } from '../../types/models';
import { formatDate, formatTime } from '../../utils/format';

type Nav = NativeStackNavigationProp<CustomerStackParamList>;

interface Slot {
  slotStart: string;
  slotEnd: string;
  availableTables: number;
}

export const TableBookingScreen: React.FC = () => {
  const navigation = useNavigation<Nav>();

  const [date, setDate] = useState(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [partySize, setPartySize] = useState(2);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [tables, setTables] = useState<Table[]>([]);
  const [selectedSlot, setSelectedSlot] = useState<Slot | null>(null);
  const [selectedTable, setSelectedTable] = useState<Table | null>(null);
  const [notes, setNotes] = useState('');
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [booking, setBooking] = useState(false);
  const [myBookings, setMyBookings] = useState<Booking[]>([]);
  const [loadingBookings, setLoadingBookings] = useState(true);

  const loadAvailability = useCallback(async () => {
    setLoadingSlots(true);
    setSelectedSlot(null);
    setSelectedTable(null);
    try {
      const res = await bookingApi.availability(date.toISOString().split('T')[0], partySize);
      setSlots(res.slots);
      setTables(res.tables);
    } catch (e) {
      Alert.alert('Error', apiError(e));
    } finally {
      setLoadingSlots(false);
    }
  }, [date, partySize]);

  const loadMyBookings = useCallback(async () => {
    try {
      const res = await bookingApi.myBookings();
      setMyBookings(res.items);
    } catch {
      // non-critical
    } finally {
      setLoadingBookings(false);
    }
  }, []);

  useEffect(() => {
    loadMyBookings();
  }, [loadMyBookings]);

  useEffect(() => {
    loadAvailability();
  }, [loadAvailability]);

  const handleBook = async () => {
    if (!selectedSlot) {
      Alert.alert('Select slot', 'Please select a time slot.');
      return;
    }
    setBooking(true);
    try {
      await bookingApi.create({
        date: date.toISOString().split('T')[0],
        slotStart: selectedSlot.slotStart,
        partySize,
        tableId: selectedTable?.id,
        notes: notes || undefined,
      });
      Alert.alert('Booked!', 'Your table has been reserved.', [{ text: 'OK', onPress: loadMyBookings }]);
      setSelectedSlot(null);
      setSelectedTable(null);
      setNotes('');
    } catch (e) {
      Alert.alert('Booking failed', apiError(e));
    } finally {
      setBooking(false);
    }
  };

  const STATUS_COLOR: Record<string, string> = {
    pending: colors.statusPending,
    confirmed: colors.statusAccepted,
    seated: colors.statusPreparing,
    completed: colors.statusCompleted,
    cancelled: colors.statusCancelled,
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Icon name="chevron-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Table Booking</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Date picker */}
        <Card style={styles.section}>
          <Text style={styles.sectionTitle}>Select Date</Text>
          <TouchableOpacity style={styles.dateBtn} onPress={() => setShowDatePicker(true)}>
            <Icon name="calendar-outline" size={18} color={colors.primary} />
            <Text style={styles.dateBtnText}>{formatDate(date)}</Text>
          </TouchableOpacity>
          {showDatePicker && (
            <DateTimePicker
              value={date}
              mode="date"
              display={Platform.OS === 'ios' ? 'spinner' : 'default'}
              minimumDate={new Date()}
              onChange={(_, d) => {
                setShowDatePicker(Platform.OS === 'ios');
                if (d) setDate(d);
              }}
            />
          )}
        </Card>

        {/* Party size */}
        <Card style={styles.section}>
          <View style={styles.partySizeRow}>
            <Text style={styles.sectionTitle}>Party Size</Text>
            <QuantityStepper value={partySize} onChange={setPartySize} min={1} />
          </View>
        </Card>

        {/* Time slots */}
        <Card style={styles.section}>
          <Text style={styles.sectionTitle}>Available Slots</Text>
          {loadingSlots ? (
            <Loader label="Loading slots..." />
          ) : slots.length === 0 ? (
            <Text style={styles.noSlots}>No available slots for this date/party size.</Text>
          ) : (
            <View style={styles.slotsGrid}>
              {slots.map((slot) => {
                const active = selectedSlot?.slotStart === slot.slotStart;
                const disabled = slot.availableTables === 0;
                return (
                  <TouchableOpacity
                    key={slot.slotStart}
                    style={[styles.slotChip, active && styles.slotChipActive, disabled && styles.slotChipDisabled]}
                    onPress={() => !disabled && setSelectedSlot(slot)}
                    disabled={disabled}
                  >
                    <Text style={[styles.slotTime, active && styles.slotTimeActive, disabled && styles.slotTimeDisabled]}>
                      {formatTime(slot.slotStart)}
                    </Text>
                    <Text style={[styles.slotAvail, disabled && styles.slotTimeDisabled]}>
                      {disabled ? 'Full' : `${slot.availableTables} tables`}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </Card>

        {/* Table selector */}
        {selectedSlot && tables.length > 0 && (
          <Card style={styles.section}>
            <Text style={styles.sectionTitle}>Select Table (optional)</Text>
            <View style={styles.slotsGrid}>
              {tables.map((table) => {
                const active = selectedTable?.id === table.id;
                return (
                  <TouchableOpacity
                    key={table.id}
                    style={[styles.tableChip, active && styles.slotChipActive]}
                    onPress={() => setSelectedTable(active ? null : table)}
                  >
                    <Text style={[styles.tableLabel, active && styles.slotTimeActive]}>{table.label}</Text>
                    <Text style={[styles.tableCap, active && { color: colors.cream }]}>
                      {table.capacity} seats
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </Card>
        )}

        {/* Notes */}
        <Input
          label="Special requests (optional)"
          placeholder="e.g. window seat, high chair..."
          value={notes}
          onChangeText={setNotes}
          multiline
          style={styles.notesInput}
        />

        <Button
          title="Book Table"
          onPress={handleBook}
          loading={booking}
          disabled={!selectedSlot}
          style={styles.bookBtn}
        />

        {/* My bookings */}
        <Text style={styles.myBookingsTitle}>My Bookings</Text>
        {loadingBookings ? (
          <Loader label="Loading..." />
        ) : myBookings.length === 0 ? (
          <Text style={styles.noSlots}>No bookings yet.</Text>
        ) : (
          myBookings.map((b) => (
            <Card key={b.id} style={styles.bookingCard}>
              <View style={styles.bookingRow}>
                <View>
                  <Text style={styles.bookingDate}>{formatDate(b.date)} · {formatTime(b.slotStart)}</Text>
                  <Text style={styles.bookingParty}>{b.partySize} guests{b.table ? ` · ${b.table.label}` : ''}</Text>
                </View>
                <View style={[styles.statusBadge, { backgroundColor: `${STATUS_COLOR[b.status] ?? colors.info}22` }]}>
                  <Text style={[styles.statusText, { color: STATUS_COLOR[b.status] ?? colors.info }]}>
                    {b.status.charAt(0).toUpperCase() + b.status.slice(1)}
                  </Text>
                </View>
              </View>
            </Card>
          ))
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
  section: { marginTop: spacing.md },
  sectionTitle: { ...typography.title, color: colors.text, marginBottom: spacing.md },
  dateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  dateBtnText: { ...typography.body, color: colors.text, marginLeft: spacing.sm },
  partySizeRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  noSlots: { ...typography.body, color: colors.textMuted, textAlign: 'center', paddingVertical: spacing.lg },
  slotsGrid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -spacing.xs },
  slotChip: {
    margin: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    minWidth: 90,
  },
  slotChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  slotChipDisabled: { backgroundColor: colors.cream, borderColor: colors.border, opacity: 0.5 },
  slotTime: { ...typography.body, color: colors.text, fontWeight: '600' },
  slotTimeActive: { color: colors.white },
  slotTimeDisabled: { color: colors.textMuted },
  slotAvail: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
  tableChip: {
    margin: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    minWidth: 80,
  },
  tableLabel: { ...typography.body, color: colors.text, fontWeight: '600' },
  tableCap: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
  notesInput: { marginTop: spacing.md, height: 80, textAlignVertical: 'top', paddingTop: spacing.sm },
  bookBtn: { marginTop: spacing.md },
  myBookingsTitle: { ...typography.h3, color: colors.text, marginTop: spacing.xl, marginBottom: spacing.md },
  bookingCard: { marginBottom: spacing.sm },
  bookingRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  bookingDate: { ...typography.title, color: colors.text },
  bookingParty: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
  statusBadge: { paddingHorizontal: spacing.md, paddingVertical: 4, borderRadius: radius.pill },
  statusText: { ...typography.caption, fontWeight: '700' },
});
