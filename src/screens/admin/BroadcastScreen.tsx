import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { AdminStackParamList } from '../../navigation/types';
import { colors, spacing, typography, radius } from '../../theme';
import { Button, Card, Input } from '../../components';
import { adminApi } from '../../api';
import { apiError } from '../../api/client';

type Nav = NativeStackNavigationProp<AdminStackParamList>;

export const BroadcastScreen: React.FC = () => {
  useNavigation<Nav>();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSend = async () => {
    if (!title.trim()) { Alert.alert('Validation', 'Notification title is required.'); return; }
    if (!body.trim()) { Alert.alert('Validation', 'Notification body is required.'); return; }

    Alert.alert(
      'Send Broadcast',
      `Send "${title}" to all customers?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Send', onPress: async () => {
            setLoading(true);
            try {
              const result = await adminApi.broadcast(title.trim(), body.trim());
              Alert.alert(
                'Broadcast Sent!',
                `Notification delivered to ${result.recipients} recipient${result.recipients !== 1 ? 's' : ''}.`,
                [{ text: 'OK', onPress: () => { setTitle(''); setBody(''); } }]
              );
            } catch (e) {
              Alert.alert('Error', apiError(e));
            } finally {
              setLoading(false);
            }
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.navBar}>
        <Text style={styles.navTitle}>Broadcast</Text>
      </View>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView style={styles.scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {/* Info banner */}
          <Card style={styles.infoBanner}>
            <View style={styles.infoRow}>
              <Icon name="megaphone-outline" size={24} color={colors.primary} />
              <View style={styles.infoText}>
                <Text style={styles.infoTitle}>Push Notification Broadcast</Text>
                <Text style={styles.infoSubtitle}>Send a push notification to all customers who have notifications enabled.</Text>
              </View>
            </View>
          </Card>

          <Input
            label="Title *"
            value={title}
            onChangeText={setTitle}
            placeholder="e.g. Weekend Special Offer!"
            maxLength={100}
          />
          <Text style={styles.charCount}>{title.length}/100</Text>

          <Input
            label="Message *"
            value={body}
            onChangeText={setBody}
            placeholder="Write your message here…"
            multiline
            numberOfLines={5}
            style={styles.bodyInput}
            maxLength={300}
          />
          <Text style={styles.charCount}>{body.length}/300</Text>

          <Button
            title="Send to All Customers"
            onPress={handleSend}
            loading={loading}
            style={styles.sendBtn}
          />

          {/* Note */}
          <Card style={styles.noteCard}>
            <View style={styles.noteRow}>
              <Icon name="information-circle-outline" size={18} color={colors.info} />
              <Text style={styles.noteText}>
                Broadcasts are sent immediately to all customers with push notifications enabled. Use responsibly.
              </Text>
            </View>
          </Card>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  navBar: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md, backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.border },
  navTitle: { ...typography.h2, color: colors.text },
  scroll: { flex: 1 },
  content: { padding: spacing.lg, paddingBottom: spacing.xxl },
  infoBanner: { flexDirection: 'row', marginBottom: spacing.lg, backgroundColor: `${colors.primary}0D` },
  infoRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  infoText: { flex: 1 },
  infoTitle: { ...typography.title, color: colors.text },
  infoSubtitle: { ...typography.caption, color: colors.textSecondary, marginTop: 4 },
  charCount: { ...typography.caption, color: colors.textMuted, textAlign: 'right', marginTop: -spacing.sm, marginBottom: spacing.md },
  bodyInput: { height: 120, textAlignVertical: 'top', paddingTop: spacing.md },
  sendBtn: { marginTop: spacing.md },
  noteCard: { marginTop: spacing.lg, backgroundColor: `${colors.info}0D` },
  noteRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  noteText: { flex: 1, ...typography.caption, color: colors.info, lineHeight: 18 },
});
