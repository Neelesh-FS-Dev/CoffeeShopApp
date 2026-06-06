import React, { useEffect } from 'react';
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { AuthStackParamList } from '../../navigation/types';
import { colors, spacing, typography } from '../../theme';
import { storage } from '../../services/storage';

type Props = NativeStackScreenProps<AuthStackParamList, 'Splash'>;

/* Brief branded splash that routes to onboarding (first run) or login. */
export const SplashScreen: React.FC<Props> = ({ navigation }) => {
  useEffect(() => {
    const timer = setTimeout(async () => {
      const onboarded = await storage.isOnboarded();
      navigation.replace(onboarded ? 'PhoneLogin' : 'Onboarding');
    }, 1400);
    return () => clearTimeout(timer);
  }, [navigation]);

  return (
    <View style={styles.container}>
      <View style={styles.logo}>
        <Icon name="cafe" size={64} color={colors.white} />
      </View>
      <Text style={styles.title}>Coffee Shop</Text>
      <Text style={styles.tagline}>Brewed fresh, just for you</Text>
      <ActivityIndicator color={colors.white} style={styles.spinner} />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  logo: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: colors.primaryDark,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xl,
  },
  title: { ...typography.h1, color: colors.white },
  tagline: { ...typography.body, color: colors.cream, marginTop: spacing.sm },
  spinner: { marginTop: spacing.xxl },
});
