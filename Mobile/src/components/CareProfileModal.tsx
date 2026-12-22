import React, { useEffect, useState } from 'react';
import {
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { mobileApiClient } from '../api/renalApiClient';
import { useMobileAuth } from '../state/MobileAuthContext';
import { RC_COLORS, RC_RADII } from '../theme/tokens';
import {
  BilanExtractionResult,
  CareModality,
  HdCareProfileInput,
  PatientProfile,
  PatientQuickContacts,
} from '../types/renal';
import { LabeledField, NoticeBanner, PrimaryButton, SecondaryButton } from './UiPrimitives';

interface Props {
  visible: boolean;
  mode: 'create' | 'edit';
  initialProfile?: PatientProfile | null;
  initialContacts?: PatientQuickContacts | null;
  onClose: () => void;
  onSaved?: (msg: string) => void;
}

const MODALITIES: Array<{ id: CareModality; label: string }> = [
  { id: 'HD', label: 'Hemodialysis (HD)' },
  { id: 'PD', label: 'Peritoneal (PD)' },
  { id: 'CKD', label: 'CKD Non-Dialysis' },
];

const SCHEDULES_BY_MODALITY: Record<CareModality, string[]> = {
  HD: [
    'Mon / Wed / Fri',
    'Tue / Thu / Sat',
    'Nocturnal HD · 3x/wk',
    'Home HD · 4-5x/wk',
  ],
  PD: ['Daily APD / CAPD'],
  CKD: ['Non-Dialysis CKD Follow-up'],
};

const ACCESS_BY_MODALITY: Record<CareModality, string[]> = {
  HD: ['AV Fistula', 'AV Graft', 'Tunneled Catheter'],
  PD: ['PD Peritoneal Catheter'],
  CKD: ['No Dialysis Access'],
};

async function readPickedUriAsBase64(uri: string): Promise<string> {
  const response = await fetch(uri);
  const blob = await response.blob();
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      resolve(base64);
    };
    reader.onerror = () => reject(new Error('Unable to read selected file.'));
    reader.readAsDataURL(blob);
  });
}

export const CareProfileModal: React.FC<Props> = ({
  visible,
  mode,
  initialProfile,
  initialContacts,
  onClose,
  onSaved,
}) => {
  const { sessionToken, authBusy, createProfile, updateProfile } = useMobileAuth();

  const [displayName, setDisplayName] = useState('');
  const [modality, setModality] = useState<CareModality>('HD');
  const [schedule, setSchedule] = useState('Mon / Wed / Fri');
  const [accessType, setAccessType] = useState('AV Fistula');
  const [dryWeightText, setDryWeightText] = useState('72.0');
  const [potassiumText, setPotassiumText] = useState('2200');
  const [phosphorusText, setPhosphorusText] = useState('900');
  const [sodiumText, setSodiumText] = useState('2000');
  const [proteinText, setProteinText] = useState('80');
  const [fluidText, setFluidText] = useState('1100');
  const [nephrologistName, setNephrologistName] = useState('');
  const [nephrologistPhone, setNephrologistPhone] = useState('');
  const [emergencyPhone, setEmergencyPhone] = useState('');

  const [bilanResult, setBilanResult] = useState<BilanExtractionResult | null>(null);
  const [bilanBusy, setBilanBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setErrorMsg(null);
    setBilanResult(null);

    if (mode === 'edit' && initialProfile) {
      const mod = initialProfile.modality;
      const targets =
        initialProfile.targetsByCadence[initialProfile.defaultCadence] ??
        Object.values(initialProfile.targetsByCadence)[0];

      setDisplayName(initialProfile.displayName);
      setModality(mod);
      setSchedule(
        SCHEDULES_BY_MODALITY[mod].find((s) =>
          initialProfile.modalityLabel.includes(s),
        ) ?? SCHEDULES_BY_MODALITY[mod][0],
      );
      setAccessType(
        ACCESS_BY_MODALITY[mod].find((a) =>
          initialProfile.regimenSummary.includes(a),
        ) ?? ACCESS_BY_MODALITY[mod][0],
      );
      setDryWeightText(
        initialProfile.dryWeightKg ? String(initialProfile.dryWeightKg) : '72.0',
      );
      setPotassiumText(String(targets?.potassium?.dailyLimit ?? 2200));
      setPhosphorusText(String(targets?.phosphorus?.dailyLimit ?? 900));
      setSodiumText(String(targets?.sodium?.dailyLimit ?? 2000));
      setProteinText(String(targets?.protein?.dailyLimit ?? 80));
      setFluidText(String(targets?.fluid?.dailyLimit ?? 1100));
      setNephrologistName(initialContacts?.nephrologistName ?? '');
      setNephrologistPhone(initialContacts?.nephrologistPhone ?? '');
      setEmergencyPhone(initialContacts?.emergencyPhone ?? '');
    } else {
      setDisplayName('');
      setModality('HD');
      setSchedule('Mon / Wed / Fri');
      setAccessType('AV Fistula');
      setDryWeightText('72.0');
      setPotassiumText('2200');
      setPhosphorusText('900');
      setSodiumText('2000');
      setProteinText('80');
      setFluidText('1100');
      setNephrologistName('');
      setNephrologistPhone('');
      setEmergencyPhone('');
    }
  }, [visible, mode, initialProfile, initialContacts]);

  const handleSelectModality = (nextMod: CareModality) => {
    setModality(nextMod);
    setSchedule(SCHEDULES_BY_MODALITY[nextMod][0]);
    setAccessType(ACCESS_BY_MODALITY[nextMod][0]);
    if (nextMod === 'CKD') {
      setProteinText('60');
      setFluidText('1800');
    } else if (nextMod === 'PD') {
      setProteinText('85');
      setFluidText('1400');
    } else {
      setProteinText('80');
      setFluidText('1100');
    }
  };

  const handleUploadBilan = async () => {
    if (!sessionToken) return;
    setErrorMsg(null);
    setBilanBusy(true);
    try {
      const picked = await DocumentPicker.getDocumentAsync({
        type: ['application/pdf', 'image/*'],
        copyToCacheDirectory: true,
      });
      if (picked.canceled || !picked.assets[0]) return;
      const asset = picked.assets[0];
      const base64 = await readPickedUriAsBase64(asset.uri);
      const mimeType = asset.mimeType || 'application/pdf';
      const extracted = await mobileApiClient.extractBilanDocument(sessionToken, {
        fileBase64: base64,
        mimeType,
      });
      setBilanResult(extracted);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Unable to read lab values from that bilan file.',
      );
    } finally {
      setBilanBusy(false);
    }
  };

  const handleSave = async () => {
    setErrorMsg(null);
    const payload: HdCareProfileInput = {
      displayName: displayName.trim() || undefined,
      modality,
      schedule,
      accessType,
      dryWeightKg: Number(dryWeightText) || 72,
      defaultCadence:
        modality === 'PD'
          ? 'daily_pd'
          : modality === 'CKD'
            ? 'standard_ckd'
            : 'dialysis_day',
      potassiumMg: Number(potassiumText) || 2200,
      phosphorusMg: Number(phosphorusText) || 900,
      sodiumMg: Number(sodiumText) || 2000,
      proteinG: Number(proteinText) || 80,
      fluidMl: Number(fluidText) || 1100,
      nephrologistName: nephrologistName.trim() || undefined,
      nephrologistPhone: nephrologistPhone.trim() || undefined,
      emergencyPhone: emergencyPhone.trim() || undefined,
      bilanLabs: bilanResult
        ? {
            recordedDate: bilanResult.recordedDate,
            creatinineMgDl: bilanResult.creatinineMgDl,
            bunMgDl: bilanResult.bunMgDl,
            potassiumMeqL: bilanResult.potassiumMeqL,
            phosphorusMgDl: bilanResult.phosphorusMgDl,
            calciumMgDl: bilanResult.calciumMgDl,
            sodiumMeqL: bilanResult.sodiumMeqL,
            hemoglobinGDl: bilanResult.hemoglobinGDl,
            albuminGDl: bilanResult.albuminGDl,
            egfr: bilanResult.egfr,
          }
        : undefined,
    };

    try {
      if (mode === 'edit' && initialProfile) {
        const updated = await updateProfile(initialProfile.id, payload);
        onSaved?.(`Updated care profile "${updated.displayName}".`);
      } else {
        const created = await createProfile(payload);
        onSaved?.(`Created care profile "${created.displayName}".`);
      }
      onClose();
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to save care profile.',
      );
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={styles.root}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>
            {mode === 'edit' ? 'Edit Care Profile' : 'New Care Profile'}
          </Text>
          <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
            <Text style={styles.closeBtnText}>Close</Text>
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.body}>
          {errorMsg && <NoticeBanner tone="alert" message={errorMsg} />}

          <LabeledField
            label="Profile Display Name"
            value={displayName}
            onChangeText={setDisplayName}
            placeholder="e.g. Morning HD Plan"
          />

          <Text style={styles.groupLabel}>Care Modality</Text>
          <View style={styles.chipWrap}>
            {MODALITIES.map((item) => {
              const active = modality === item.id;
              return (
                <TouchableOpacity
                  key={item.id}
                  style={[styles.chip, active && styles.chipActive]}
                  onPress={() => handleSelectModality(item.id)}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>
                    {item.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={styles.groupLabel}>Treatment Schedule</Text>
          <View style={styles.chipWrap}>
            {SCHEDULES_BY_MODALITY[modality].map((item) => {
              const active = schedule === item;
              return (
                <TouchableOpacity
                  key={item}
                  style={[styles.chip, active && styles.chipActive]}
                  onPress={() => setSchedule(item)}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>
                    {item}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {modality === 'HD' && (
            <>
              <Text style={styles.groupLabel}>Vascular Access</Text>
              <View style={styles.chipWrap}>
                {ACCESS_BY_MODALITY.HD.map((item) => {
                  const active = accessType === item;
                  return (
                    <TouchableOpacity
                      key={item}
                      style={[styles.chip, active && styles.chipActive]}
                      onPress={() => setAccessType(item)}
                    >
                      <Text
                        style={[styles.chipText, active && styles.chipTextActive]}
                      >
                        {item}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </>
          )}

          <View style={styles.gridRow}>
            <View style={styles.gridCol}>
              <LabeledField
                label="Dry Weight (kg)"
                value={dryWeightText}
                onChangeText={setDryWeightText}
                keyboardType="decimal-pad"
              />
            </View>
            <View style={styles.gridCol}>
              <LabeledField
                label="Fluid Limit (mL)"
                value={fluidText}
                onChangeText={setFluidText}
                keyboardType="numeric"
              />
            </View>
          </View>

          <View style={styles.gridRow}>
            <View style={styles.gridCol}>
              <LabeledField
                label="Potassium Max (mg)"
                value={potassiumText}
                onChangeText={setPotassiumText}
                keyboardType="numeric"
              />
            </View>
            <View style={styles.gridCol}>
              <LabeledField
                label="Phosphorus Max (mg)"
                value={phosphorusText}
                onChangeText={setPhosphorusText}
                keyboardType="numeric"
              />
            </View>
          </View>

          <View style={styles.gridRow}>
            <View style={styles.gridCol}>
              <LabeledField
                label="Sodium Max (mg)"
                value={sodiumText}
                onChangeText={setSodiumText}
                keyboardType="numeric"
              />
            </View>
            <View style={styles.gridCol}>
              <LabeledField
                label="Protein Goal (g)"
                value={proteinText}
                onChangeText={setProteinText}
                keyboardType="numeric"
              />
            </View>
          </View>

          <LabeledField
            label="Nephrologist Name"
            value={nephrologistName}
            onChangeText={setNephrologistName}
            placeholder="Dr. Rivera"
          />

          <View style={styles.gridRow}>
            <View style={styles.gridCol}>
              <LabeledField
                label="Clinic Phone"
                value={nephrologistPhone}
                onChangeText={setNephrologistPhone}
                keyboardType="phone-pad"
                placeholder="(555) 234-8910"
              />
            </View>
            <View style={styles.gridCol}>
              <LabeledField
                label="Emergency Phone"
                value={emergencyPhone}
                onChangeText={setEmergencyPhone}
                keyboardType="phone-pad"
                placeholder="(555) 987-6543"
              />
            </View>
          </View>

          <View style={styles.bilanBox}>
            <Text style={styles.bilanTitle}>Bilan Lab Report Import (PDF / Image)</Text>
            <Text style={styles.bilanSub}>
              Optional: Extract potassium, phosphorus, calcium, creatinine, and hemoglobin automatically via Gemini AI.
            </Text>
            <SecondaryButton
              label={
                bilanBusy
                  ? 'Extracting Lab Values...'
                  : 'Upload Bilan PDF or Photo'
              }
              disabled={bilanBusy}
              onPress={() => {
                void handleUploadBilan();
              }}
            />
            {bilanResult && (
              <NoticeBanner
                tone="safe"
                message={`Detected ${bilanResult.detectedMarkersCount} lab marker(s) (${bilanResult.recordedDate}): K+ ${
                  bilanResult.potassiumMeqL ?? '—'
                } mEq/L, Phos ${bilanResult.phosphorusMgDl ?? '—'} mg/dL, Ca ${
                  bilanResult.calciumMgDl ?? '—'
                } mg/dL.`}
              />
            )}
          </View>

          <PrimaryButton
            label={
              mode === 'edit' ? 'Save Profile Changes' : 'Create Care Profile'
            }
            loading={authBusy}
            onPress={() => {
              void handleSave();
            }}
          />
        </ScrollView>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: RC_COLORS.canvasWarm,
    paddingTop: Platform.OS === 'ios' ? 44 : 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: RC_COLORS.hairline,
    backgroundColor: RC_COLORS.canvas,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: RC_COLORS.ink,
  },
  closeBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RC_RADII.sm,
    backgroundColor: RC_COLORS.surfaceSubtle,
  },
  closeBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: RC_COLORS.ink,
  },
  body: {
    padding: 16,
    paddingBottom: 36,
    maxWidth: 560,
    width: '100%',
    alignSelf: 'center',
  },
  groupLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: RC_COLORS.ink,
    marginTop: 14,
    marginBottom: 6,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    minHeight: 38,
    paddingHorizontal: 12,
    justifyContent: 'center',
    borderRadius: RC_RADII.sm,
    borderWidth: 1,
    borderColor: RC_COLORS.borderStrong,
    backgroundColor: RC_COLORS.canvas,
  },
  chipActive: {
    borderColor: RC_COLORS.primary,
    backgroundColor: RC_COLORS.primaryTint,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '600',
    color: RC_COLORS.bodyMuted,
  },
  chipTextActive: {
    color: RC_COLORS.primary,
  },
  gridRow: {
    flexDirection: 'row',
    gap: 10,
  },
  gridCol: {
    flex: 1,
  },
  bilanBox: {
    marginTop: 16,
    padding: 14,
    borderRadius: RC_RADII.md,
    borderWidth: 1,
    borderColor: RC_COLORS.hairline,
    backgroundColor: RC_COLORS.canvas,
  },
  bilanTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: RC_COLORS.ink,
  },
  bilanSub: {
    fontSize: 12,
    color: RC_COLORS.bodyMuted,
    marginTop: 3,
  },
});
