import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { AdminStackParamList } from '../../navigation/types';
import { colors, spacing, typography, radius } from '../../theme';
import { Button, Card, Input, Loader, EmptyState, PillGroup, SectionHeader } from '../../components';
import { adminApi } from '../../api';
import { apiError } from '../../api/client';
import { User } from '../../types/models';

type Nav = NativeStackNavigationProp<AdminStackParamList>;

const ROLE_OPTIONS: { label: string; value: 'staff' | 'admin' }[] = [
  { label: 'Staff', value: 'staff' },
  { label: 'Admin', value: 'admin' },
];

const ROLE_COLOR: Record<string, string> = {
  admin: colors.danger,
  staff: colors.info,
  customer: colors.textSecondary,
};

export const StaffManagerScreen: React.FC = () => {
  useNavigation<Nav>();
  const [staff, setStaff] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Form state
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'staff' | 'admin'>('staff');
  const [adding, setAdding] = useState(false);

  const load = useCallback(async () => {
    try {
      const list = await adminApi.listStaff();
      setStaff(list);
    } catch (e) {
      Alert.alert('Error', apiError(e));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const onRefresh = () => { setRefreshing(true); load(); };

  const handleAdd = async () => {
    if (!name.trim() || !email.trim() || !password) {
      Alert.alert('Validation', 'Name, email and password are required.');
      return;
    }
    setAdding(true);
    try {
      await adminApi.createStaff({ name: name.trim(), email: email.trim(), password, role });
      setName(''); setEmail(''); setPassword(''); setRole('staff');
      load();
    } catch (e) {
      Alert.alert('Error', apiError(e));
    } finally {
      setAdding(false);
    }
  };

  const handleToggleActive = async (member: User) => {
    const newActive = !(member as User & { isActive?: boolean }).isActive;
    try {
      await adminApi.updateStaff(member.id, { isActive: newActive });
      load();
    } catch (e) {
      Alert.alert('Error', apiError(e));
    }
  };

  const handleDisable = (member: User) => {
    Alert.alert('Disable Staff', `Disable "${member.name ?? member.email}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Disable', style: 'destructive', onPress: async () => {
          try {
            await adminApi.deleteStaff(member.id);
            load();
          } catch (e) {
            Alert.alert('Error', apiError(e));
          }
        },
      },
    ]);
  };

  if (loading) return <Loader label="Loading staff…" />;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.navBar}>
        <Text style={styles.navTitle}>Staff Manager</Text>
      </View>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
      >
        {/* Add staff form */}
        <Card style={styles.formCard}>
          <SectionHeader title="Add Staff" />
          <Input label="Full Name *" value={name} onChangeText={setName} placeholder="Jane Doe" />
          <Input label="Email *" value={email} onChangeText={setEmail} placeholder="jane@coffeeshop.com" keyboardType="email-address" autoCapitalize="none" />
          <Input label="Password *" value={password} onChangeText={setPassword} secureTextEntry placeholder="••••••••" />
          <Text style={styles.roleLabel}>Role</Text>
          <View style={styles.pillWrap}>
            <PillGroup options={ROLE_OPTIONS} value={role} onChange={setRole} />
          </View>
          <Button title="Add Staff Member" onPress={handleAdd} loading={adding} />
        </Card>

        {/* Staff list */}
        <SectionHeader title={`Team (${staff.length})`} />
        {staff.length === 0 ? (
          <EmptyState icon="people-outline" title="No staff members" subtitle="Add your first team member above." />
        ) : (
          staff.map((member) => {
            const isActive = (member as User & { isActive?: boolean }).isActive !== false;
            return (
              <Card key={member.id} style={styles.memberCard}>
                <View style={styles.memberRow}>
                  <View style={styles.avatar}>
                    <Icon name="person" size={22} color={colors.primaryLight} />
                  </View>
                  <View style={styles.memberInfo}>
                    <Text style={styles.memberName}>{member.name ?? 'Unknown'}</Text>
                    <Text style={styles.memberEmail}>{member.email}</Text>
                    <View style={[styles.roleBadge, { backgroundColor: `${ROLE_COLOR[member.role] ?? colors.textSecondary}22` }]}>
                      <Text style={[styles.roleText, { color: ROLE_COLOR[member.role] ?? colors.textSecondary }]}>
                        {member.role.charAt(0).toUpperCase() + member.role.slice(1)}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.memberActions}>
                    <TouchableOpacity
                      style={[styles.statusDot, { backgroundColor: isActive ? `${colors.success}22` : `${colors.danger}22` }]}
                      onPress={() => handleToggleActive(member)}
                    >
                      <View style={[styles.dot, { backgroundColor: isActive ? colors.success : colors.danger }]} />
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.disableBtn} onPress={() => handleDisable(member)}>
                      <Icon name="ban-outline" size={18} color={colors.danger} />
                    </TouchableOpacity>
                  </View>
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
  roleLabel: { ...typography.caption, color: colors.textSecondary, marginBottom: spacing.xs, fontWeight: '600' },
  pillWrap: { marginBottom: spacing.md },
  memberCard: { marginBottom: spacing.sm, padding: spacing.md },
  memberRow: { flexDirection: 'row', alignItems: 'center' },
  avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.cream, alignItems: 'center', justifyContent: 'center', marginRight: spacing.md },
  memberInfo: { flex: 1 },
  memberName: { ...typography.title, color: colors.text },
  memberEmail: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
  roleBadge: { paddingHorizontal: spacing.sm, paddingVertical: 3, borderRadius: radius.pill, alignSelf: 'flex-start', marginTop: spacing.xs },
  roleText: { ...typography.caption, fontWeight: '700' },
  memberActions: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  statusDot: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 10, height: 10, borderRadius: 5 },
  disableBtn: { width: 32, height: 32, borderRadius: 16, backgroundColor: `${colors.danger}11`, alignItems: 'center', justifyContent: 'center' },
});
