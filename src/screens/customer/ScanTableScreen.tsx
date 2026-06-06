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
import { Camera, CameraType } from 'react-native-camera-kit';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { CustomerStackParamList } from '../../navigation/types';
import { colors, spacing, typography, radius } from '../../theme';
import { tableApi } from '../../api';
import { apiError } from '../../api/client';
import { useAppDispatch } from '../../store';
import { setTable } from '../../store/cartSlice';

type Nav = NativeStackNavigationProp<CustomerStackParamList>;

export const ScanTableScreen: React.FC = () => {
  const navigation = useNavigation<Nav>();
  const dispatch = useAppDispatch();
  const [scanned, setScanned] = useState(false);

  const handleCode = async (event: any) => {
    if (scanned) return;
    const value: string = event?.nativeEvent?.codeStringValue ?? '';
    if (!value) return;

    setScanned(true);

    let code = value;
    try {
      const parsed = JSON.parse(value);
      code = parsed.code ?? value;
    } catch {
      // raw string code
    }

    try {
      const res = await tableApi.scan(code);
      dispatch(setTable(res.table.id));
      Alert.alert('Table Scanned', `Table: ${res.table.label}`, [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
    } catch (e) {
      Alert.alert('Invalid QR', apiError(e), [
        { text: 'Try Again', onPress: () => setScanned(false) },
        { text: 'Cancel', onPress: () => navigation.goBack() },
      ]);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.cancelBtn}>
          <Icon name="close" size={24} color={colors.white} />
          <Text style={styles.cancelText}>Cancel</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.cameraWrap}>
        <Camera
          scanBarcode
          onReadCode={handleCode}
          style={styles.camera}
          cameraType={CameraType.Back}
        />
        <View style={styles.overlay}>
          <View style={styles.frame} />
          <Text style={styles.hint}>Point at the table QR code</Text>
        </View>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.black },
  header: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    zIndex: 10,
  },
  cancelBtn: { flexDirection: 'row', alignItems: 'center' },
  cancelText: { ...typography.body, color: colors.white, marginLeft: spacing.xs, fontWeight: '600' },
  cameraWrap: { flex: 1, position: 'relative' },
  camera: { flex: 1 },
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  frame: {
    width: 240,
    height: 240,
    borderWidth: 2,
    borderColor: colors.white,
    borderRadius: radius.lg,
    backgroundColor: 'transparent',
  },
  hint: {
    ...typography.body,
    color: colors.white,
    marginTop: spacing.xl,
    textAlign: 'center',
  },
});
