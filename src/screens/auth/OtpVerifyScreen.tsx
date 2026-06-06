import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, KeyboardAvoidingView, Platform, TouchableOpacity, Alert } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { AuthStackParamList } from '../../navigation/types';
import { colors, spacing, typography } from '../../theme';
import { Button, Input } from '../../components';
import { authApi } from '../../api';
import { apiError } from '../../api/client';
import { useAppDispatch } from '../../store';
import { verifyOtp } from '../../store/authSlice';
import { registerForPush } from '../../services/push';

type Props = NativeStackScreenProps<AuthStackParamList, 'OtpVerify'>;

export const OtpVerifyScreen: React.FC<Props> = ({ route, navigation }) => {
  const { phone, devCode } = route.params;
  const dispatch = useAppDispatch();
  const [code, setCode] = useState(devCode || '');
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(false);
  const [seconds, setSeconds] = useState(30);

  useEffect(() => {
    if (seconds <= 0) return;
    const t = setTimeout(() => setSeconds((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [seconds]);

  const verify = async () => {
    if (code.length < 4) {
      Alert.alert('Enter OTP', 'Please enter the code sent to your phone.');
      return;
    }
    setLoading(true);
    try {
      // verifyOtp thunk persists tokens + flips auth state, which swaps the
      // navigator to the customer app automatically.
      await dispatch(verifyOtp({ phone, code, name: name || undefined })).unwrap();
      registerForPush().catch(() => undefined);
    } catch (e) {
      Alert.alert('Verification failed', apiError(e));
      setLoading(false);
    }
  };

  const resend = async () => {
    try {
      const res = await authApi.sendOtp(phone);
      setSeconds(30);
      if (res.devCode) setCode(res.devCode);
      Alert.alert('OTP resent', `A new code was sent to ${phone}`);
    } catch (e) {
      Alert.alert('Could not resend', apiError(e));
    }
  };

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Text style={styles.title}>Verify your number</Text>
      <Text style={styles.subtitle}>Enter the code sent to {phone}</Text>
      {devCode ? <Text style={styles.devHint}>Dev OTP: {devCode}</Text> : null}

      <Input
        label="OTP code"
        keyboardType="number-pad"
        placeholder="------"
        value={code}
        onChangeText={setCode}
        maxLength={6}
        style={styles.otpInput}
      />
      <Input label="Your name (optional)" placeholder="e.g. Sam" value={name} onChangeText={setName} />

      <Button title="Verify & Continue" onPress={verify} loading={loading} />

      <View style={styles.resendRow}>
        {seconds > 0 ? (
          <Text style={styles.resendText}>Resend code in {seconds}s</Text>
        ) : (
          <TouchableOpacity onPress={resend}>
            <Text style={styles.resendLink}>Resend OTP</Text>
          </TouchableOpacity>
        )}
      </View>

      <TouchableOpacity onPress={() => navigation.goBack()}>
        <Text style={styles.changeNumber}>Change number</Text>
      </TouchableOpacity>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background, justifyContent: 'center', padding: spacing.xl },
  title: { ...typography.h1, color: colors.text },
  subtitle: { ...typography.body, color: colors.textSecondary, marginTop: spacing.sm, marginBottom: spacing.xl },
  devHint: { ...typography.caption, color: colors.accent, marginBottom: spacing.md, fontWeight: '700' },
  otpInput: { letterSpacing: 8, textAlign: 'center', fontSize: 22 },
  resendRow: { alignItems: 'center', marginTop: spacing.lg },
  resendText: { ...typography.body, color: colors.textMuted },
  resendLink: { ...typography.body, color: colors.primary, fontWeight: '700' },
  changeNumber: { ...typography.body, color: colors.textSecondary, textAlign: 'center', marginTop: spacing.lg },
});
