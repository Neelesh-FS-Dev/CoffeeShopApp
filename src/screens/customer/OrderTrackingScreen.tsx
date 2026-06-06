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
import { CustomerStackParamList } from '../../navigation/types';
import { colors, spacing, typography, radius, shadow } from '../../theme';
import { Button, Card, Loader, StatusBadge } from '../../components';
import { orderApi, reviewApi } from '../../api';
import { apiError } from '../../api/client';
import { getSocket, SocketEvents } from '../../services/socket';
import { useSocketEvent } from '../../hooks/useSocket';
import { Order, OrderStatus } from '../../types/models';
import {
  formatCurrency,
  formatDateTime,
  minutesUntil,
  ORDER_STATUS_LABEL,
  ORDER_STEPS,
} from '../../utils/format';

type Props = NativeStackScreenProps<CustomerStackParamList, 'OrderTracking'>;

const STEP_ICONS: Record<string, string> = {
  pending: 'time-outline',
  accepted: 'checkmark-circle-outline',
  preparing: 'cafe-outline',
  ready: 'bag-check-outline',
  completed: 'checkmark-done-circle-outline',
};

export const OrderTrackingScreen: React.FC<Props> = ({ route, navigation }) => {
  const { orderId } = route.params;

  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [queuePosition, setQueuePosition] = useState<number | null>(null);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [reviewSubmitted, setReviewSubmitted] = useState(false);
  const [reviewLoading, setReviewLoading] = useState(false);

  const loadOrder = useCallback(async () => {
    try {
      const o = await orderApi.get(orderId);
      setOrder(o);
      setQueuePosition(o.queuePosition);
    } catch (e) {
      Alert.alert('Error', apiError(e));
    } finally {
      setLoading(false);
    }
  }, [orderId]);

  useEffect(() => {
    loadOrder();
    const socket = getSocket();
    socket?.emit('order:subscribe', orderId);
    return () => {
      socket?.emit('order:unsubscribe', orderId);
    };
  }, [orderId, loadOrder]);

  useSocketEvent<{ orderId: string; status: OrderStatus; estimatedReadyAt?: string }>(
    SocketEvents.ORDER_STATUS_UPDATE,
    (payload) => {
      if (payload.orderId !== orderId) return;
      setOrder((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          status: payload.status,
          estimatedReadyAt: payload.estimatedReadyAt ?? prev.estimatedReadyAt,
        };
      });
    }
  );

  useSocketEvent<{ orderId: string; queuePosition: number }>(
    SocketEvents.QUEUE_UPDATE,
    (payload) => {
      if (payload.orderId !== orderId) return;
      setQueuePosition(payload.queuePosition);
    }
  );

  const handleSubmitReview = async () => {
    if (rating === 0) {
      Alert.alert('Rating required', 'Please select a star rating.');
      return;
    }
    setReviewLoading(true);
    try {
      await reviewApi.create({ orderId, rating, comment: comment || undefined });
      setReviewSubmitted(true);
      Alert.alert('Thank you!', 'Your review has been submitted.');
    } catch (e) {
      Alert.alert('Error', apiError(e));
    } finally {
      setReviewLoading(false);
    }
  };

  if (loading) return <Loader label="Loading order..." />;
  if (!order) return null;

  const currentStepIndex = ORDER_STEPS.indexOf(order.status);
  const isCancelled = order.status === 'cancelled';
  const isCompleted = order.status === 'completed';
  const eta = minutesUntil(order.estimatedReadyAt);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Icon name="chevron-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Order {order.orderNumber}</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Status */}
        <Card style={styles.statusCard}>
          <View style={styles.statusRow}>
            <StatusBadge status={order.status} />
            <Text style={styles.orderDate}>{formatDateTime(order.createdAt)}</Text>
          </View>

          {!isCancelled && queuePosition != null && queuePosition > 0 && (
            <View style={styles.queueBlock}>
              <Text style={styles.queueNumber}>#{queuePosition}</Text>
              <Text style={styles.queueLabel}>in queue</Text>
            </View>
          )}

          {eta != null && eta > 0 && !isCompleted && !isCancelled && (
            <View style={styles.etaRow}>
              <Icon name="time-outline" size={16} color={colors.primary} />
              <Text style={styles.etaText}>Ready in ~{eta} min</Text>
            </View>
          )}
        </Card>

        {/* Stepper */}
        {isCancelled ? (
          <Card style={[styles.stepperCard, styles.cancelledCard]}>
            <Icon name="close-circle" size={40} color={colors.danger} />
            <Text style={styles.cancelledText}>Order Cancelled</Text>
          </Card>
        ) : (
          <Card style={styles.stepperCard}>
            {ORDER_STEPS.map((step, index) => {
              const done = index <= currentStepIndex;
              const active = index === currentStepIndex;
              const isLast = index === ORDER_STEPS.length - 1;
              return (
                <View key={step} style={styles.stepRow}>
                  <View style={styles.stepLeft}>
                    <View style={[styles.stepCircle, done && styles.stepCircleDone, active && styles.stepCircleActive]}>
                      <Icon
                        name={done ? 'checkmark' : STEP_ICONS[step] || 'ellipse-outline'}
                        size={16}
                        color={done ? colors.white : colors.textMuted}
                      />
                    </View>
                    {!isLast && (
                      <View style={[styles.stepLine, done && index < currentStepIndex && styles.stepLineDone]} />
                    )}
                  </View>
                  <Text style={[styles.stepLabel, done && styles.stepLabelDone, active && styles.stepLabelActive]}>
                    {ORDER_STATUS_LABEL[step]}
                  </Text>
                </View>
              );
            })}
          </Card>
        )}

        {/* Items */}
        <Card style={styles.section}>
          <Text style={styles.sectionTitle}>Items</Text>
          {(order.items ?? []).map((item) => (
            <View key={item.id} style={styles.itemRow}>
              <View style={styles.itemInfo}>
                <Text style={styles.itemName}>{item.productName}</Text>
                {item.customizations.length > 0 && (
                  <Text style={styles.itemOptions}>
                    {item.customizations.map((c) => c.optionName).join(', ')}
                  </Text>
                )}
              </View>
              <Text style={styles.itemQty}>×{item.quantity}</Text>
              <Text style={styles.itemTotal}>{formatCurrency(item.lineTotal)}</Text>
            </View>
          ))}
          <View style={styles.divider} />
          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>Total</Text>
            <Text style={styles.totalValue}>{formatCurrency(order.total)}</Text>
          </View>
        </Card>

        {/* Review section for completed orders */}
        {isCompleted && !reviewSubmitted && (
          <Card style={styles.section}>
            <Text style={styles.sectionTitle}>Rate your experience</Text>
            <View style={styles.starsRow}>
              {[1, 2, 3, 4, 5].map((star) => (
                <TouchableOpacity key={star} onPress={() => setRating(star)}>
                  <Icon
                    name={star <= rating ? 'star' : 'star-outline'}
                    size={32}
                    color={star <= rating ? colors.accent : colors.border}
                    style={styles.starIcon}
                  />
                </TouchableOpacity>
              ))}
            </View>
            <View style={styles.commentWrap}>
              <Text style={styles.commentLabel}>Comment (optional)</Text>
              <View style={styles.commentInput}>
                <Icon name="chatbubble-outline" size={16} color={colors.textMuted} style={styles.commentIcon} />
                <Text
                  style={styles.commentPlaceholder}
                  onPress={() => {}}
                >
                  {comment || 'Tell us how it was...'}
                </Text>
              </View>
            </View>
            <Button
              title="Submit Review"
              onPress={handleSubmitReview}
              loading={reviewLoading}
              style={styles.reviewBtn}
            />
          </Card>
        )}

        {isCompleted && reviewSubmitted && (
          <Card style={styles.section}>
            <View style={styles.reviewDoneRow}>
              <Icon name="checkmark-circle" size={24} color={colors.success} />
              <Text style={styles.reviewDoneText}>Review submitted — thank you!</Text>
            </View>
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
  statusCard: { marginTop: spacing.md },
  statusRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  orderDate: { ...typography.caption, color: colors.textMuted },
  queueBlock: { alignItems: 'center', marginTop: spacing.md },
  queueNumber: { fontSize: 48, fontWeight: '700', color: colors.primary },
  queueLabel: { ...typography.body, color: colors.textSecondary },
  etaRow: { flexDirection: 'row', alignItems: 'center', marginTop: spacing.md },
  etaText: { ...typography.body, color: colors.primary, fontWeight: '600', marginLeft: spacing.xs },
  stepperCard: { marginTop: spacing.md },
  cancelledCard: { alignItems: 'center', paddingVertical: spacing.xl },
  cancelledText: { ...typography.h3, color: colors.danger, marginTop: spacing.md },
  stepRow: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: spacing.xs },
  stepLeft: { alignItems: 'center', marginRight: spacing.md },
  stepCircle: {
    width: 32,
    height: 32,
    borderRadius: radius.pill,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  stepCircleDone: { backgroundColor: colors.primary, borderColor: colors.primary },
  stepCircleActive: { borderColor: colors.primary },
  stepLine: { width: 2, height: 28, backgroundColor: colors.border, marginTop: 2 },
  stepLineDone: { backgroundColor: colors.primary },
  stepLabel: { ...typography.body, color: colors.textMuted, paddingTop: 6 },
  stepLabelDone: { color: colors.textSecondary },
  stepLabelActive: { ...typography.title, color: colors.primary },
  section: { marginTop: spacing.md },
  sectionTitle: { ...typography.title, color: colors.text, marginBottom: spacing.md },
  itemRow: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.sm },
  itemInfo: { flex: 1 },
  itemName: { ...typography.body, color: colors.text },
  itemOptions: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
  itemQty: { ...typography.body, color: colors.textSecondary, marginHorizontal: spacing.md },
  itemTotal: { ...typography.body, color: colors.text, fontWeight: '600' },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: spacing.md },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between' },
  totalLabel: { ...typography.title, color: colors.text },
  totalValue: { ...typography.h3, color: colors.primary },
  starsRow: { flexDirection: 'row', justifyContent: 'center', marginBottom: spacing.lg },
  starIcon: { marginHorizontal: spacing.sm },
  commentWrap: { marginBottom: spacing.md },
  commentLabel: { ...typography.caption, color: colors.textSecondary, marginBottom: spacing.xs, fontWeight: '600' },
  commentInput: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    height: 50,
  },
  commentIcon: { marginRight: spacing.sm },
  commentPlaceholder: { ...typography.body, color: colors.textMuted, flex: 1 },
  reviewBtn: { marginTop: spacing.sm },
  reviewDoneRow: { flexDirection: 'row', alignItems: 'center' },
  reviewDoneText: { ...typography.body, color: colors.success, marginLeft: spacing.sm, fontWeight: '600' },
});
