import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Switch,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { CustomerStackParamList } from '../../navigation/types';
import { colors, spacing, typography, radius, shadow } from '../../theme';
import { Button, Card, Input, Loader } from '../../components';
import { userApi } from '../../api';
import { apiError } from '../../api/client';
import { disconnectSocket } from '../../services/socket';
import { useAppDispatch, useAppSelector } from '../../store';
import { logout, setUser } from '../../store/authSlice';
import { formatDate } from '../../utils/format';

type Nav = NativeStackNavigationProp<CustomerStackParamList>;

export const ProfileScreen: React.FC = () => {
  const navigation = useNavigation<Nav>();
  const dispatch = useAppDispatch();
  const authUser = useAppSelector((s) => s.auth.user);

  const [name, setName] = useState(authUser?.name ?? '');
  const [email, setEmail] = useState(authUser?.email ?? '');
  const [birthday, setBirthday] = useState<Date | null>(
    authUser?.birthday ? new Date(authUser.birthday) : null
  );
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [notificationsEnabled, setNotificationsEnabled] = useState(authUser?.notificationsEnabled ?? true);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    try {
      const updated = await userApi.updateProfile({
        name: name || undefined,
        email: email || undefined,
        birthday: birthday ? birthday.toISOString().split('T')[0] : undefined,
      });
      dispatch(setUser(updated));
      Alert.alert('Saved', 'Profile updated successfully.');
    } catch (e) {
      Alert.alert('Error', apiError(e));
    } finally {
      setSaving(false);
    }
  };

  const handleNotificationsToggle = async (val: boolean) => {
    setNotificationsEnabled(val);
    try {
      const updated = await userApi.updateProfile({ notificationsEnabled: val });
      dispatch(setUser(updated));
    } catch (e) {
      Alert.alert('Error', apiError(e));
      setNotificationsEnabled(!val);
    }
  };

  const handleLogout = async () => {
    Alert.alert('Logout', 'Are you sure you want to logout?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Logout',
        style: 'destructive',
        onPress: async () => {
          disconnectSocket();
          await dispatch(logout());
        },
      },
    ]);
  };

  if (loading) return <Loader label="Loading profile..." />;

  const user = authUser;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <Text style={styles.pageTitle}>Profile</Text>

        {/* Avatar + summary */}
        <Card style={styles.avatarCard}>
          <View style={styles.avatarCircle}>
            <Icon name="person" size={40} color={colors.white} />
          </View>
          <View style={styles.userInfo}>
            <Text style={styles.userName}>{user?.name || 'Coffee Lover'}</Text>
            <Text style={styles.userPhone}>{user?.phone || ''}</Text>
            <View style={styles.pointsBadge}>
              <Icon name="trophy-outline" size={14} color={colors.accent} />
              <Text style={styles.pointsText}>{user?.loyaltyPoints ?? 0} points</Text>
            </View>
          </View>
        </Card>

        {/* Edit profile */}
        <Card style={styles.section}>
          <Text style={styles.sectionTitle}>Edit Profile</Text>
          <Input
            label="Name"
            placeholder="Your name"
            value={name}
            onChangeText={setName}
          />
          <Input
            label="Email"
            placeholder="your@email.com"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
          />
          <Text style={styles.fieldLabel}>Birthday</Text>
          <TouchableOpacity
            style={styles.dateBtn}
            onPress={() => setShowDatePicker(true)}
          >
            <Icon name="calendar-outline" size={16} color={colors.primary} />
            <Text style={styles.dateBtnText}>
              {birthday ? formatDate(birthday) : 'Select birthday'}
            </Text>
          </TouchableOpacity>
          {showDatePicker && (
            <DateTimePicker
              value={birthday ?? new Date(1990, 0, 1)}
              mode="date"
              display={Platform.OS === 'ios' ? 'spinner' : 'default'}
              maximumDate={new Date()}
              onChange={(_, date) => {
                setShowDatePicker(Platform.OS === 'ios');
                if (date) setBirthday(date);
              }}
            />
          )}
          <Button title="Save Changes" onPress={handleSave} loading={saving} style={styles.saveBtn} />
        </Card>

        {/* Preferences */}
        <Card style={styles.section}>
          <Text style={styles.sectionTitle}>Preferences</Text>
          <View style={styles.toggleRow}>
            <View style={styles.toggleInfo}>
              <Icon name="notifications-outline" size={20} color={colors.text} />
              <Text style={styles.toggleLabel}>Push Notifications</Text>
            </View>
            <Switch
              value={notificationsEnabled}
              onValueChange={handleNotificationsToggle}
              trackColor={{ true: colors.primary }}
              thumbColor={colors.white}
            />
          </View>
        </Card>

        {/* Links */}
        <Card style={styles.section}>
          {[
            { icon: 'location-outline', label: 'My Addresses', screen: 'AddressBook' as const },
            { icon: 'heart-outline', label: 'Favourites', screen: 'Favourites' as const },
            { icon: 'notifications-outline', label: 'Notifications', screen: 'Notifications' as const },
            { icon: 'calendar-outline', label: 'Table Booking', screen: 'TableBooking' as const },
          ].map(({ icon, label, screen }) => (
            <TouchableOpacity
              key={screen}
              style={styles.linkRow}
              onPress={() => navigation.navigate(screen)}
            >
              <Icon name={icon} size={20} color={colors.text} />
              <Text style={styles.linkLabel}>{label}</Text>
              <Icon name="chevron-forward" size={18} color={colors.textMuted} />
            </TouchableOpacity>
          ))}
        </Card>

        {/* Logout */}
        <Button
          title="Logout"
          variant="danger"
          onPress={handleLogout}
          style={styles.logoutBtn}
        />
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  scroll: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xxl },
  pageTitle: { ...typography.h2, color: colors.text, marginTop: spacing.md, marginBottom: spacing.lg },
  avatarCard: { flexDirection: 'row', alignItems: 'center' },
  avatarCircle: {
    width: 72,
    height: 72,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.lg,
  },
  userInfo: { flex: 1 },
  userName: { ...typography.h3, color: colors.text },
  userPhone: { ...typography.body, color: colors.textSecondary, marginTop: 2 },
  pointsBadge: { flexDirection: 'row', alignItems: 'center', marginTop: spacing.xs },
  pointsText: { ...typography.caption, color: colors.accent, fontWeight: '700', marginLeft: spacing.xs },
  section: { marginTop: spacing.md },
  sectionTitle: { ...typography.title, color: colors.text, marginBottom: spacing.md },
  fieldLabel: { ...typography.caption, color: colors.textSecondary, marginBottom: spacing.xs, fontWeight: '600' },
  dateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.md,
  },
  dateBtnText: { ...typography.body, color: colors.text, marginLeft: spacing.sm },
  saveBtn: { marginTop: spacing.xs },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.xs,
  },
  toggleInfo: { flexDirection: 'row', alignItems: 'center' },
  toggleLabel: { ...typography.body, color: colors.text, marginLeft: spacing.md },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  linkLabel: { ...typography.body, color: colors.text, flex: 1, marginLeft: spacing.md },
  logoutBtn: { marginTop: spacing.xl },
});
