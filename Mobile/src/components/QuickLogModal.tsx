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
import { useMobileAuth } from '../state/MobileAuthContext';
import { RC_COLORS, RC_RADII } from '../theme/tokens';
import { LogEntryType } from '../types/renal';
import { LabeledField, NoticeBanner, PrimaryButton } from './UiPrimitives';

interface Props {
  visible: boolean;
  initialType: LogEntryType;
  onClose: () => void;
  onLogged?: (summary: string) => void;
}

export const QuickLogModal: React.FC<Props> = ({
  visible,
  initialType,
  onClose,
  onLogged,
}) => {
  const { workspaceBusy, addLogEntry } = useMobileAuth();

  const [entryType, setEntryType] = useState<LogEntryType>(initialType);
  const [title, setTitle] = useState('');
  const [portion, setPortion] = useState('1 serving');
  const [potassiumText, setPotassiumText] = useState('180');
  const [phosphorusText, setPhosphorusText] = useState('90');
  const [sodiumText, setSodiumText] = useState('150');
  const [proteinText, setProteinText] = useState('12');
  const [fluidText, setFluidText] = useState('240');
  const [weightText, setWeightText] = useState('72.2');
  const [note, setNote] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setEntryType(initialType);
    setErrorMsg(null);
    setNote('');
    if (initialType === 'fluid') {
      setTitle('Water / Beverage');
      setPortion('240 mL (1 cup)');
      setFluidText('240');
      setPotassiumText('0');
      setPhosphorusText('0');
      setSodiumText('10');
      setProteinText('0');
    } else if (initialType === 'weight') {
      setTitle('Morning Pre-Dialysis Weight');
      setPortion('72.2 kg');
      setWeightText('72.2');
    } else {
      setTitle('');
      setPortion('1 serving');
      setPotassiumText('180');
      setPhosphorusText('90');
      setSodiumText('150');
      setProteinText('14');
      setFluidText('0');
    }
  }, [visible, initialType]);

  const handleSubmit = async () => {
    setErrorMsg(null);
    const nowLabel = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });

    if (entryType === 'weight') {
      const weightKg = Number(weightText);
      if (!Number.isFinite(weightKg) || weightKg < 20 || weightKg > 300) {
        setErrorMsg('Enter a valid weight in kg (20 - 300).');
        return;
      }
      try {
        await addLogEntry({
          type: 'weight',
          title: title.trim() || 'Weight Check',
          portionOrAmount: `${weightKg.toFixed(1)} kg`,
          timestampLabel: nowLabel,
          potassiumMg: 0,
          phosphorusMg: 0,
          sodiumMg: 0,
          proteinG: 0,
          fluidMl: 0,
          weightKg,
          note: note.trim() || undefined,
        });
        onLogged?.(`Logged weight ${weightKg.toFixed(1)} kg.`);
        onClose();
      } catch (err: unknown) {
        setErrorMsg(
          err instanceof Error ? err.message : 'Unable to save weight log.',
        );
      }
      return;
    }

    if (entryType === 'fluid') {
      const fluidMl = Number(fluidText);
      if (!Number.isFinite(fluidMl) || fluidMl <= 0 || fluidMl > 3000) {
        setErrorMsg('Enter fluid volume in mL (1 - 3000).');
        return;
      }
      try {
        await addLogEntry({
          type: 'fluid',
          title: title.trim() || 'Fluid Intake',
          portionOrAmount: `${Math.round(fluidMl)} mL`,
          timestampLabel: nowLabel,
          potassiumMg: Number(potassiumText) || 0,
          phosphorusMg: Number(phosphorusText) || 0,
          sodiumMg: Number(sodiumText) || 0,
          proteinG: 0,
          fluidMl: Math.round(fluidMl),
          note: note.trim() || undefined,
        });
        onLogged?.(`Logged ${Math.round(fluidMl)} mL fluid intake.`);
        onClose();
      } catch (err: unknown) {
        setErrorMsg(
          err instanceof Error ? err.message : 'Unable to save fluid log.',
        );
      }
      return;
    }

    if (!title.trim()) {
      setErrorMsg('Enter a meal or food name.');
      return;
    }
    try {
      await addLogEntry({
        type: 'meal',
        title: title.trim(),
        portionOrAmount: portion.trim() || '1 serving',
        timestampLabel: nowLabel,
        potassiumMg: Number(potassiumText) || 0,
        phosphorusMg: Number(phosphorusText) || 0,
        sodiumMg: Number(sodiumText) || 0,
        proteinG: Number(proteinText) || 0,
        fluidMl: Number(fluidText) || 0,
        note: note.trim() || undefined,
      });
      onLogged?.(`Logged meal "${title.trim()}".`);
      onClose();
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to save meal log.',
      );
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={styles.root}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Log Daily Record</Text>
          <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
            <Text style={styles.closeBtnText}>Close</Text>
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.body}>
          <View style={styles.typeRow}>
            {(
              [
                { id: 'meal', label: 'Meal' },
                { id: 'fluid', label: 'Fluid (mL)' },
                { id: 'weight', label: 'Weight (kg)' },
              ] as const
            ).map((tab) => {
              const active = entryType === tab.id;
              return (
                <TouchableOpacity
                  key={tab.id}
                  style={[styles.typeChip, active && styles.typeChipActive]}
                  onPress={() => setEntryType(tab.id)}
                >
                  <Text
                    style={[
                      styles.typeChipText,
                      active && styles.typeChipTextActive,
                    ]}
                  >
                    {tab.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {errorMsg && <NoticeBanner tone="alert" message={errorMsg} />}

          <LabeledField
            label={
              entryType === 'meal'
                ? 'Meal / Food Item'
                : entryType === 'fluid'
                  ? 'Beverage'
                  : 'Check Label'
            }
            value={title}
            onChangeText={setTitle}
            placeholder={
              entryType === 'meal'
                ? 'e.g. Grilled salmon & white rice'
                : entryType === 'fluid'
                  ? 'e.g. Water, Tea'
                  : 'Morning Weight'
            }
          />

          {entryType === 'weight' ? (
            <LabeledField
              label="Measured Weight (kg)"
              value={weightText}
              onChangeText={setWeightText}
              keyboardType="decimal-pad"
            />
          ) : entryType === 'fluid' ? (
            <>
              <LabeledField
                label="Fluid Volume (mL)"
                value={fluidText}
                onChangeText={setFluidText}
                keyboardType="numeric"
              />
              <View style={styles.presetRow}>
                {[120, 200, 250, 350].map((ml) => (
                  <TouchableOpacity
                    key={ml}
                    style={styles.presetBtn}
                    onPress={() => {
                      setFluidText(String(ml));
                      setPortion(`${ml} mL`);
                    }}
                  >
                    <Text style={styles.presetText}>+{ml} mL</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </>
          ) : (
            <>
              <LabeledField
                label="Portion Size"
                value={portion}
                onChangeText={setPortion}
                placeholder="e.g. 1 bowl (200g)"
              />
              <View style={styles.gridRow}>
                <View style={styles.gridCol}>
                  <LabeledField
                    label="Potassium (mg)"
                    value={potassiumText}
                    onChangeText={setPotassiumText}
                    keyboardType="numeric"
                  />
                </View>
                <View style={styles.gridCol}>
                  <LabeledField
                    label="Phosphorus (mg)"
                    value={phosphorusText}
                    onChangeText={setPhosphorusText}
                    keyboardType="numeric"
                  />
                </View>
              </View>
              <View style={styles.gridRow}>
                <View style={styles.gridCol}>
                  <LabeledField
                    label="Sodium (mg)"
                    value={sodiumText}
                    onChangeText={setSodiumText}
                    keyboardType="numeric"
                  />
                </View>
                <View style={styles.gridCol}>
                  <LabeledField
                    label="Protein (g)"
                    value={proteinText}
                    onChangeText={setProteinText}
                    keyboardType="numeric"
                  />
                </View>
              </View>
              <LabeledField
                label="Hidden Fluid Volume (mL)"
                value={fluidText}
                onChangeText={setFluidText}
                keyboardType="numeric"
              />
            </>
          )}

          <LabeledField
            label="Note (optional)"
            value={note}
            onChangeText={setNote}
            placeholder="e.g. Took phosphate binder with first bite"
          />

          <PrimaryButton
            label="Save to Care Workspace"
            loading={workspaceBusy}
            onPress={() => {
              void handleSubmit();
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
  typeRow: {
    flexDirection: 'row',
    backgroundColor: RC_COLORS.surfaceSubtle,
    borderRadius: RC_RADII.md,
    padding: 4,
    gap: 6,
  },
  typeChip: {
    flex: 1,
    minHeight: 40,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: RC_RADII.sm,
  },
  typeChipActive: {
    backgroundColor: RC_COLORS.canvas,
  },
  typeChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: RC_COLORS.bodyMuted,
  },
  typeChipTextActive: {
    color: RC_COLORS.primary,
    fontWeight: '700',
  },
  presetRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 10,
  },
  presetBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RC_RADII.sm,
    borderWidth: 1,
    borderColor: RC_COLORS.primary,
    backgroundColor: RC_COLORS.primaryTint,
  },
  presetText: {
    fontSize: 12,
    fontWeight: '700',
    color: RC_COLORS.primary,
  },
  gridRow: {
    flexDirection: 'row',
    gap: 10,
  },
  gridCol: {
    flex: 1,
  },
});
