import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Alert,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';
import { colors, spacing, typography, radius, shadow } from '../../theme';
import { Card, EmptyState, Loader } from '../../components';
import { loyaltyApi } from '../../api';
import { apiError } from '../../api/client';
import { LoyaltyTransaction } from '../../types/models';
import { formatCurrency, formatDate } from '../../utils/format';

export const LoyaltyWalletScreen: React.FC = () => {
  const [balance, setBalance] = useState<{ points: number; valueRupees: number } | null>(null);
  const [transactions, setTransactions] = useState<LoyaltyTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const [bal, history] = await Promise.all([
        loyaltyApi.balance(),
        loyaltyApi.history(1),
      ]);
      setBalance({ points: bal.points, valueRupees: bal.valueRupees });
      setTransactions(history.items);
    } catch (e) {
      Alert.alert('Error', apiError(e));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const onRefresh = () => {
    setRefreshing(true);
    load();
  };

  if (loading) return <Loader label="Loading loyalty..." />;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <FlatList
        data={transactions}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
        ListHeaderComponent={
          <View>
            <Text style={styles.pageTitle}>Loyalty Wallet</Text>

            {/* Balance card */}
            <View style={styles.balanceCard}>
              <Icon name="trophy" size={36} color={colors.white} />
              <Text style={styles.pointsValue}>{balance?.points ?? 0}</Text>
              <Text style={styles.pointsLabel}>Points</Text>
              <Text style={styles.rupeeValue}>≈ {formatCurrency(balance?.valueRupees ?? 0)} value</Text>
            </View>

            {/* How to earn */}
            <Card style={styles.infoCard}>
              <View style={styles.infoHeader}>
                <Icon name="information-circle-outline" size={20} color={colors.primary} />
                <Text style={styles.infoTitle}>How to earn</Text>
              </View>
              <View style={styles.infoRow}>
                <Icon name="cart-outline" size={16} color={colors.textSecondary} />
                <Text style={styles.infoText}>Earn 1 point for every ₹10 spent</Text>
              </View>
              <View style={styles.infoRow}>
                <Icon name="gift-outline" size={16} color={colors.textSecondary} />
                <Text style={styles.infoText}>100 points = ₹10 redeemable value</Text>
              </View>
              <View style={styles.infoRow}>
                <Icon name="sparkles-outline" size={16} color={colors.textSecondary} />
                <Text style={styles.infoText}>Birthday month: earn 2× points!</Text>
              </View>
            </Card>

            <Text style={styles.historyTitle}>Transaction History</Text>
          </View>
        }
        ListEmptyComponent={
          <EmptyState
            icon="time-outline"
            title="No transactions yet"
            subtitle="Start ordering to earn loyalty points"
          />
        }
        renderItem={({ item }) => {
          const isEarn = item.type === 'earn' || item.type === 'bonus';
          const sign = isEarn ? '+' : '−';
          const ptColor = isEarn ? colors.success : colors.danger;
          return (
            <Card style={styles.txRow}>
              <View style={[styles.txIcon, { backgroundColor: `${ptColor}22` }]}>
                <Icon
                  name={isEarn ? 'arrow-up-circle-outline' : 'arrow-down-circle-outline'}
                  size={20}
                  color={ptColor}
                />
              </View>
              <View style={styles.txInfo}>
                <Text style={styles.txDesc}>{item.description || (isEarn ? 'Points earned' : 'Points redeemed')}</Text>
                <Text style={styles.txDate}>{formatDate(item.createdAt)}</Text>
              </View>
              <View style={styles.txRight}>
                <Text style={[styles.txPoints, { color: ptColor }]}>
                  {sign}{item.points} pts
                </Text>
                <Text style={styles.txBalance}>{item.balanceAfter} pts</Text>
              </View>
            </Card>
          );
        }}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  list: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xxl },
  pageTitle: { ...typography.h2, color: colors.text, marginTop: spacing.md, marginBottom: spacing.lg },
  balanceCard: {
    backgroundColor: colors.primary,
    borderRadius: radius.lg,
    padding: spacing.xl,
    alignItems: 'center',
    marginBottom: spacing.lg,
    ...shadow.card,
  },
  pointsValue: { fontSize: 52, fontWeight: '700', color: colors.white, marginTop: spacing.sm },
  pointsLabel: { ...typography.body, color: colors.cream },
  rupeeValue: { ...typography.body, color: colors.cream, marginTop: spacing.xs, opacity: 0.8 },
  infoCard: { marginBottom: spacing.lg },
  infoHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.md },
  infoTitle: { ...typography.title, color: colors.text, marginLeft: spacing.sm },
  infoRow: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.sm },
  infoText: { ...typography.body, color: colors.textSecondary, marginLeft: spacing.sm },
  historyTitle: { ...typography.h3, color: colors.text, marginBottom: spacing.md },
  txRow: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.sm },
  txIcon: { width: 40, height: 40, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', marginRight: spacing.md },
  txInfo: { flex: 1 },
  txDesc: { ...typography.body, color: colors.text },
  txDate: { ...typography.caption, color: colors.textMuted, marginTop: 2 },
  txRight: { alignItems: 'flex-end' },
  txPoints: { ...typography.title, fontWeight: '700' },
  txBalance: { ...typography.caption, color: colors.textMuted, marginTop: 2 },
});
