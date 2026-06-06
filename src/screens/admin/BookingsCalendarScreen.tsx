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
import { Card, Loader, EmptyState } from '../../components';
import { bookingApi } from '../../api';
import { apiError } from '../../api/client';
import { Booking, BookingStatus } from '../../types/models';
import { formatDate, formatTime } from '../../utils/format';

type Nav = NativeStackNavigationProp<AdminStackParamList>;

const STATUS_COLOR: Record<BookingStatus, string> = {
  pending: colors.statusPending,
  confirmed: colors.statusAccepted,
  seated: colors.statusPreparing,
  completed: colors.statusCompleted,
  cancelled: colors.statusCancelled,
};

const STATUS_ACTIONS: { label: string; status: BookingStatus }[] = [
  { label: 'Confirm', status: 'confirmed' },
  { label: 'Seated', status: 'seated' },
  { label: 'Complete', status: 'completed' },
  { label: 'Cancel', status: 'cancelled' },
];

const toDateString = (d: Date) => d.toISOString().split('T')[0];

export const BookingsCalendarScreen: React.FC = () => {
  useNavigation<Nav>();
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [showPicker, setShowPicker] = useState(false);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (date: Date) => {
    try {
      const list = await bookingApi.adminList({ date: toDateString(date) });
      setBookings(list);
    } catch (e) {
      Alert.alert('Error', apiError(e));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { load(selectedDate); }, [selectedDate, load]);

  const onRefresh = () => { setRefreshing(true); load(selectedDate); };

  const handleDateChange = (_: unknown, date?: Date) => {
    setShowPicker(Platform.OS === 'ios');
    if (date) setSelectedDate(date);
  };

  const handleStatusUpdate = async (booking: Booking, status: BookingStatus) => {
    try {
      await bookingApi.update(booking.id, { status });
      load(selectedDate);
    } catch (e) {
      Alert.alert('Error', apiError(e));
    }
  };

  if (loading) return <Loader label="Loading bookings…" />;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.navBar}>
        <Text style={styles.navTitle}>Bookings Calendar</Text>
      </View>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
      >
        {/* Date selector */}
        <TouchableOpacity style={styles.dateSelector} onPress={() => setShowPicker(true)}>
          <Icon name="calendar-outline" size={20} color={colors.primary} />
          <Text style={styles.dateSelectorText}>{formatDate(selectedDate.toISOString())}</Text>
          <Icon name="chevron-down" size={18} color={colors.textMuted} />
        </TouchableOpacity>

        {showPicker && (
          <DateTimePicker
            value={selectedDate}
            mode="date"
            display={Platform.OS === 'ios' ? 'inline' : 'default'}
            onChange={handleDateChange}
          />
        )}

        {/* Bookings list */}
        <Text style={styles.countText}>{bookings.length} booking{bookings.length !== 1 ? 's' : ''}</Text>

        {bookings.length === 0 ? (
          <EmptyState icon="calendar-outline" title="No bookings" subtitle={`No bookings for ${formatDate(selectedDate.toISOString())}.`} />
        ) : (
          bookings.map((b) => (
            <Card key={b.id} style={styles.bookingCard}>
              <View style={styles.bookingHeader}>
                <Text style={styles.guestName}>{b.guestName ?? b.customer?.name ?? 'Guest'}</Text>
                <View style={[styles.statusBadge, { backgroundColor: `${STATUS_COLOR[b.status]}22` }]}>
                  <Text style={[styles.statusText, { color: STATUS_COLOR[b.status] }]}>
                    {b.status.charAt(0).toUpperCase() + b.status.slice(1)}
                  </Text>
                </View>
              </View>
              <View style={styles.bookingMeta}>
                <View style={styles.metaItem}>
                  <Icon name="time-outline" size={14} color={colors.textMuted} />
                  <Text style={styles.metaText}>{formatTime(b.slotStart)} – {formatTime(b.slotEnd)}</Text>
                </View>
                <View style={styles.metaItem}>
                  <Icon name="people-outline" size={14} color={colors.textMuted} />
                  <Text style={styles.metaText}>{b.partySize} guests</Text>
                </View>
                {b.table && (
                  <View style={styles.metaItem}>
                    <Icon name="grid-outline" size={14} color={colors.textMuted} />
                    <Text style={styles.metaText}>{b.table.label}</Text>
                  </View>
                )}
              </View>
              {b.notes ? <Text style={styles.notes}>{b.notes}</Text> : null}
              <View style={styles.actions}>
                {STATUS_ACTIONS.filter((a) => a.status !== b.status).map((action) => (
                  <TouchableOpacity
                    key={action.status}
                    style={[styles.actionBtn, action.status === 'cancelled' && styles.cancelBtn]}
                    onPress={() => handleStatusUpdate(b, action.status)}
                  >
                    <Text style={[styles.actionBtnText, action.status === 'cancelled' && styles.cancelBtnText]}>
                      {action.label}
                    </Text>
                  </TouchableOpacity>
                ))}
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
  dateSelector: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.md, backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, marginBottom: spacing.md },
  dateSelectorText: { flex: 1, ...typography.title, color: colors.text },
  countText: { ...typography.caption, color: colors.textSecondary, marginBottom: spacing.md },
  bookingCard: { marginBottom: spacing.md },
  bookingHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.sm },
  guestName: { ...typography.title, color: colors.text },
  statusBadge: { paddingHorizontal: spacing.md, paddingVertical: 4, borderRadius: radius.pill },
  statusText: { ...typography.caption, fontWeight: '700' },
  bookingMeta: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md, marginBottom: spacing.sm },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaText: { ...typography.caption, color: colors.textSecondary },
  notes: { ...typography.caption, color: colors.textMuted, fontStyle: 'italic', marginBottom: spacing.sm },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.sm, marginTop: spacing.xs },
  actionBtn: { paddingHorizontal: spacing.md, paddingVertical: 6, borderRadius: radius.sm, backgroundColor: `${colors.primary}11` },
  cancelBtn: { backgroundColor: `${colors.danger}11` },
  actionBtnText: { ...typography.caption, color: colors.primary, fontWeight: '600' },
  cancelBtnText: { color: colors.danger },
});
