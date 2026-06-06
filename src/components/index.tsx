import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  ViewStyle,
  StyleProp,
  TouchableOpacity,
} from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import { colors, radius, spacing, typography, shadow } from '../theme';
import { OrderStatus } from '../types/models';
import { ORDER_STATUS_LABEL } from '../utils/format';

export { Button } from './Button';
export { Input } from './Input';

/* Card surface */
export const Card: React.FC<{ children: React.ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void }> = ({
  children,
  style,
  onPress,
}) => {
  const content = <View style={[styles.card, style]}>{children}</View>;
  return onPress ? (
    <TouchableOpacity activeOpacity={0.9} onPress={onPress}>
      {content}
    </TouchableOpacity>
  ) : (
    content
  );
};

/* Full-screen centered loader */
export const Loader: React.FC<{ label?: string }> = ({ label }) => (
  <View style={styles.loader}>
    <ActivityIndicator size="large" color={colors.primary} />
    {label ? <Text style={styles.loaderText}>{label}</Text> : null}
  </View>
);

/* Empty state with an icon + message */
export const EmptyState: React.FC<{ icon?: string; title: string; subtitle?: string }> = ({
  icon = 'cafe-outline',
  title,
  subtitle,
}) => (
  <View style={styles.empty}>
    <Icon name={icon} size={56} color={colors.primaryLight} />
    <Text style={styles.emptyTitle}>{title}</Text>
    {subtitle ? <Text style={styles.emptySubtitle}>{subtitle}</Text> : null}
  </View>
);

/* Colored status pill */
const STATUS_COLOR: Record<OrderStatus, string> = {
  pending: colors.statusPending,
  accepted: colors.statusAccepted,
  preparing: colors.statusPreparing,
  ready: colors.statusReady,
  completed: colors.statusCompleted,
  cancelled: colors.statusCancelled,
};

export const StatusBadge: React.FC<{ status: OrderStatus }> = ({ status }) => (
  <View style={[styles.badge, { backgroundColor: `${STATUS_COLOR[status]}22` }]}>
    <View style={[styles.dot, { backgroundColor: STATUS_COLOR[status] }]} />
    <Text style={[styles.badgeText, { color: STATUS_COLOR[status] }]}>{ORDER_STATUS_LABEL[status]}</Text>
  </View>
);

/* Section header */
export const SectionHeader: React.FC<{ title: string; action?: string; onAction?: () => void }> = ({
  title,
  action,
  onAction,
}) => (
  <View style={styles.sectionHeader}>
    <Text style={styles.sectionTitle}>{title}</Text>
    {action ? (
      <TouchableOpacity onPress={onAction}>
        <Text style={styles.sectionAction}>{action}</Text>
      </TouchableOpacity>
    ) : null}
  </View>
);

/* Quantity stepper */
export const QuantityStepper: React.FC<{ value: number; onChange: (v: number) => void; min?: number }> = ({
  value,
  onChange,
  min = 1,
}) => (
  <View style={styles.stepper}>
    <TouchableOpacity style={styles.stepBtn} onPress={() => onChange(Math.max(min, value - 1))}>
      <Icon name="remove" size={18} color={colors.primary} />
    </TouchableOpacity>
    <Text style={styles.stepValue}>{value}</Text>
    <TouchableOpacity style={styles.stepBtn} onPress={() => onChange(value + 1)}>
      <Icon name="add" size={18} color={colors.primary} />
    </TouchableOpacity>
  </View>
);

/* Pill toggle group (e.g. order type selector) */
export function PillGroup<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { label: string; value: T }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <View style={styles.pillGroup}>
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <TouchableOpacity
            key={opt.value}
            style={[styles.pill, active && styles.pillActive]}
            onPress={() => onChange(opt.value)}
          >
            <Text style={[styles.pillText, active && styles.pillTextActive]}>{opt.label}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: spacing.lg, ...shadow.card },
  loader: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background },
  loaderText: { marginTop: spacing.md, color: colors.textSecondary, ...typography.body },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xxl },
  emptyTitle: { ...typography.h3, color: colors.text, marginTop: spacing.lg, textAlign: 'center' },
  emptySubtitle: { ...typography.body, color: colors.textSecondary, marginTop: spacing.sm, textAlign: 'center' },
  badge: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.md, paddingVertical: 5, borderRadius: radius.pill, alignSelf: 'flex-start' },
  dot: { width: 7, height: 7, borderRadius: 4, marginRight: 6 },
  badgeText: { ...typography.caption, fontWeight: '700' },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.md, marginTop: spacing.lg },
  sectionTitle: { ...typography.h3, color: colors.text },
  sectionAction: { ...typography.body, color: colors.primary, fontWeight: '600' },
  stepper: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.cream, borderRadius: radius.pill },
  stepBtn: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  stepValue: { ...typography.title, color: colors.text, minWidth: 24, textAlign: 'center' },
  pillGroup: { flexDirection: 'row', backgroundColor: colors.cream, borderRadius: radius.pill, padding: 4 },
  pill: { flex: 1, paddingVertical: spacing.sm, borderRadius: radius.pill, alignItems: 'center' },
  pillActive: { backgroundColor: colors.primary },
  pillText: { ...typography.body, color: colors.textSecondary, fontWeight: '600' },
  pillTextActive: { color: colors.white },
});
