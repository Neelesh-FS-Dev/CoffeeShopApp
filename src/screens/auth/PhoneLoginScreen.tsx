import React, { useState } from 'react';
import { View, Text, StyleSheet, KeyboardAvoidingView, Platform, TouchableOpacity, Alert } from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { AuthStackParamList } from '../../navigation/types';
import { colors, spacing, typography } from '../../theme';
import { Button, Input } from '../../components';
import { authApi } from '../../api';
import { apiError } from '../../api/client';

type Props = NativeStackScreenProps<AuthStackParamList, 'PhoneLogin'>;

export const PhoneLoginScreen: React.FC<Props> = ({ navigation }) => {
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);

  const sendOtp = async () => {
    const digits = phone.replace(/\D/g, '');
    if (digits.length < 10) {
      Alert.alert('Invalid number', 'Please enter a valid 10-digit phone number.');
      return;
    }
    setLoading(true);
    try {
      const res = await authApi.sendOtp(digits);
      navigation.navigate('OtpVerify', { phone: res.phone, devCode: res.devCode });
    } catch (e) {
      Alert.alert('Could not send OTP', apiError(e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={styles.header}>
        <View style={styles.logo}>
          <Icon name="cafe" size={40} color={colors.white} />
        </View>
        <Text style={styles.title}>Welcome back</Text>
        <Text style={styles.subtitle}>Log in with your phone number to continue</Text>
      </View>

      <View style={styles.form}>
        <Input
          label="Phone number"
          keyboardType="phone-pad"
          placeholder="9876543210"
          value={phone}
          onChangeText={setPhone}
          maxLength={13}
          autoFocus
        />
        <Button title="Send OTP" onPress={sendOtp} loading={loading} />

        <TouchableOpacity style={styles.staffLink} onPress={() => navigation.navigate('StaffLogin')}>
          <Icon name="briefcase-outline" size={16} color={colors.textSecondary} />
          <Text style={styles.staffText}>Staff & Admin login</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.terms}>By continuing you agree to our Terms & Privacy Policy</Text>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background, justifyContent: 'center', padding: spacing.xl },
  header: { alignItems: 'center', marginBottom: spacing.xxl },
  logo: { width: 80, height: 80, borderRadius: 40, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.lg },
  title: { ...typography.h1, color: colors.text },
  subtitle: { ...typography.body, color: colors.textSecondary, marginTop: spacing.sm, textAlign: 'center' },
  form: {},
  staffLink: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: spacing.xl },
  staffText: { ...typography.body, color: colors.textSecondary, marginLeft: spacing.xs, fontWeight: '600' },
  terms: { ...typography.caption, color: colors.textMuted, textAlign: 'center', position: 'absolute', bottom: spacing.xl, left: spacing.xl, right: spacing.xl },
});
