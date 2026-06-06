import React, { useState } from 'react';
import { View, Text, StyleSheet, KeyboardAvoidingView, Platform, Alert } from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { AuthStackParamList } from '../../navigation/types';
import { colors, spacing, typography } from '../../theme';
import { Button, Input } from '../../components';
import { apiError } from '../../api/client';
import { useAppDispatch } from '../../store';
import { staffLogin } from '../../store/authSlice';
import { registerForPush } from '../../services/push';

type Props = NativeStackScreenProps<AuthStackParamList, 'StaffLogin'>;

export const StaffLoginScreen: React.FC<Props> = ({ navigation }) => {
  const dispatch = useAppDispatch();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    if (!email || !password) {
      Alert.alert('Missing details', 'Enter your email and password.');
      return;
    }
    setLoading(true);
    try {
      await dispatch(staffLogin({ email: email.trim(), password })).unwrap();
      registerForPush().catch(() => undefined);
    } catch (e) {
      Alert.alert('Login failed', apiError(e));
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={styles.header}>
        <View style={styles.logo}>
          <Icon name="briefcase" size={36} color={colors.white} />
        </View>
        <Text style={styles.title}>Staff & Admin</Text>
        <Text style={styles.subtitle}>Log in with your work email</Text>
      </View>

      <Input
        label="Email"
        keyboardType="email-address"
        autoCapitalize="none"
        placeholder="you@coffeeshop.com"
        value={email}
        onChangeText={setEmail}
      />
      <Input label="Password" secureTextEntry placeholder="••••••••" value={password} onChangeText={setPassword} />
      <Button title="Log in" onPress={submit} loading={loading} />

      <Button title="Back to customer login" variant="ghost" onPress={() => navigation.goBack()} />
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background, justifyContent: 'center', padding: spacing.xl },
  header: { alignItems: 'center', marginBottom: spacing.xl },
  logo: { width: 72, height: 72, borderRadius: 36, backgroundColor: colors.primaryDark, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.lg },
  title: { ...typography.h1, color: colors.text },
  subtitle: { ...typography.body, color: colors.textSecondary, marginTop: spacing.sm },
});
