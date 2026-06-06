import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Alert,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { StaffStackParamList } from '../../navigation/types';
import { colors, spacing, typography, radius, shadow } from '../../theme';
import { Button, Loader, EmptyState, StatusBadge } from '../../components';
import { bookingApi } from '../../api';
import { apiError } from '../../api/client';
import { Booking, BookingStatus } from '../../types/models';
import { formatTime } from '../../utils/format';
import dayjs from 'dayjs';

type Props = NativeStackScreenProps<StaffStackParamList, 'StaffBookings'>;

const BOOKING_STATUS_LABEL: Record<BookingStatus, string> = {
  pending: 'Pending',
  confirmed: 'Confirmed',
  seated: 'Seated',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

const BOOKING_STATUS_COLOR: Record<BookingStatus, string> = {
  pending: colors.statusPending,
  confirmed: colors.statusAccepted,
  seated: colors.statusPreparing,
  completed: colors.statusCompleted,
  cancelled: colors.statusCancelled,
};

/* Valid transitions for each booking status */
const BOOKING_ACTIONS: Partial<Record<BookingStatus, { status: BookingStatus; label: string; variant: 'primary' | 'secondary' | 'danger' | 'outline' }[]>> = {
  pending: [
    { status: 'confirmed', label: 'Confirm', variant: 'primary' },
    { status: 'cancelled', label: 'Cancel', variant: 'danger' },
  ],
  confirmed: [
    { status: 'seated', label: 'Seat Guests', variant: 'primary' },
    { status: 'cancelled', label: 'Cancel', variant: 'danger' },
  ],
  seated: [
    { status: 'completed', label: 'Complete', variant: 'secondary' },
  ],
};

export const StaffBookingsScreen: React.FC<Props> = ({ navigation }) => {
  const todayStr = dayjs().format('YYYY-MM-DD');
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const fetchBookings = useCallback(async () => {
    try {
      const data = await bookingApi.adminList({ date: todayStr });
      // Sort by slotStart ascending
      const sorted = [...data].sort((a, b) =>
        a.slotStart.localeCompare(b.slotStart)
      );
      setBookings(sorted);
    } catch (e) {
      Alert.alert('Error', apiError(e));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [todayStr]);

  useEffect(() => {
    fetchBookings();
  }, [fetchBookings]);

  const handleStatusChange = async (booking: Booking, nextStatus: BookingStatus) => {
    setUpdatingId(booking.id);
    try {
      await bookingApi.update(booking.id, { status: nextStatus });
      await fetchBookings();
    } catch (e) {
      Alert.alert('Update failed', apiError(e));
    } finally {
      setUpdatingId(null);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    fetchBookings();
  };

  if (loading) return <Loader label="Loading bookings..." />;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Icon name="arrow-back" size={22} color={colors.text} />
        </TouchableOpacity>
        <View style={styles.headerMid}>
          <Text style={styles.headerTitle}>Bookings</Text>
          <Text style={styles.headerDate}>{dayjs().format('DD MMM YYYY')}</Text>
        </View>
        <View style={styles.countBadge}>
          <Text style={styles.countText}>{bookings.length}</Text>
        </View>
      </View>

      <FlatList
        data={bookings}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        ListEmptyComponent={
          <EmptyState
            icon="calendar-outline"
            title="No bookings today"
            subtitle="All bookings for today will appear here"
          />
        }
        renderItem={({ item: booking }) => {
          const guestName = booking.customer?.name ?? booking.guestName ?? 'Guest';
          const actions = BOOKING_ACTIONS[booking.status] ?? [];
          const statusColor = BOOKING_STATUS_COLOR[booking.status];

          return (
            <View style={styles.bookingCard}>
              {/* Time slot indicator */}
              <View style={[styles.timeStrip, { backgroundColor: statusColor }]}>
                <Text style={styles.timeStripText}>{formatTime(booking.slotStart)}</Text>
                <Text style={styles.timeStripEnd}>{formatTime(booking.slotEnd)}</Text>
              </View>

              <View style={styles.bookingBody}>
                {/* Top row */}
                <View style={styles.bookingRow}>
                  <Text style={styles.guestName}>{guestName}</Text>
                  <View style={[styles.statusPill, { backgroundColor: `${statusColor}22` }]}>
                    <Text style={[styles.statusPillText, { color: statusColor }]}>
                      {BOOKING_STATUS_LABEL[booking.status]}
                    </Text>
                  </View>
                </View>

                {/* Details row */}
                <View style={styles.detailsRow}>
                  <View style={styles.detailItem}>
                    <Icon name="people-outline" size={14} color={colors.textSecondary} />
                    <Text style={styles.detailText}>{booking.partySize} guests</Text>
                  </View>
                  {booking.table && (
                    <View style={styles.detailItem}>
                      <Icon name="grid-outline" size={14} color={colors.textSecondary} />
                      <Text style={styles.detailText}>{booking.table.label}</Text>
                    </View>
                  )}
                  {booking.customer?.phone && (
                    <View style={styles.detailItem}>
                      <Icon name="call-outline" size={14} color={colors.textSecondary} />
                      <Text style={styles.detailText}>{booking.customer.phone}</Text>
                    </View>
                  )}
                </View>

                {booking.notes ? (
                  <Text style={styles.notesText} numberOfLines={2}>
                    {booking.notes}
                  </Text>
                ) : null}

                {/* Action buttons */}
                {actions.length > 0 && (
                  <View style={styles.actionsRow}>
                    {actions.map((action) => (
                      <Button
                        key={action.status}
                        title={action.label}
                        variant={action.variant}
                        loading={updatingId === booking.id}
                        disabled={updatingId !== null}
                        onPress={() => handleStatusChange(booking, action.status)}
                        fullWidth={false}
                        style={styles.actionBtn}
                      />
                    ))}
                  </View>
                )}
              </View>
            </View>
          );
        }}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  backBtn: { padding: spacing.xs, marginRight: spacing.sm },
  headerMid: { flex: 1 },
  headerTitle: { ...typography.h3, color: colors.text },
  headerDate: { ...typography.caption, color: colors.textSecondary },
  countBadge: {
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    minWidth: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
  countText: { ...typography.caption, color: colors.white, fontWeight: '700' },
  listContent: { padding: spacing.lg, paddingBottom: spacing.xxl },
  bookingCard: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    marginBottom: spacing.md,
    overflow: 'hidden',
    ...shadow.card,
  },
  timeStrip: {
    width: 60,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.md,
  },
  timeStripText: { ...typography.caption, color: colors.white, fontWeight: '700', textAlign: 'center' },
  timeStripEnd: { ...typography.caption, color: `${colors.white}BB`, fontSize: 10, textAlign: 'center', marginTop: 2 },
  bookingBody: { flex: 1, padding: spacing.md },
  bookingRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.xs },
  guestName: { ...typography.title, color: colors.text, flex: 1 },
  statusPill: {
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
  },
  statusPillText: { ...typography.caption, fontWeight: '700' },
  detailsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md, marginBottom: spacing.xs },
  detailItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  detailText: { ...typography.caption, color: colors.textSecondary },
  notesText: { ...typography.caption, color: colors.textMuted, fontStyle: 'italic', marginBottom: spacing.xs },
  actionsRow: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm },
  actionBtn: { flex: 1, height: 38 },
});
