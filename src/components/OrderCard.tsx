import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import { Card, StatusBadge } from './index';
import { colors, spacing, typography } from '../theme';
import { Order } from '../types/models';
import { formatCurrency, formatDateTime, ORDER_TYPE_LABEL } from '../utils/format';

export const OrderCard: React.FC<{ order: Order; onPress?: () => void }> = ({ order, onPress }) => {
  const itemCount = (order.items || []).reduce((n, i) => n + i.quantity, 0);
  return (
    <Card onPress={onPress} style={styles.card}>
      <View style={styles.row}>
        <Text style={styles.number}>{order.orderNumber}</Text>
        <StatusBadge status={order.status} />
      </View>
      <Text style={styles.meta}>
        {ORDER_TYPE_LABEL[order.type]} · {itemCount} item{itemCount !== 1 ? 's' : ''} · {formatDateTime(order.createdAt)}
      </Text>
      <View style={styles.footer}>
        <Text style={styles.total}>{formatCurrency(order.total)}</Text>
        {order.queuePosition ? (
          <View style={styles.queue}>
            <Icon name="people-outline" size={14} color={colors.primary} />
            <Text style={styles.queueText}>#{order.queuePosition} in queue</Text>
          </View>
        ) : null}
      </View>
    </Card>
  );
};

const styles = StyleSheet.create({
  card: { marginBottom: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  number: { ...typography.title, color: colors.text },
  meta: { ...typography.caption, color: colors.textSecondary, marginTop: spacing.xs },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: spacing.sm },
  total: { ...typography.h3, color: colors.primary },
  queue: { flexDirection: 'row', alignItems: 'center' },
  queueText: { ...typography.caption, color: colors.primary, marginLeft: 4, fontWeight: '600' },
});
