import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Camera, CameraType } from 'react-native-camera-kit';
import { StaffStackParamList } from '../../navigation/types';
import { colors, spacing, typography, radius } from '../../theme';
import { orderApi } from '../../api';
import { apiError } from '../../api/client';

type Props = NativeStackScreenProps<StaffStackParamList, 'ScanTable'>;

export const StaffScanTableScreen: React.FC<Props> = ({ route, navigation }) => {
  const { orderId } = route.params;
  const [scanning, setScanning] = useState(true);
  const [processing, setProcessing] = useState(false);

  const handleQrRead = async (event: any) => {
    if (!scanning || processing) return;
    const raw: string = event?.nativeEvent?.codeStringValue ?? event?.codeStringValue ?? '';
    if (!raw) return;

    setScanning(false);
    setProcessing(true);

    // Try to parse JSON {code}, fall back to raw string
    let code = raw;
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed.code === 'string') {
        code = parsed.code;
      }
    } catch {
      // not JSON — use raw string as-is
    }

    try {
      await orderApi.attachTable(orderId, code);
      Alert.alert(
        'Table Attached',
        `Table successfully attached to order.`,
        [{ text: 'OK', onPress: () => navigation.goBack() }]
      );
    } catch (e) {
      Alert.alert('Attach Failed', apiError(e), [
        {
          text: 'Try Again',
          onPress: () => {
            setProcessing(false);
            setScanning(true);
          },
        },
        {
          text: 'Cancel',
          style: 'cancel',
          onPress: () => navigation.goBack(),
        },
      ]);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.cancelBtn}>
          <Icon name="close" size={24} color={colors.white} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Scan Table QR</Text>
        <View style={styles.headerSpacer} />
      </View>

      {/* Full-screen camera */}
      <Camera
        style={styles.camera}
        cameraType={CameraType.Back}
        scanBarcode
        onReadCode={handleQrRead}
        showFrame
        laserColor={colors.accent}
        frameColor={colors.white}
      />

      {/* Overlay hint */}
      <View style={styles.hintContainer} pointerEvents="none">
        <View style={styles.hintBox}>
          {processing ? (
            <>
              <Icon name="checkmark-circle" size={28} color={colors.accent} />
              <Text style={styles.hintText}>Processing...</Text>
            </>
          ) : (
            <>
              <Icon name="qr-code-outline" size={28} color={colors.white} />
              <Text style={styles.hintText}>Point camera at the table QR code</Text>
            </>
          )}
        </View>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.black },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: 'rgba(0,0,0,0.6)',
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 10,
  },
  cancelBtn: { padding: spacing.xs },
  headerTitle: { ...typography.h3, color: colors.white, flex: 1, textAlign: 'center' },
  headerSpacer: { width: 32 },
  camera: { flex: 1 },
  hintContainer: {
    position: 'absolute',
    bottom: spacing.xxl * 2,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  hintBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: 'rgba(0,0,0,0.65)',
    borderRadius: radius.lg,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
  },
  hintText: { ...typography.body, color: colors.white },
});
