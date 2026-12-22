import React, { useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { mobileApiClient } from '../api/renalApiClient';
import {
  Card,
  NoticeBanner,
  PrimaryButton,
  SecondaryButton,
} from '../components/UiPrimitives';
import { useMobileAuth } from '../state/MobileAuthContext';
import { RC_COLORS, RC_RADII } from '../theme/tokens';
import { ScannedNutritionLabelResult } from '../types/renal';

export const MealScanScreen: React.FC = () => {
  const {
    activeProfile,
    activeCadence,
    sessionToken,
    workspaceBusy,
    addLogEntry,
  } = useMobileAuth();
  const [scanning, setScanning] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [logSavedMsg, setLogSavedMsg] = useState<string | null>(null);
  const [result, setResult] = useState<ScannedNutritionLabelResult | null>(
    null,
  );

  const analyzeImageAsset = async (
    base64: string,
    mimeType: string,
  ): Promise<void> => {
    if (!sessionToken) {
      setErrorMsg('Please sign in first to scan nutrition labels.');
      return;
    }
    setScanning(true);
    setErrorMsg(null);
    setLogSavedMsg(null);
    try {
      const scanResult = await mobileApiClient.scanNutritionLabel(sessionToken, {
        imageBase64: base64,
        mimeType,
        modality: activeProfile?.modality ?? 'HD',
        cadenceLabel: activeCadence,
      });
      setResult(scanResult);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Unable to analyze nutrition label.',
      );
    } finally {
      setScanning(false);
    }
  };

  const handleCaptureCamera = async () => {
    setErrorMsg(null);
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      setErrorMsg(
        'Camera permission is required to scan Nutrition Facts labels.',
      );
      return;
    }

    const photo = await ImagePicker.launchCameraAsync({
      base64: true,
      quality: 0.75,
    });
    if (photo.canceled || !photo.assets[0]?.base64) return;
    await analyzeImageAsset(
      photo.assets[0].base64,
      photo.assets[0].mimeType ?? 'image/jpeg',
    );
  };

  const handlePickLibrary = async () => {
    setErrorMsg(null);
    const photo = await ImagePicker.launchImageLibraryAsync({
      base64: true,
      quality: 0.75,
    });
    if (photo.canceled || !photo.assets[0]?.base64) return;
    await analyzeImageAsset(
      photo.assets[0].base64,
      photo.assets[0].mimeType ?? 'image/jpeg',
    );
  };

  const handleLogScannedFood = async () => {
    if (!result || !activeProfile) return;
    setErrorMsg(null);
    try {
      await addLogEntry({
        type: 'meal',
        title: result.productName || 'Scanned Packaged Food',
        portionOrAmount: result.servingSize || '1 serving',
        timestampLabel: new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        }),
        potassiumMg: Math.round(result.potassiumMg || 0),
        phosphorusMg: Math.round(result.phosphorusMg || 0),
        sodiumMg: Math.round(result.sodiumMg || 0),
        proteinG: Math.round(result.proteinG || 0),
        fluidMl: Math.round(result.fluidMl || 0),
        note: result.hasPhosphateAdditives
          ? `Additives: ${result.detectedAdditives.join(', ')}`
          : undefined,
      });
      setLogSavedMsg(
        `Added "${result.productName}" to ${activeProfile.displayName}'s daily log.`,
      );
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to save scanned meal.',
      );
    }
  };

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.container}>
      <Card>
        <Text style={styles.kicker}>AI LABEL SCANNER</Text>
        <Text style={styles.title}>Check a Nutrition Facts Label</Text>
        <Text style={styles.subtitle}>
          Scan packaged foods to extract per-serving potassium, phosphorus, sodium, protein, fluid, and hidden phosphate additives.
        </Text>

        <View style={styles.buttonGroup}>
          {Platform.OS !== 'web' && (
            <PrimaryButton
              label="Take Label Photo"
              disabled={scanning}
              onPress={() => {
                void handleCaptureCamera();
              }}
            />
          )}

          <SecondaryButton
            label={
              Platform.OS === 'web'
                ? 'Upload Nutrition Label Image'
                : 'Choose From Photos'
            }
            disabled={scanning}
            onPress={() => {
              void handlePickLibrary();
            }}
          />
        </View>

        {scanning && (
          <View style={styles.loadingRow}>
            <ActivityIndicator color={RC_COLORS.primary} />
            <Text style={styles.loadingText}>
              Analyzing Nutrition Facts panel...
            </Text>
          </View>
        )}

        {errorMsg && <NoticeBanner tone="alert" message={errorMsg} />}
        {logSavedMsg && <NoticeBanner tone="safe" message={logSavedMsg} />}
      </Card>

      {result && (
        <Card>
          <Text style={styles.resultTitle}>{result.productName}</Text>
          <Text style={styles.resultServing}>Serving: {result.servingSize}</Text>

          {result.hasPhosphateAdditives && (
            <View style={styles.alertBox}>
              <Text style={styles.alertTitle}>Phosphate Additives Detected</Text>
              <Text style={styles.alertBody}>
                {result.detectedAdditives.join(', ') || 'Contains PHOS ingredient'}
              </Text>
            </View>
          )}

          <View style={styles.grid}>
            <View style={styles.metricCell}>
              <Text style={styles.metricLabel}>Potassium</Text>
              <Text style={styles.metricValue}>{result.potassiumMg} mg</Text>
            </View>
            <View style={styles.metricCell}>
              <Text style={styles.metricLabel}>Phosphorus</Text>
              <Text style={styles.metricValue}>{result.phosphorusMg} mg</Text>
            </View>
            <View style={styles.metricCell}>
              <Text style={styles.metricLabel}>Sodium</Text>
              <Text style={styles.metricValue}>{result.sodiumMg} mg</Text>
            </View>
            <View style={styles.metricCell}>
              <Text style={styles.metricLabel}>Protein / Fluid</Text>
              <Text style={styles.metricValue}>
                {result.proteinG}g · {result.fluidMl} mL
              </Text>
            </View>
          </View>

          <Text style={styles.noteText}>{result.confidenceNote}</Text>

          {activeProfile && result.isValidNutritionLabel && (
            <PrimaryButton
              label="Log Serving to Today's Plan"
              loading={workspaceBusy}
              onPress={() => {
                void handleLogScannedFood();
              }}
            />
          )}
        </Card>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
    backgroundColor: RC_COLORS.canvasWarm,
  },
  container: {
    padding: 16,
    gap: 14,
  },
  kicker: {
    fontSize: 12,
    fontWeight: '700',
    color: RC_COLORS.primary,
    marginBottom: 4,
  },
  title: {
    fontSize: 21,
    fontWeight: '700',
    color: RC_COLORS.ink,
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 14,
    color: RC_COLORS.bodyMuted,
    lineHeight: 20,
  },
  buttonGroup: {
    marginTop: 6,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 14,
  },
  loadingText: {
    fontSize: 14,
    color: RC_COLORS.bodyMuted,
  },
  resultTitle: {
    fontSize: 19,
    fontWeight: '700',
    color: RC_COLORS.ink,
  },
  resultServing: {
    fontSize: 14,
    color: RC_COLORS.bodyMuted,
    marginTop: 2,
    marginBottom: 12,
  },
  alertBox: {
    padding: 12,
    borderRadius: RC_RADII.md,
    backgroundColor: RC_COLORS.alertBg,
    borderWidth: 1,
    borderColor: RC_COLORS.alert,
    marginBottom: 12,
  },
  alertTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: RC_COLORS.alert,
  },
  alertBody: {
    fontSize: 13,
    color: RC_COLORS.alert,
    marginTop: 2,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  metricCell: {
    width: '48%',
    padding: 12,
    borderRadius: RC_RADII.md,
    backgroundColor: RC_COLORS.surfaceSubtle,
  },
  metricLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: RC_COLORS.textSubtle,
  },
  metricValue: {
    fontSize: 17,
    fontWeight: '700',
    color: RC_COLORS.ink,
    marginTop: 3,
  },
  noteText: {
    marginTop: 12,
    fontSize: 13,
    color: RC_COLORS.bodyMuted,
    lineHeight: 19,
  },
});
