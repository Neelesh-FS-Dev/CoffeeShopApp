import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { CustomerStackParamList } from '../../navigation/types';
import { colors, spacing, typography, radius } from '../../theme';
import { Card, EmptyState, Loader } from '../../components';
import { notificationApi } from '../../api';
import { apiError } from '../../api/client';
import { NotificationItem } from '../../types/models';
import { fromNow } from '../../utils/format';

type Nav = NativeStackNavigationProp<CustomerStackParamList>;

export const NotificationsScreen: React.FC = () => {
  const navigation = useNavigation<Nav>();

  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [markingAll, setMarkingAll] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await notificationApi.list(1);
      setNotifications(res.items);
    } catch (e) {
      Alert.alert('Error', apiError(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleMarkRead = async (id: string) => {
    try {
      await notificationApi.markRead(id);
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
      );
    } catch {
      // silent
    }
  };

  const handleMarkAllRead = async () => {
    setMarkingAll(true);
    try {
      await notificationApi.markAllRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    } catch (e) {
      Alert.alert('Error', apiError(e));
    } finally {
      setMarkingAll(false);
    }
  };

  if (loading) return <Loader label="Loading notifications..." />;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Icon name="chevron-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Notifications</Text>
        <TouchableOpacity onPress={handleMarkAllRead} disabled={markingAll}>
          <Text style={styles.markAll}>{markingAll ? '...' : 'Mark all read'}</Text>
        </TouchableOpacity>
      </View>

      {notifications.length === 0 ? (
        <EmptyState
          icon="notifications-outline"
          title="All caught up!"
          subtitle="You have no notifications right now"
        />
      ) : (
        <FlatList
          data={notifications}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => (
            <TouchableOpacity onPress={() => handleMarkRead(item.id)} activeOpacity={0.85}>
              <Card style={[styles.notifCard, !item.isRead && styles.unread]}>
                <View style={styles.notifRow}>
                  <View style={[styles.iconWrap, !item.isRead && styles.iconWrapUnread]}>
                    <Icon name="notifications-outline" size={20} color={item.isRead ? colors.textMuted : colors.primary} />
                  </View>
                  <View style={styles.notifContent}>
                    <Text style={[styles.notifTitle, !item.isRead && styles.notifTitleUnread]}>
                      {item.title}
                    </Text>
                    <Text style={styles.notifBody} numberOfLines={2}>{item.body}</Text>
                    <Text style={styles.notifTime}>{fromNow(item.createdAt)}</Text>
                  </View>
                  {!item.isRead && <View style={styles.unreadDot} />}
                </View>
              </Card>
            </TouchableOpacity>
          )}
        />
      )}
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
  markAll: { ...typography.body, color: colors.primary, fontWeight: '600' },
  list: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xxl },
  notifCard: { marginBottom: spacing.sm },
  unread: { backgroundColor: `${colors.primary}0A` },
  notifRow: { flexDirection: 'row', alignItems: 'flex-start' },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    backgroundColor: colors.cream,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  iconWrapUnread: { backgroundColor: `${colors.primary}22` },
  notifContent: { flex: 1 },
  notifTitle: { ...typography.body, color: colors.textSecondary },
  notifTitleUnread: { ...typography.title, color: colors.text },
  notifBody: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
  notifTime: { ...typography.caption, color: colors.textMuted, marginTop: spacing.xs },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
    marginTop: spacing.xs,
    marginLeft: spacing.xs,
  },
});
