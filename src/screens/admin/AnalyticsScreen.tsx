import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  Dimensions,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { LineChart, BarChart } from 'react-native-chart-kit';
import { AdminStackParamList } from '../../navigation/types';
import { colors, spacing, typography, radius } from '../../theme';
import { Card, Loader, PillGroup, SectionHeader } from '../../components';
import { adminApi } from '../../api';
import { apiError } from '../../api/client';
import { formatCurrency } from '../../utils/format';

type Nav = NativeStackNavigationProp<AdminStackParamList>;
type Period = 'daily' | 'weekly' | 'monthly';

const CHART_WIDTH = Dimensions.get('window').width - 32;

const CHART_CONFIG = {
  backgroundGradientFrom: colors.surface,
  backgroundGradientTo: colors.surface,
  color: (o = 1) => `rgba(111,78,55,${o})`,
  labelColor: (o = 1) => `rgba(107,94,82,${o})`,
  decimalPlaces: 0,
  barPercentage: 0.6,
};

const PERIOD_OPTIONS: { label: string; value: Period }[] = [
  { label: 'Daily', value: 'daily' },
  { label: 'Weekly', value: 'weekly' },
  { label: 'Monthly', value: 'monthly' },
];

interface RevenueData { period: string; total: number; points: { date: string; revenue: number; orders: number }[] }
interface TopProduct { productId: string; name: string; quantitySold: number; revenue: number }
interface PeakHoursData { matrix: number[][]; days: string[] }
interface CustomerData { totalCustomers: number; repeatCustomers: number; repeatRate: number; topSpenders: { name: string; spent: number; orders: number }[] }

export const AnalyticsScreen: React.FC = () => {
  useNavigation<Nav>();
  const [period, setPeriod] = useState<Period>('daily');
  const [revenue, setRevenue] = useState<RevenueData | null>(null);
  const [topProducts, setTopProducts] = useState<TopProduct[]>([]);
  const [peakHours, setPeakHours] = useState<PeakHoursData | null>(null);
  const [customers, setCustomers] = useState<CustomerData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadRevenue = useCallback(async (p: Period) => {
    try {
      const r = await adminApi.revenue(p);
      setRevenue(r);
    } catch (e) {
      Alert.alert('Error', apiError(e));
    }
  }, []);

  const loadAll = useCallback(async () => {
    try {
      const [tp, ph, cust] = await Promise.all([
        adminApi.topProducts(),
        adminApi.peakHours(),
        adminApi.customers(),
      ]);
      setTopProducts(tp);
      setPeakHours(ph);
      setCustomers(cust);
    } catch (e) {
      Alert.alert('Error', apiError(e));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { loadRevenue(period); }, [period, loadRevenue]);
  useEffect(() => { loadAll(); }, [loadAll]);

  const onRefresh = () => { setRefreshing(true); loadRevenue(period); loadAll(); };

  const onPeriodChange = (p: Period) => {
    setPeriod(p);
    loadRevenue(p);
  };

  if (loading) return <Loader label="Loading analytics…" />;

  const revenuePoints = revenue?.points ?? [];
  const chartLabels = revenuePoints.map((p) => {
    const d = new Date(p.date);
    return `${d.getDate()}/${d.getMonth() + 1}`;
  });
  const chartData = revenuePoints.map((p) => p.revenue);

  const topProductLabels = topProducts.slice(0, 6).map((p) =>
    p.name.length > 8 ? p.name.slice(0, 7) + '…' : p.name
  );
  const topProductData = topProducts.slice(0, 6).map((p) => p.quantitySold);

  // Peak hours heatmap: matrix[day][hour]
  const DAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const matrixDays = peakHours?.days ?? DAYS_SHORT;
  const matrix = peakHours?.matrix ?? [];
  const maxVal = matrix.reduce((mx, row) => Math.max(mx, ...row.map(v => v ?? 0)), 1);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
      >
        <Text style={styles.screenTitle}>Analytics</Text>

        {/* Revenue */}
        <SectionHeader title="Revenue" />
        <View style={styles.pillWrap}>
          <PillGroup options={PERIOD_OPTIONS} value={period} onChange={onPeriodChange} />
        </View>
        <Card style={styles.totalCard}>
          <Text style={styles.totalLabel}>Total Revenue</Text>
          <Text style={styles.totalValue}>{formatCurrency(revenue?.total ?? 0)}</Text>
        </Card>

        {revenuePoints.length > 0 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <LineChart
              data={{ labels: chartLabels, datasets: [{ data: chartData }] }}
              width={Math.max(CHART_WIDTH, chartLabels.length * 48)}
              height={200}
              chartConfig={CHART_CONFIG}
              bezier
              style={styles.chart}
              yAxisLabel="₹"
              yAxisSuffix=""
            />
          </ScrollView>
        ) : (
          <Card><Text style={styles.noData}>No revenue data for this period.</Text></Card>
        )}

        {/* Top products */}
        <SectionHeader title="Top Products" />
        {topProductLabels.length > 0 ? (
          <>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <BarChart
                data={{ labels: topProductLabels, datasets: [{ data: topProductData }] }}
                width={Math.max(CHART_WIDTH, topProductLabels.length * 64)}
                height={200}
                chartConfig={CHART_CONFIG}
                style={styles.chart}
                fromZero
                showValuesOnTopOfBars
                yAxisLabel=""
                yAxisSuffix=""
              />
            </ScrollView>
            {topProducts.slice(0, 6).map((p, i) => (
              <Card key={p.productId} style={styles.productRow}>
                <View style={styles.productRank}>
                  <Text style={styles.rankNum}>{i + 1}</Text>
                </View>
                <View style={styles.productInfo}>
                  <Text style={styles.productName}>{p.name}</Text>
                  <Text style={styles.productMeta}>{p.quantitySold} sold · {formatCurrency(p.revenue)}</Text>
                </View>
              </Card>
            ))}
          </>
        ) : (
          <Card><Text style={styles.noData}>No product data available.</Text></Card>
        )}

        {/* Peak hours heatmap */}
        <SectionHeader title="Peak Hours" />
        <Card style={styles.heatmapCard}>
          <View style={styles.heatmapHours}>
            <Text style={styles.heatmapAxisLabel}>{''}</Text>
            {[0, 3, 6, 9, 12, 15, 18, 21].map((h) => (
              <Text key={h} style={styles.heatmapHourLabel}>{h}h</Text>
            ))}
          </View>
          {matrixDays.map((day, di) => {
            const row = matrix[di] ?? Array(24).fill(0);
            return (
              <View key={day} style={styles.heatmapRow}>
                <Text style={styles.heatmapDayLabel}>{day.slice(0, 3)}</Text>
                {row.map((val, hi) => {
                  const opacity = maxVal > 0 ? (val ?? 0) / maxVal : 0;
                  return (
                    <View
                      key={hi}
                      style={[styles.heatmapCell, { backgroundColor: `rgba(111,78,55,${opacity.toFixed(2)})` }]}
                    />
                  );
                })}
              </View>
            );
          })}
        </Card>

        {/* Customer insights */}
        <SectionHeader title="Customer Insights" />
        <View style={styles.customerStats}>
          <Card style={styles.customerStatCard}>
            <Text style={styles.customerStatValue}>{customers?.totalCustomers ?? 0}</Text>
            <Text style={styles.customerStatLabel}>Total Customers</Text>
          </Card>
          <Card style={styles.customerStatCard}>
            <Text style={styles.customerStatValue}>{(customers?.repeatRate ?? 0).toFixed(0)}%</Text>
            <Text style={styles.customerStatLabel}>Repeat Rate</Text>
          </Card>
        </View>
        {(customers?.topSpenders ?? []).length > 0 && (
          <>
            <Text style={styles.subSectionTitle}>Top Spenders</Text>
            {(customers?.topSpenders ?? []).map((s, i) => (
              <Card key={i} style={styles.spenderRow}>
                <View style={styles.spenderLeft}>
                  <Text style={styles.spenderRank}>#{i + 1}</Text>
                  <Text style={styles.spenderName}>{s.name}</Text>
                </View>
                <View style={styles.spenderRight}>
                  <Text style={styles.spenderSpent}>{formatCurrency(s.spent)}</Text>
                  <Text style={styles.spenderOrders}>{s.orders} orders</Text>
                </View>
              </Card>
            ))}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  scroll: { flex: 1 },
  content: { padding: spacing.lg, paddingBottom: spacing.xxl },
  screenTitle: { ...typography.h1, color: colors.text, marginBottom: spacing.sm },
  pillWrap: { marginBottom: spacing.md },
  totalCard: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.md },
  totalLabel: { ...typography.body, color: colors.textSecondary },
  totalValue: { ...typography.h2, color: colors.primary },
  chart: { borderRadius: radius.lg, marginBottom: spacing.md },
  noData: { ...typography.body, color: colors.textMuted, textAlign: 'center', paddingVertical: spacing.md },
  productRow: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.sm, padding: spacing.md },
  productRank: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.cream, alignItems: 'center', justifyContent: 'center', marginRight: spacing.md },
  rankNum: { ...typography.title, color: colors.primary },
  productInfo: { flex: 1 },
  productName: { ...typography.title, color: colors.text },
  productMeta: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
  heatmapCard: { padding: spacing.sm },
  heatmapHours: { flexDirection: 'row', alignItems: 'center', marginBottom: 4 },
  heatmapAxisLabel: { width: 32 },
  heatmapHourLabel: { flex: 1, ...typography.caption, color: colors.textMuted, textAlign: 'center', fontSize: 9 },
  heatmapRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 3 },
  heatmapDayLabel: { width: 32, ...typography.caption, color: colors.textSecondary, fontSize: 10 },
  heatmapCell: { flex: 1, height: 14, borderRadius: 2, marginHorizontal: 1 },
  customerStats: { flexDirection: 'row', gap: spacing.md, marginBottom: spacing.md },
  customerStatCard: { flex: 1, alignItems: 'center' },
  customerStatValue: { ...typography.h2, color: colors.primary },
  customerStatLabel: { ...typography.caption, color: colors.textSecondary, marginTop: 2, textAlign: 'center' },
  subSectionTitle: { ...typography.title, color: colors.text, marginBottom: spacing.sm, marginTop: spacing.sm },
  spenderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.sm, padding: spacing.md },
  spenderLeft: { flexDirection: 'row', alignItems: 'center' },
  spenderRank: { ...typography.caption, color: colors.textMuted, width: 28 },
  spenderName: { ...typography.title, color: colors.text },
  spenderRight: { alignItems: 'flex-end' },
  spenderSpent: { ...typography.title, color: colors.primary },
  spenderOrders: { ...typography.caption, color: colors.textSecondary },
});
