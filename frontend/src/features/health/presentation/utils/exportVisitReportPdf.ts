import { jsPDF } from 'jspdf';
import { RENAL_COPY } from '../../../../data/renalCopy';
import {
  ClinicalNoteItem,
  DailyLogEntry,
  MedicationAdherenceDayPoint,
  MedicationItem,
  MonthlyLabPanelEntry,
  PatientProfile,
  PatientQuickContacts,
} from '../../../auth/domain/types';
import { buildSixMonthClinicalSummary } from '../../domain/clinicalSummary6M';
import { evaluateSingleLabValue } from '../../domain/labThresholds';
import { NutrientBudgetStatus } from '../hooks/useRenalBudget';

export interface VisitReportPdfPayload {
  profile: PatientProfile;
  cadenceLabel: string;
  nutrientStatuses: NutrientBudgetStatus[];
  logs: DailyLogEntry[];
  medications: MedicationItem[];
  clinicalNotes?: ClinicalNoteItem[];
  latestWeightEntry?: DailyLogEntry;
}

export interface SixMonthClinicalSummaryPdfPayload {
  profile: PatientProfile;
  cadenceLabel: string;
  nutrientStatuses: NutrientBudgetStatus[];
  monthlyLabs: MonthlyLabPanelEntry[];
  medications: MedicationItem[];
  adherenceHistory: MedicationAdherenceDayPoint[];
  clinicalNotes?: ClinicalNoteItem[];
  latestWeightEntry?: DailyLogEntry;
  quickContacts?: PatientQuickContacts;
}

const COLORS = {
  primary: [0, 94, 184] as [number, number, number],
  teal: [15, 110, 110] as [number, number, number],
  ink: [22, 25, 29] as [number, number, number],
  muted: [79, 88, 102] as [number, number, number],
  subtle: [104, 115, 133] as [number, number, number],
  hairline: [216, 222, 230] as [number, number, number],
  surfaceSubtle: [240, 243, 247] as [number, number, number],
  alertBg: [253, 240, 240] as [number, number, number],
  safe: [27, 107, 67] as [number, number, number],
  caution: [138, 83, 0] as [number, number, number],
  alert: [166, 38, 38] as [number, number, number],
};

function sanitizeFilename(input: string): string {
  return input
    .replace(/\(Sample\)/gi, '')
    .trim()
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

function addPageFooters(doc: jsPDF, reportTitle: string) {
  const totalPages = doc.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  for (let i = 1; i <= totalPages; i += 1) {
    doc.setPage(i);
    doc.setDrawColor(...COLORS.hairline);
    doc.setLineWidth(0.5);
    doc.line(44, pageHeight - 36, pageWidth - 44, pageHeight - 36);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...COLORS.subtle);
    doc.text(reportTitle, 44, pageHeight - 23);
    doc.text(`Page ${i} of ${totalPages}`, pageWidth - 44, pageHeight - 23, {
      align: 'right',
    });
  }
}

export function exportVisitReportPdf({
  profile,
  cadenceLabel,
  nutrientStatuses,
  logs,
  medications,
  clinicalNotes = [],
  latestWeightEntry,
}: VisitReportPdfPayload): string {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'pt',
    format: 'letter',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 44;
  const contentWidth = pageWidth - marginX * 2;
  let y = 46;

  const ensureSpace = (neededHeight: number) => {
    if (y + neededHeight > pageHeight - 54) {
      doc.addPage();
      y = 46;
    }
  };

  const drawSectionHeading = (title: string) => {
    ensureSpace(34);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(...COLORS.ink);
    doc.text(title, marginX, y);
    y += 6;
    doc.setDrawColor(...COLORS.hairline);
    doc.setLineWidth(0.75);
    doc.line(marginX, y, pageWidth - marginX, y);
    y += 14;
  };

  // Document Header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(...COLORS.primary);
  doc.text('RenalCare — Nephrologist Visit Report', marginX, y);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(...COLORS.muted);
  const generatedLabel = `Generated ${new Date().toLocaleDateString()} at ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
  doc.text(generatedLabel, pageWidth - marginX, y, { align: 'right' });

  y += 16;
  doc.setDrawColor(...COLORS.primary);
  doc.setLineWidth(1.5);
  doc.line(marginX, y, pageWidth - marginX, y);
  y += 18;

  // Patient Context Strip
  doc.setFillColor(...COLORS.surfaceSubtle);
  doc.roundedRect(marginX, y, contentWidth, 64, 6, 6, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(...COLORS.ink);
  doc.text(profile.displayName, marginX + 12, y + 19);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(...COLORS.teal);
  doc.text(`${profile.modalityLabel} · ${cadenceLabel}`, pageWidth - marginX - 12, y + 19, {
    align: 'right',
  });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(...COLORS.muted);
  doc.text(`Regimen: ${profile.regimenSummary}`, marginX + 12, y + 36);
  doc.text(`Care Team: ${profile.careTeamContact}`, marginX + 12, y + 51);
  y += 82;

  // 1. Renal Function & Dialysis Status
  drawSectionHeading('1. Renal Function, Dialysis Status & Weight');

  const weightValue =
    latestWeightEntry?.weightKg != null
      ? `${latestWeightEntry.weightKg.toFixed(1)} kg`
      : profile.dryWeightKg != null
        ? `${profile.dryWeightKg.toFixed(1)} kg`
        : 'N/A';

  const weightSub =
    profile.dryWeightKg != null && latestWeightEntry?.weightKg != null
      ? `Target ${profile.dryWeightKg.toFixed(1)} kg (${latestWeightEntry.weightKg - profile.dryWeightKg >= 0 ? '+' : ''}${(latestWeightEntry.weightKg - profile.dryWeightKg).toFixed(1)} kg)`
      : profile.dryWeightKg != null
        ? `Target ${profile.dryWeightKg.toFixed(1)} kg`
        : 'No dry weight set';

  const metricCells = [
    {
      label: 'Renal Function (eGFR)',
      value: `${profile.renalFunction.eGFR} ${profile.renalFunction.eGFRUnit}`,
      sub: profile.renalFunction.stageOrStatus,
    },
    {
      label: profile.renalFunction.adequacyLabel,
      value: profile.renalFunction.adequacyValue,
      sub: profile.renalFunction.dialysisStatusLabel,
    },
    {
      label: 'Residual Urine & BP',
      value: profile.renalFunction.residualUrineOutput,
      sub: `BP: ${profile.renalFunction.bloodPressure}`,
    },
    {
      label: 'Latest Weight',
      value: weightValue,
      sub: weightSub,
    },
  ];

  const colWidth = contentWidth / 2;
  metricCells.forEach((cell, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const cellX = marginX + col * colWidth;
    const cellY = y + row * 44;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(...COLORS.subtle);
    doc.text(cell.label, cellX, cellY);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(...COLORS.ink);
    doc.text(cell.value, cellX, cellY + 14);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(...COLORS.muted);
    doc.text(cell.sub, cellX, cellY + 27);
  });

  y += 96;

  // 2. Daily Nutrition & Fluid Intake vs. Targets
  drawSectionHeading('2. Daily Nutrition & Fluid Intake vs. Targets');

  const nutriCols = {
    factor: marginX,
    logged: marginX + 165,
    target: marginX + 265,
    remaining: marginX + 365,
    status: pageWidth - marginX,
  };

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(...COLORS.subtle);
  doc.text('Tracked Factor', nutriCols.factor, y);
  doc.text('Logged', nutriCols.logged, y, { align: 'right' });
  doc.text('Target / Limit', nutriCols.target, y, { align: 'right' });
  doc.text('Remaining / Delta', nutriCols.remaining, y, { align: 'right' });
  doc.text('Status', nutriCols.status, y, { align: 'right' });
  y += 8;
  doc.setDrawColor(...COLORS.hairline);
  doc.line(marginX, y, pageWidth - marginX, y);
  y += 14;

  nutrientStatuses.forEach((item) => {
    ensureSpace(22);
    const over = item.consumed - item.target.dailyLimit;
    const deltaLabel =
      over > 0
        ? `+${over.toLocaleString()} ${item.target.unit} over`
        : `${item.remaining.toLocaleString()} ${item.target.unit} left`;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(...COLORS.ink);
    doc.text(item.target.label, nutriCols.factor, y);

    doc.setFont('helvetica', 'normal');
    doc.text(`${item.consumed.toLocaleString()} ${item.target.unit}`, nutriCols.logged, y, {
      align: 'right',
    });
    doc.text(
      `${item.target.dailyLimit.toLocaleString()} ${item.target.unit}`,
      nutriCols.target,
      y,
      { align: 'right' },
    );
    doc.setTextColor(...COLORS.muted);
    doc.text(deltaLabel, nutriCols.remaining, y, { align: 'right' });

    const statusColor =
      item.status === 'alert'
        ? COLORS.alert
        : item.status === 'caution'
          ? COLORS.caution
          : item.status === 'safe'
            ? COLORS.safe
            : COLORS.primary;
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...statusColor);
    doc.text(item.statusText, nutriCols.status, y, { align: 'right' });

    y += 18;
  });

  y += 8;

  // 3. Recent Lab Markers
  drawSectionHeading('3. Recent Renal Lab Markers (Sample)');

  profile.labSnapshots.forEach((lab) => {
    ensureSpace(22);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(...COLORS.ink);
    doc.text(lab.label, marginX, y);

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...COLORS.muted);
    doc.text(`Ref: ${lab.referenceRange} · ${lab.recordedDate}`, marginX + 140, y);

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...COLORS.ink);
    doc.text(`${lab.value} ${lab.unit}`, pageWidth - marginX - 95, y, {
      align: 'right',
    });

    const labStatusText = RENAL_COPY.statusLabels[lab.status];
    doc.setTextColor(
      ...(lab.status === 'alert'
        ? COLORS.alert
        : lab.status === 'caution'
          ? COLORS.caution
          : lab.status === 'safe'
            ? COLORS.safe
            : COLORS.primary),
    );
    doc.text(labStatusText, pageWidth - marginX, y, { align: 'right' });
    y += 18;
  });

  y += 8;

  // 4. Weekly Weight & Blood Pressure Trends
  if (profile.weeklyTrends.length > 0) {
    drawSectionHeading('4. 7-Day Weight & Blood Pressure Fluctuations');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(...COLORS.subtle);
    doc.text('Day', marginX, y);
    doc.text('Context', marginX + 65, y);
    doc.text('Weight (kg)', marginX + 230, y, { align: 'right' });
    doc.text('Dry Target (kg)', marginX + 340, y, { align: 'right' });
    doc.text('Blood Pressure', pageWidth - marginX, y, { align: 'right' });
    y += 8;
    doc.line(marginX, y, pageWidth - marginX, y);
    y += 14;

    profile.weeklyTrends.forEach((pt, idx) => {
      ensureSpace(20);
      const effectiveWeight =
        idx === profile.weeklyTrends.length - 1 && latestWeightEntry?.weightKg != null
          ? latestWeightEntry.weightKg
          : pt.weightKg;

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(...COLORS.ink);
      doc.text(`${pt.dayLabel} (${pt.dateLabel})`, marginX, y);

      doc.setFont('helvetica', 'normal');
      doc.setTextColor(...COLORS.muted);
      doc.text(pt.sessionNote, marginX + 65, y);

      doc.setTextColor(...COLORS.ink);
      doc.text(`${effectiveWeight.toFixed(1)} kg`, marginX + 230, y, { align: 'right' });
      doc.setTextColor(...COLORS.muted);
      doc.text(`${pt.dryWeightKg.toFixed(1)} kg`, marginX + 340, y, { align: 'right' });
      doc.setTextColor(...COLORS.ink);
      doc.text(`${pt.systolicBp}/${pt.diastolicBp} mmHg`, pageWidth - marginX, y, {
        align: 'right',
      });
      y += 17;
    });

    y += 8;
  }

  // 5. Daily Medications & Adherence
  drawSectionHeading('5. Daily Medications & Adherence');

  if (medications.length === 0) {
    ensureSpace(20);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(...COLORS.muted);
    doc.text('No medications logged for this profile.', marginX, y);
    y += 18;
  } else {
    medications.forEach((med) => {
      ensureSpace(30);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(...COLORS.ink);
      doc.text(`${med.name} (${med.dose})`, marginX, y);

      doc.setFont('helvetica', 'normal');
      doc.setTextColor(...COLORS.muted);
      doc.text(
        `${med.frequency} · ${med.takenTimesToday.length}/${med.scheduledTimes.length} taken today`,
        pageWidth - marginX,
        y,
        { align: 'right' },
      );

      y += 13;
      const noteLines = doc.splitTextToSize(`Note: ${med.clinicalNote}`, contentWidth);
      doc.setFontSize(8.5);
      doc.setTextColor(...COLORS.subtle);
      doc.text(noteLines, marginX, y);
      y += noteLines.length * 11 + 6;
    });
  }

  y += 6;

  // 6. Recent Logged Meals, Fluids & Weight
  drawSectionHeading('6. Today’s Logged Meals, Fluids & Weight');

  if (logs.length === 0) {
    ensureSpace(20);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(...COLORS.muted);
    doc.text('No daily entries recorded.', marginX, y);
    y += 18;
  } else {
    logs.slice(0, 10).forEach((entry) => {
      ensureSpace(20);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(...COLORS.ink);
      doc.text(`${entry.timestampLabel} · ${entry.title}`, marginX, y);

      doc.setFont('helvetica', 'normal');
      doc.setTextColor(...COLORS.muted);
      const metricSummary =
        entry.type === 'weight'
          ? `${entry.weightKg?.toFixed(1) ?? ''} kg`
          : `${entry.proteinG}g Prot · ${entry.potassiumMg}mg K · ${entry.phosphorusMg}mg Phos · ${entry.fluidMl}mL`;
      doc.text(metricSummary, pageWidth - marginX, y, { align: 'right' });
      y += 17;
    });
  }

  y += 8;

  // 7. Appointment Questions & Observations
  const openNotes = clinicalNotes.filter((n) => !n.addressed);
  if (openNotes.length > 0) {
    drawSectionHeading('7. Patient Appointment Questions & Observations');
    openNotes.forEach((note) => {
      ensureSpace(30);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(...COLORS.teal);
      doc.text(`${note.category} (${note.createdAtLabel})`, marginX, y);
      y += 12;

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      doc.setTextColor(...COLORS.ink);
      const lines = doc.splitTextToSize(note.content, contentWidth);
      doc.text(lines, marginX, y);
      y += lines.length * 12 + 8;
    });
    y += 4;
  }

  // Clinician Note & Disclaimer Footer
  ensureSpace(78);
  drawSectionHeading(
    openNotes.length > 0
      ? '8. Care-Team Note & Demonstration Notice'
      : '7. Care-Team Note & Demonstration Notice',
  );

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(...COLORS.ink);
  const noteText = doc.splitTextToSize(profile.clinicianNote, contentWidth);
  doc.text(noteText, marginX, y);
  y += noteText.length * 13 + 8;

  doc.setFontSize(8.5);
  doc.setTextColor(...COLORS.subtle);
  const disclaimerText = doc.splitTextToSize(
    `${RENAL_COPY.disclaimer.title}: ${RENAL_COPY.disclaimer.body}`,
    contentWidth,
  );
  doc.text(disclaimerText, marginX, y);

  addPageFooters(doc, `RenalCare Visit Snapshot · ${profile.displayName}`);

  const safePatient = sanitizeFilename(profile.displayName) || 'Patient';
  const filename = `RenalCare_Visit_Report_${safePatient}_${profile.modality}.pdf`;
  doc.save(filename);
  return filename;
}

export function exportSixMonthClinicalSummaryPdf({
  profile,
  cadenceLabel,
  nutrientStatuses,
  monthlyLabs,
  medications,
  adherenceHistory,
  clinicalNotes = [],
  latestWeightEntry,
  quickContacts,
}: SixMonthClinicalSummaryPdfPayload): string {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'pt',
    format: 'letter',
  });

  const summary = buildSixMonthClinicalSummary({
    profile,
    monthlyLabs,
    adherenceHistory,
    latestWeightEntry,
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 44;
  const contentWidth = pageWidth - marginX * 2;
  let y = 46;

  const ensureSpace = (neededHeight: number) => {
    if (y + neededHeight > pageHeight - 54) {
      doc.addPage();
      y = 46;
    }
  };

  const drawSectionHeading = (title: string) => {
    ensureSpace(34);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.5);
    doc.setTextColor(...COLORS.ink);
    doc.text(title, marginX, y);
    y += 6;
    doc.setDrawColor(...COLORS.hairline);
    doc.setLineWidth(0.75);
    doc.line(marginX, y, pageWidth - marginX, y);
    y += 14;
  };

  // Header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.setTextColor(...COLORS.primary);
  doc.text('RenalCare — 6-Month Clinical Summary', marginX, y);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(...COLORS.muted);
  doc.text(
    `Physician Review · Generated ${new Date().toLocaleDateString()}`,
    pageWidth - marginX,
    y,
    { align: 'right' },
  );

  y += 15;
  doc.setDrawColor(...COLORS.primary);
  doc.setLineWidth(1.5);
  doc.line(marginX, y, pageWidth - marginX, y);
  y += 16;

  // Patient & Physician Context Box
  doc.setFillColor(...COLORS.surfaceSubtle);
  doc.roundedRect(marginX, y, contentWidth, 78, 6, 6, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(...COLORS.ink);
  doc.text(profile.displayName, marginX + 12, y + 18);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...COLORS.teal);
  doc.text(`${profile.modalityLabel} · ${cadenceLabel}`, pageWidth - marginX - 12, y + 18, {
    align: 'right',
  });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(...COLORS.muted);
  doc.text(`Review Window: ${summary.periodLabel} (${summary.panelCount} lab panels)`, marginX + 12, y + 34);
  doc.text(`Regimen: ${profile.regimenSummary}`, marginX + 12, y + 48);
  const physicianLine = quickContacts
    ? `Nephrologist: ${quickContacts.nephrologistName} (${quickContacts.nephrologistClinic}) · ${quickContacts.nephrologistPhone}`
    : `Care Team: ${profile.careTeamContact}`;
  doc.text(physicianLine, marginX + 12, y + 62);
  y += 94;

  // 1. Longitudinal Executive Overview
  drawSectionHeading('1. Six-Month Executive Overview & Clinical Status');

  const kpis = [
    {
      label: 'Renal Function & Adequacy',
      value: `eGFR ${profile.renalFunction.eGFR} ${profile.renalFunction.eGFRUnit}`,
      sub: `${profile.renalFunction.adequacyLabel}: ${profile.renalFunction.adequacyValue}`,
    },
    {
      label: '6-Month Lab Threshold Breaches',
      value: `${summary.totalBreachEvents} event${summary.totalBreachEvents === 1 ? '' : 's'}`,
      sub: `Across ${summary.panelCount} monthly blood draws`,
    },
    {
      label: 'Medication Adherence (30d)',
      value: `${summary.adherencePct}%`,
      sub: `${summary.missedDoseDays} days with missed doses (${summary.adherenceWindowLabel})`,
    },
    {
      label: 'Weight & Blood Pressure',
      value: summary.weightRangeLabel,
      sub: `${summary.peakDeltaLabel} · ${profile.renalFunction.bloodPressure}`,
    },
  ];

  const colW = contentWidth / 2;
  kpis.forEach((cell, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const cx = marginX + col * colW;
    const cy = y + row * 42;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(...COLORS.subtle);
    doc.text(cell.label, cx, cy);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.5);
    doc.setTextColor(...COLORS.ink);
    doc.text(cell.value, cx, cy + 14);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(...COLORS.muted);
    doc.text(cell.sub, cx, cy + 26);
  });
  y += 92;

  // Threshold Breach Highlight Callout (if any active breach on latest panel)
  const latestEval =
    summary.panelEvaluations.length > 0
      ? summary.panelEvaluations[summary.panelEvaluations.length - 1]
      : null;

  if (latestEval?.hasBreach) {
    ensureSpace(58 + latestEval.breaches.length * 14);
    doc.setFillColor(...COLORS.alertBg);
    doc.roundedRect(
      marginX,
      y,
      contentWidth,
      30 + latestEval.breaches.length * 14,
      5,
      5,
      'F',
    );
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(...COLORS.alert);
    doc.text(
      `Active Latest-Panel Threshold Breaches (${latestEval.recordedDate}):`,
      marginX + 10,
      y + 16,
    );
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(...COLORS.ink);
    latestEval.breaches.forEach((b, idx) => {
      doc.text(
        `- ${b.shortLabel}: ${b.value.toFixed(b.decimals)} ${b.unit} (${b.deltaLabel} · Safe: ${b.safeRangeLabel})`,
        marginX + 10,
        y + 30 + idx * 14,
      );
    });
    y += 42 + latestEval.breaches.length * 14;
  }

  // 2. 6-Month Lab Trajectory & Range Comparison
  drawSectionHeading('2. Six-Month Lab Trajectory & Safe Range Comparison');

  const cols = {
    marker: marginX,
    baseline: marginX + 135,
    latest: marginX + 195,
    mean: marginX + 255,
    range: marginX + 335,
    delta: marginX + 405,
    breaches: pageWidth - marginX,
  };

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...COLORS.subtle);
  doc.text('Marker', cols.marker, y);
  doc.text('Baseline', cols.baseline, y, { align: 'right' });
  doc.text('Latest', cols.latest, y, { align: 'right' });
  doc.text('6M Mean', cols.mean, y, { align: 'right' });
  doc.text('6M Min–Max', cols.range, y, { align: 'right' });
  doc.text('6M Delta', cols.delta, y, { align: 'right' });
  doc.text('Breaches', cols.breaches, y, { align: 'right' });
  y += 7;
  doc.setDrawColor(...COLORS.hairline);
  doc.line(marginX, y, pageWidth - marginX, y);
  y += 13;

  summary.markerSummaries.forEach((m) => {
    ensureSpace(26);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(...COLORS.ink);
    doc.text(`${m.shortLabel} (${m.unit})`, cols.marker, y);

    doc.setFont('helvetica', 'normal');
    doc.text(
      m.baselineValue !== null ? m.baselineValue.toFixed(m.decimals) : '—',
      cols.baseline,
      y,
      { align: 'right' },
    );

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...(m.latestBreach ? COLORS.alert : COLORS.ink));
    doc.text(
      m.latestValue !== null ? m.latestValue.toFixed(m.decimals) : '—',
      cols.latest,
      y,
      { align: 'right' },
    );

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...COLORS.muted);
    doc.text(
      m.meanValue !== null ? m.meanValue.toFixed(m.decimals) : '—',
      cols.mean,
      y,
      { align: 'right' },
    );
    doc.text(
      m.minValue !== null && m.maxValue !== null
        ? `${m.minValue.toFixed(m.decimals)}–${m.maxValue.toFixed(m.decimals)}`
        : '—',
      cols.range,
      y,
      { align: 'right' },
    );
    doc.text(
      m.netDelta !== null
        ? `${m.netDelta >= 0 ? '+' : ''}${m.netDelta.toFixed(m.decimals)}`
        : '—',
      cols.delta,
      y,
      { align: 'right' },
    );

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...(m.breachCount > 0 ? COLORS.alert : COLORS.safe));
    doc.text(
      m.breachCount > 0 ? `${m.breachCount}/${summary.panelCount}` : '0',
      cols.breaches,
      y,
      { align: 'right' },
    );
    y += 11;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...COLORS.subtle);
    doc.text(`Plan safe range: ${m.safeRangeLabel}`, cols.marker, y);
    y += 14;
  });

  y += 4;

  // 3. Monthly Blood Work Chronology (Last 6 Months)
  drawSectionHeading('3. Monthly Blood Work Chronology (Last 6 Months)');

  if (summary.panels.length === 0) {
    ensureSpace(20);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(...COLORS.muted);
    doc.text('No monthly lab panels recorded within the last 6 months.', marginX, y);
    y += 18;
  } else {
    const pCols = {
      date: marginX,
      cr: marginX + 110,
      bun: marginX + 165,
      k: marginX + 220,
      phos: marginX + 280,
      flags: marginX + 300,
    };

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(...COLORS.subtle);
    doc.text('Draw Date', pCols.date, y);
    doc.text('Creat.', pCols.cr, y, { align: 'right' });
    doc.text('BUN', pCols.bun, y, { align: 'right' });
    doc.text('K+', pCols.k, y, { align: 'right' });
    doc.text('Phos', pCols.phos, y, { align: 'right' });
    doc.text('Threshold / Note', pCols.flags, y);
    y += 7;
    doc.line(marginX, y, pageWidth - marginX, y);
    y += 13;

    summary.panels.forEach((panel) => {
      ensureSpace(20);
      const crB = evaluateSingleLabValue('creatinineMgDl', panel.creatinineMgDl, profile.modality);
      const bunB = evaluateSingleLabValue('bunMgDl', panel.bunMgDl, profile.modality);
      const kB = evaluateSingleLabValue('potassiumMeqL', panel.potassiumMeqL, profile.modality);
      const pB = evaluateSingleLabValue('phosphorusMgDl', panel.phosphorusMgDl, profile.modality);
      const flags = [crB, bunB, kB, pB]
        .filter((b): b is NonNullable<typeof b> => b !== null)
        .map((b) => `${b.shortLabel} ${b.direction === 'high' ? 'High' : 'Low'}`);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.8);
      doc.setTextColor(...COLORS.ink);
      doc.text(`${panel.recordedDate} (${panel.monthLabel})`, pCols.date, y);

      doc.setFont('helvetica', crB ? 'bold' : 'normal');
      doc.setTextColor(...(crB ? COLORS.alert : COLORS.ink));
      doc.text(panel.creatinineMgDl.toFixed(1), pCols.cr, y, { align: 'right' });

      doc.setFont('helvetica', bunB ? 'bold' : 'normal');
      doc.setTextColor(...(bunB ? COLORS.alert : COLORS.ink));
      doc.text(String(panel.bunMgDl), pCols.bun, y, { align: 'right' });

      doc.setFont('helvetica', kB ? 'bold' : 'normal');
      doc.setTextColor(...(kB ? COLORS.alert : COLORS.ink));
      doc.text(panel.potassiumMeqL.toFixed(1), pCols.k, y, { align: 'right' });

      doc.setFont('helvetica', pB ? 'bold' : 'normal');
      doc.setTextColor(...(pB ? COLORS.alert : COLORS.ink));
      doc.text(panel.phosphorusMgDl.toFixed(1), pCols.phos, y, { align: 'right' });

      doc.setFont('helvetica', flags.length > 0 ? 'bold' : 'normal');
      doc.setTextColor(...(flags.length > 0 ? COLORS.alert : COLORS.muted));
      const noteDisplay =
        flags.length > 0
          ? `${flags.join(', ')}${panel.labNote ? ` · ${panel.labNote}` : ''}`
          : panel.labNote || 'Within range';
      const trimmedNote = doc.splitTextToSize(noteDisplay, pageWidth - marginX - pCols.flags);
      doc.text(trimmedNote[0] ?? '', pCols.flags, y);
      y += 16;
    });
  }

  y += 8;

  // 4. Medication Regimen, Refill Inventory & 30-Day Adherence
  drawSectionHeading('4. Medications, Supply Status & 30-Day Adherence');

  ensureSpace(26);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...COLORS.ink);
  doc.text(
    `Overall 30-Day Dose Adherence: ${summary.adherencePct}% (${summary.missedDoseDays} days with missed doses)`,
    marginX,
    y,
  );
  y += 14;
  if (summary.topMissedContexts.length > 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.8);
    doc.setTextColor(...COLORS.muted);
    const missedText = doc.splitTextToSize(
      `Recurring missed-dose contexts: ${summary.topMissedContexts.join(' · ')}`,
      contentWidth,
    );
    doc.text(missedText, marginX, y);
    y += missedText.length * 11 + 6;
  }

  medications.forEach((med) => {
    ensureSpace(28);
    const supplyLabel =
      med.pillsRemaining !== undefined
        ? `${med.pillsRemaining} pills left${med.refillRequested ? ' (Refill requested)' : ''}`
        : 'Supply untracked';

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(...COLORS.ink);
    doc.text(`${med.name} (${med.dose} · ${med.frequency})`, marginX, y);

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(
      ...(med.pillsRemaining !== undefined &&
      med.pillsRemaining <= (med.refillThreshold ?? 7)
        ? COLORS.caution
        : COLORS.muted),
    );
    doc.text(supplyLabel, pageWidth - marginX, y, { align: 'right' });
    y += 12;

    doc.setFontSize(8.3);
    doc.setTextColor(...COLORS.subtle);
    const lines = doc.splitTextToSize(med.clinicalNote, contentWidth);
    doc.text(lines, marginX, y);
    y += lines.length * 10.5 + 5;
  });

  y += 6;

  // 5. Prescribed Daily Renal Nutrition & Fluid Ceilings
  drawSectionHeading('5. Prescribed Daily Nutrition & Fluid Plan');
  nutrientStatuses.forEach((item) => {
    ensureSpace(18);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(...COLORS.ink);
    doc.text(item.target.label, marginX, y);

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...COLORS.muted);
    doc.text(
      `${item.target.mode === 'target' ? 'Goal' : 'Cap'}: ${item.target.dailyLimit.toLocaleString()} ${item.target.unit}/day`,
      marginX + 110,
      y,
    );

    const gLines = doc.splitTextToSize(item.target.guidanceNote, contentWidth - 235);
    doc.setTextColor(...COLORS.subtle);
    doc.text(gLines[0] ?? '', marginX + 235, y);
    y += 15;
  });

  y += 8;

  // 6. Patient Clinical Notes & Physician Review Questions
  drawSectionHeading('6. Clinical Notes & Physician Discussion Items');
  if (clinicalNotes.length === 0) {
    ensureSpace(18);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(...COLORS.muted);
    doc.text('No clinical notes recorded.', marginX, y);
    y += 16;
  } else {
    clinicalNotes.forEach((note) => {
      ensureSpace(28);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.8);
      doc.setTextColor(...(note.addressed ? COLORS.safe : COLORS.teal));
      doc.text(
        `${note.category} · ${note.createdAtLabel} · ${note.addressed ? 'Addressed' : 'Open for review'}`,
        marginX,
        y,
      );
      y += 12;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(...COLORS.ink);
      const lines = doc.splitTextToSize(note.content, contentWidth);
      doc.text(lines, marginX, y);
      y += lines.length * 11.5 + 6;
    });
  }

  y += 6;

  // 7. Care-Team Guidance & Demonstration Notice
  ensureSpace(70);
  drawSectionHeading('7. Care-Team Guidance & Demonstration Notice');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.2);
  doc.setTextColor(...COLORS.ink);
  const careText = doc.splitTextToSize(profile.clinicianNote, contentWidth);
  doc.text(careText, marginX, y);
  y += careText.length * 12 + 8;

  doc.setFontSize(8.2);
  doc.setTextColor(...COLORS.subtle);
  const discText = doc.splitTextToSize(
    `${RENAL_COPY.disclaimer.title}: ${RENAL_COPY.disclaimer.body}`,
    contentWidth,
  );
  doc.text(discText, marginX, y);

  addPageFooters(
    doc,
    `RenalCare 6-Month Clinical Summary · ${profile.displayName} (${summary.periodLabel})`,
  );

  const safePatient = sanitizeFilename(profile.displayName) || 'Patient';
  const filename = `RenalCare_6Month_Clinical_Summary_${safePatient}_${profile.modality}.pdf`;
  doc.save(filename);
  return filename;
}
