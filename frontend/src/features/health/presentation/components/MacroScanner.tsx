import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  Check,
  Edit3,
  Loader2,
  RefreshCw,
  RotateCcw,
  ScanLine,
  Upload,
  X,
} from 'lucide-react';
import { useCareContext } from '../../../../app/providers/CareContextProvider';
import { RENAL_COPY } from '../../../../data/renalCopy';
import { StatusIndicator } from '../../../../shared/components/StatusIndicator';
import { sanitizeSafeImageSrc } from '../../../../shared/utils/safeUrl';
import {
  ScannedNutritionLabelResult,
  SemanticStatus,
} from '../../../auth/domain/types';
import { useRenalBudget } from '../hooks/useRenalBudget';

const SERVING_MULTIPLIERS = [0.5, 1, 1.5, 2] as const;

interface NutrientFitDetail {
  key: 'phosphorus' | 'potassium' | 'sodium';
  label: string;
  unit: string;
  itemAmount: number;
  dailyLimit: number;
  consumedToday: number;
  remainingBefore: number;
  remainingAfter: number;
  projectedPctOfLimit: number;
  status: SemanticStatus;
  statusText: string;
  unlistedNote?: string;
}

function fileToResizedDataUrl(file: File): Promise<{ dataUrl: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read selected image file.'));
    reader.onload = () => {
      const rawUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!rawUrl) {
        reject(new Error('Selected file was empty.'));
        return;
      }

      const img = new Image();
      img.onerror = () => reject(new Error('Could not decode image file.'));
      img.onload = () => {
        const maxDim = 1280;
        let width = img.naturalWidth || img.width;
        let height = img.naturalHeight || img.height;

        if (width > maxDim || height > maxDim) {
          const scale = maxDim / Math.max(width, height);
          width = Math.round(width * scale);
          height = Math.round(height * scale);
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve({ dataUrl: rawUrl, mimeType: file.type || 'image/jpeg' });
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const compressedUrl = canvas.toDataURL('image/jpeg', 0.86);
        resolve({ dataUrl: compressedUrl, mimeType: 'image/jpeg' });
      };
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  });
}

export const MacroScanner: React.FC = () => {
  const { scanNutritionLabel } = useCareContext();
  const {
    activeProfile,
    activeCadence,
    nutrientStatuses,
    addLogEntry,
  } = useRenalBudget();

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [scanResult, setScanResult] = useState<ScannedNutritionLabelResult | null>(null);
  const [servingMultiplier, setServingMultiplier] = useState<number>(1);
  const [isEditingValues, setIsEditingValues] = useState(false);
  const [loggedSuccess, setLoggedSuccess] = useState<string | null>(null);
  const safePreviewUrl = useMemo(() => sanitizeSafeImageSrc(previewUrl), [previewUrl]);

  const stopCameraStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  useEffect(() => {
    if (cameraActive && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      void videoRef.current.play().catch(() => {
        // Autoplay policy fallback handled by muted + playsInline
      });
    }
  }, [cameraActive]);

  const startCamera = async (requestedFacing: 'environment' | 'user' = facingMode) => {
    setCameraError(null);
    setScanError(null);
    setLoggedSuccess(null);

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia
    ) {
      setCameraError(
        'Live camera access is unavailable in this browser context. Use "Upload Label Photo" to scan a nutrition label.',
      );
      return;
    }

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: requestedFacing },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });
      streamRef.current = stream;
      setFacingMode(requestedFacing);
      setPreviewUrl(null);
      setScanResult(null);
      setCameraActive(true);
    } catch {
      setCameraError(
        'Camera permission was declined or no camera was found. You can still upload a label photo below.',
      );
      setCameraActive(false);
    }
  };

  const handleFlipCamera = () => {
    const nextFacing = facingMode === 'environment' ? 'user' : 'environment';
    void startCamera(nextFacing);
  };

  const analyzeImage = async (dataUrl: string, mimeType: string) => {
    setIsAnalyzing(true);
    setScanError(null);
    setScanResult(null);
    setLoggedSuccess(null);
    setServingMultiplier(1);
    setIsEditingValues(false);

    try {
      const result = await scanNutritionLabel({
        imageBase64: dataUrl,
        mimeType,
        modality: activeProfile.modality,
        cadenceLabel: RENAL_COPY.dashboard.cadenceOptions[activeCadence],
      });
      setScanResult(result);
    } catch (err: unknown) {
      setScanError(
        err instanceof Error
          ? err.message
          : 'Unable to analyze this nutrition label right now.',
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleCaptureFrame = () => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0 || video.videoHeight === 0) {
      setCameraError('Camera preview is still warming up. Please wait a moment and try again.');
      return;
    }

    const maxDim = 1280;
    let width = video.videoWidth;
    let height = video.videoHeight;
    if (width > maxDim || height > maxDim) {
      const scale = maxDim / Math.max(width, height);
      width = Math.round(width * scale);
      height = Math.round(height * scale);
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, width, height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
    stopCameraStream();
    setPreviewUrl(dataUrl);
    void analyzeImage(dataUrl, 'image/jpeg');
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    stopCameraStream();
    setCameraError(null);
    try {
      const { dataUrl, mimeType } = await fileToResizedDataUrl(file);
      setPreviewUrl(dataUrl);
      void analyzeImage(dataUrl, mimeType);
    } catch (err: unknown) {
      setScanError(
        err instanceof Error ? err.message : 'Unable to read the selected image.',
      );
    }
  };

  const handleResetScan = () => {
    stopCameraStream();
    setPreviewUrl(null);
    setScanResult(null);
    setScanError(null);
    setCameraError(null);
    setLoggedSuccess(null);
    setIsEditingValues(false);
  };

  const updateManualField = (
    field: 'potassiumMg' | 'phosphorusMg' | 'sodiumMg' | 'proteinG' | 'fluidMl',
    rawValue: string,
  ) => {
    const num = Math.max(0, Number(rawValue) || 0);
    setScanResult((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        [field]: num,
        phosphorusListed: field === 'phosphorusMg' ? true : prev.phosphorusListed,
        potassiumListed: field === 'potassiumMg' ? true : prev.potassiumListed,
      };
    });
  };

  const evaluation = useMemo(() => {
    if (!scanResult || !scanResult.isValidNutritionLabel) return null;

    const statusByKey = Object.fromEntries(
      nutrientStatuses.map((n) => [n.target.key, n]),
    );

    const pScaled = Math.round(scanResult.phosphorusMg * servingMultiplier);
    const kScaled = Math.round(scanResult.potassiumMg * servingMultiplier);
    const naScaled = Math.round(scanResult.sodiumMg * servingMultiplier);
    const proteinScaled = Math.round(scanResult.proteinG * servingMultiplier);
    const fluidScaled = Math.round(scanResult.fluidMl * servingMultiplier);

    const buildFit = (
      key: 'phosphorus' | 'potassium' | 'sodium',
      label: string,
      amount: number,
      unlistedNote?: string,
    ): NutrientFitDetail => {
      const budget = statusByKey[key];
      const dailyLimit = budget?.target.dailyLimit ?? 1000;
      const consumedToday = budget?.consumed ?? 0;
      const remainingBefore = budget?.remaining ?? dailyLimit;
      const remainingAfter = remainingBefore - amount;
      const projectedPctOfLimit =
        dailyLimit > 0 ? Math.round(((consumedToday + amount) / dailyLimit) * 100) : 0;

      let status: SemanticStatus = 'safe';
      let statusText = 'Fits comfortably';

      if (key === 'phosphorus' && scanResult.hasPhosphateAdditives && amount === 0) {
        status = 'alert';
        statusText = 'Phosphate additive flag';
      } else if (remainingAfter < 0) {
        status = 'alert';
        statusText = `Over by ${Math.abs(remainingAfter).toLocaleString()} mg`;
      } else if (
        (remainingBefore > 0 && amount / remainingBefore >= 0.5) ||
        projectedPctOfLimit >= 85 ||
        (key === 'phosphorus' && scanResult.hasPhosphateAdditives)
      ) {
        status = 'caution';
        statusText =
          key === 'phosphorus' && scanResult.hasPhosphateAdditives
            ? 'Additive caution'
            : 'Near daily cap';
      }

      return {
        key,
        label,
        unit: 'mg',
        itemAmount: amount,
        dailyLimit,
        consumedToday,
        remainingBefore,
        remainingAfter,
        projectedPctOfLimit,
        status,
        statusText,
        unlistedNote,
      };
    };

    const details: NutrientFitDetail[] = [
      buildFit(
        'phosphorus',
        'Phosphorus',
        pScaled,
        !scanResult.phosphorusListed
          ? scanResult.hasPhosphateAdditives
            ? 'mg omitted on label; phosphate additives found'
            : 'mg omitted on label (common on US labels)'
          : undefined,
      ),
      buildFit(
        'potassium',
        'Potassium',
        kScaled,
        !scanResult.potassiumListed ? 'Potassium not listed on label' : undefined,
      ),
      buildFit('sodium', 'Sodium', naScaled),
    ];

    const hasAlert = details.some((d) => d.status === 'alert');
    const hasCaution =
      details.some((d) => d.status === 'caution') || scanResult.hasPhosphateAdditives;

    let overallStatus: SemanticStatus = 'safe';
    let overallHeadline = 'Fits within your renal dietary plan';
    let overallDetail = `At ${servingMultiplier}× serving, phosphorus, potassium, and sodium stay inside your remaining ${RENAL_COPY.dashboard.cadenceOptions[activeCadence].toLowerCase()} room.`;

    if (hasAlert) {
      const flagged = details
        .filter((d) => d.status === 'alert')
        .map((d) => d.label.toLowerCase());
      overallStatus = 'alert';
      overallHeadline = `Exceeds or flags ${flagged.join(' & ')} limits`;
      overallDetail =
        scanResult.hasPhosphateAdditives && pScaled === 0
          ? 'Inorganic phosphate additives detected in ingredients; consider a preservative-free alternative or discuss binder timing.'
          : `At ${servingMultiplier}× serving, this portion exceeds your remaining daily room. Try 0.5× serving or choose a lower-impact swap below.`;
    } else if (hasCaution) {
      overallStatus = 'caution';
      overallHeadline = scanResult.hasPhosphateAdditives
        ? 'Contains phosphate additives — review carefully'
        : 'Fits tightly within today’s remaining room';
      overallDetail = scanResult.hasPhosphateAdditives
        ? 'Label numbers fit, but inorganic phosphate additives absorb near 100%. Pair with your prescribed binder or pick a whole-food swap.'
        : `Uses a substantial share of your remaining daily budget; keep other meals lighter in minerals today.`;
    }

    return {
      pScaled,
      kScaled,
      naScaled,
      proteinScaled,
      fluidScaled,
      details,
      overallStatus,
      overallHeadline,
      overallDetail,
    };
  }, [scanResult, servingMultiplier, nutrientStatuses, activeCadence]);

  const handleLogScannedFood = () => {
    if (!scanResult || !evaluation) return;

    const timeLabel = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });

    addLogEntry({
      type: evaluation.fluidScaled >= 100 && evaluation.proteinScaled <= 3 ? 'fluid' : 'meal',
      title: scanResult.productName || 'Scanned Label Food',
      portionOrAmount: `${servingMultiplier}× (${scanResult.servingSize})`,
      timestampLabel: timeLabel,
      potassiumMg: evaluation.kScaled,
      phosphorusMg: evaluation.pScaled,
      sodiumMg: evaluation.naScaled,
      proteinG: evaluation.proteinScaled,
      fluidMl: evaluation.fluidScaled,
      note: scanResult.hasPhosphateAdditives
        ? `Scanned label · Additives: ${scanResult.detectedAdditives.join(', ')}`
        : 'Logged via MacroScanner',
    });

    setLoggedSuccess(
      `Logged ${servingMultiplier}× ${scanResult.productName} to today’s intake.`,
    );
  };

  return (
    <section
      aria-label="MacroScanner nutrition label camera analyzer"
      className="rounded-[16px] border border-[var(--rc-hairline)] bg-[var(--rc-surface-elevated)] p-5 shadow-[var(--rc-shadow-card)] sm:p-6"
    >
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-[var(--rc-divider-soft)] pb-4 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <ScanLine
              className="h-5 w-5 shrink-0 text-[var(--rc-primary)]"
              aria-hidden="true"
            />
            <h2 className="text-[20px] font-semibold leading-[1.3] tracking-[-0.015em] text-[var(--rc-ink)]">
              MacroScanner · Label Fit Check
            </h2>
          </div>
          <p className="text-[14px] text-[var(--rc-body-muted)]">
            Capture or upload a Nutrition Facts label to check phosphorus, potassium, sodium, and &ldquo;PHOS&rdquo; additives against your {activeProfile.modality} plan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {!cameraActive && (
            <button
              type="button"
              onClick={() => void startCamera('environment')}
              disabled={isAnalyzing}
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-[12px] bg-[var(--rc-primary)] px-4 py-2 text-[14px] font-semibold text-[var(--rc-on-primary)] transition-colors hover:bg-[var(--rc-primary-hover)] disabled:opacity-60"
            >
              <Camera className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{previewUrl ? 'Scan with Camera' : 'Open Camera'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isAnalyzing}
            className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-4 py-2 text-[14px] font-semibold text-[var(--rc-ink)] transition-colors hover:bg-[var(--rc-surface-subtle)] disabled:opacity-60"
          >
            <Upload className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Upload Label Photo</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleFileUpload}
            className="sr-only"
            aria-label="Upload nutrition label photo"
          />
        </div>
      </div>

      {/* Camera permission / device error notice */}
      {cameraError && (
        <div
          role="status"
          className="mt-4 flex items-start gap-2.5 rounded-[12px] bg-[var(--rc-status-caution-bg)] p-3.5 text-[14px] text-[var(--rc-status-caution)]"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p>{cameraError}</p>
        </div>
      )}

      {/* Live Camera Viewfinder */}
      {cameraActive && (
        <div className="mt-4 space-y-3">
          <div className="relative overflow-hidden rounded-[12px] border border-[var(--rc-hairline)] bg-[#14171c]">
            <video
              ref={videoRef}
              playsInline
              muted
              autoPlay
              className="mx-auto max-h-[340px] w-full object-cover"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-4 rounded-[10px] border-2 border-dashed border-white/65"
            />
            <span className="pointer-events-none absolute bottom-6 left-1/2 -translate-x-1/2 rounded-[8px] bg-black/65 px-3 py-1 text-[12px] font-semibold text-white">
              Align Nutrition Facts &amp; Ingredients inside frame
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCaptureFrame}
                className="inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-[12px] bg-[var(--rc-primary)] px-5 py-2 text-[15px] font-semibold text-[var(--rc-on-primary)] transition-colors hover:bg-[var(--rc-primary-hover)]"
              >
                <Camera className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Capture &amp; Check Fit</span>
              </button>

              <button
                type="button"
                onClick={handleFlipCamera}
                className="inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3.5 py-2 text-[14px] font-semibold text-[var(--rc-ink)] hover:bg-[var(--rc-surface-subtle)]"
              >
                <RefreshCw className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Flip Camera</span>
              </button>
            </div>

            <button
              type="button"
              onClick={stopCameraStream}
              className="inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-[12px] px-3.5 py-2 text-[14px] font-semibold text-[var(--rc-body-muted)] hover:bg-[var(--rc-surface-subtle)] hover:text-[var(--rc-ink)]"
            >
              <X className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Stop Camera</span>
            </button>
          </div>
        </div>
      )}

      {/* Analyzing State */}
      {isAnalyzing && (
        <div className="mt-5 flex flex-col items-start gap-4 rounded-[12px] bg-[var(--rc-status-info-bg)] p-4 sm:flex-row sm:items-center">
          {safePreviewUrl && (
            <img
              src={safePreviewUrl}
              alt="Captured nutrition label"
              className="h-20 w-24 shrink-0 rounded-[8px] border border-[var(--rc-hairline)] object-cover"
            />
          )}
          <div className="flex items-center gap-3">
            <Loader2
              className="h-5 w-5 shrink-0 animate-spin text-[var(--rc-primary)]"
              aria-hidden="true"
            />
            <div>
              <p className="text-[15px] font-semibold text-[var(--rc-ink)]">
                Reading Nutrition Facts &amp; checking phosphate additives…
              </p>
              <p className="text-[13px] text-[var(--rc-body-muted)]">
                Comparing per-serving potassium, phosphorus, and sodium against your remaining daily room.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* API / Scan Error State */}
      {scanError && !isAnalyzing && (
        <div
          role="alert"
          className="mt-4 flex flex-col justify-between gap-3 rounded-[12px] bg-[var(--rc-status-alert-bg)] p-4 sm:flex-row sm:items-center"
        >
          <div className="flex items-start gap-2.5 text-[var(--rc-status-alert)]">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
            <div>
              <p className="text-[15px] font-semibold">Unable to complete label scan</p>
              <p className="text-[14px]">{scanError}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleResetScan}
            className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[8px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 py-1.5 text-[13px] font-semibold text-[var(--rc-ink)] hover:bg-[var(--rc-surface-subtle)]"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Try Again</span>
          </button>
        </div>
      )}

      {/* Non-label warning */}
      {scanResult && !scanResult.isValidNutritionLabel && !isAnalyzing && (
        <div
          role="status"
          className="mt-5 flex flex-col justify-between gap-4 rounded-[12px] bg-[var(--rc-status-caution-bg)] p-4 sm:flex-row sm:items-center"
        >
          <div className="flex items-start gap-3">
            {safePreviewUrl && (
              <img
                src={safePreviewUrl}
                alt="Uploaded image preview"
                className="h-16 w-20 shrink-0 rounded-[8px] border border-[var(--rc-hairline)] object-cover"
              />
            )}
            <div>
              <StatusIndicator status="caution" label="Label not readable" />
              <p className="mt-1.5 text-[14px] text-[var(--rc-ink)]">
                {scanResult.confidenceNote ||
                  'Could not detect a clear Nutrition Facts panel. Please retake a well-lit close-up of the label.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleResetScan}
            className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[8px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3.5 py-1.5 text-[14px] font-semibold text-[var(--rc-ink)] hover:bg-[var(--rc-surface-subtle)]"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>Clear</span>
          </button>
        </div>
      )}

      {/* Evaluated Scan Results */}
      {scanResult && scanResult.isValidNutritionLabel && evaluation && !isAnalyzing && (
        <div className="mt-5 space-y-5 border-t border-[var(--rc-divider-soft)] pt-5">
          {/* Top Product Summary & Verdict */}
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
            <div className="flex items-start gap-3.5">
              {safePreviewUrl && (
                <img
                  src={safePreviewUrl}
                  alt={`${scanResult.productName} nutrition label`}
                  className="h-20 w-20 shrink-0 rounded-[10px] border border-[var(--rc-hairline)] object-cover"
                />
              )}
              <div className="space-y-1">
                <StatusIndicator
                  status={evaluation.overallStatus}
                  label={evaluation.overallHeadline}
                />
                <h3 className="text-[19px] font-semibold text-[var(--rc-ink)]">
                  {scanResult.productName}
                </h3>
                <p className="text-[14px] text-[var(--rc-body-muted)]">
                  Label serving: <strong className="font-semibold text-[var(--rc-ink)]">{scanResult.servingSize}</strong> ·{' '}
                  {evaluation.proteinScaled} g protein · {evaluation.fluidScaled} mL fluid
                </p>
              </div>
            </div>

            {/* Serving Multiplier & Edit Toggle */}
            <div className="flex flex-wrap items-center gap-2">
              <div
                role="group"
                aria-label="Serving size multiplier"
                className="inline-flex rounded-[12px] bg-[var(--rc-surface-subtle)] p-1"
              >
                {SERVING_MULTIPLIERS.map((mult) => {
                  const selected = servingMultiplier === mult;
                  return (
                    <button
                      key={mult}
                      type="button"
                      onClick={() => setServingMultiplier(mult)}
                      aria-pressed={selected}
                      className={`tabular-nums-strict min-h-[40px] whitespace-nowrap rounded-[8px] px-3 py-1 text-[13px] font-semibold transition-colors ${
                        selected
                          ? 'bg-[var(--rc-canvas)] text-[var(--rc-primary)] shadow-sm'
                          : 'text-[var(--rc-body-muted)] hover:text-[var(--rc-ink)]'
                      }`}
                    >
                      {mult}×
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => setIsEditingValues((prev) => !prev)}
                aria-pressed={isEditingValues}
                className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-[10px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 py-1.5 text-[13px] font-semibold text-[var(--rc-ink)] hover:bg-[var(--rc-surface-subtle)]"
              >
                <Edit3 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{isEditingValues ? 'Done Editing' : 'Adjust Numbers'}</span>
              </button>
            </div>
          </div>

          {/* Clinical Fit Explanation */}
          <p className="rounded-[12px] bg-[var(--rc-surface-subtle)] px-4 py-3 text-[15px] leading-[1.5] text-[var(--rc-body)]">
            {evaluation.overallDetail}
          </p>

          {/* Additive Alert when PHOS or potassium additives detected */}
          {(scanResult.hasPhosphateAdditives || scanResult.detectedAdditives.length > 0) && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-[12px] bg-[var(--rc-status-alert-bg)] p-3.5 text-[14px] text-[var(--rc-status-alert)]"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <div>
                <p className="font-semibold">
                  Additive Alert:{' '}
                  {scanResult.detectedAdditives.length > 0
                    ? scanResult.detectedAdditives.join(', ')
                    : 'Phosphate-containing ingredient detected'}
                </p>
                <p className="mt-0.5 text-[13px] text-[var(--rc-body)]">
                  Inorganic phosphate additives (&ldquo;PHOS&rdquo;) are absorbed at ~90–100% and raise serum phosphorus faster than naturally occurring food phosphorus.
                </p>
              </div>
            </div>
          )}

          {/* Manual Adjustment Panel */}
          {isEditingValues && (
            <div className="grid grid-cols-2 gap-3 rounded-[12px] border border-[var(--rc-hairline)] bg-[var(--rc-canvas)] p-4 sm:grid-cols-5">
              {(
                [
                  { key: 'phosphorusMg', label: 'Phosphorus (mg/srv)', val: scanResult.phosphorusMg },
                  { key: 'potassiumMg', label: 'Potassium (mg/srv)', val: scanResult.potassiumMg },
                  { key: 'sodiumMg', label: 'Sodium (mg/srv)', val: scanResult.sodiumMg },
                  { key: 'proteinG', label: 'Protein (g/srv)', val: scanResult.proteinG },
                  { key: 'fluidMl', label: 'Fluid (mL/srv)', val: scanResult.fluidMl },
                ] as const
              ).map((field) => (
                <div key={field.key}>
                  <label
                    htmlFor={`scan-edit-${field.key}`}
                    className="block text-[12px] font-semibold text-[var(--rc-body-muted)]"
                  >
                    {field.label}
                  </label>
                  <input
                    id={`scan-edit-${field.key}`}
                    type="number"
                    min="0"
                    step="1"
                    value={field.val}
                    onChange={(e) => updateManualField(field.key, e.target.value)}
                    className="tabular-nums-strict mt-1 min-h-[40px] w-full rounded-[8px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-2.5 py-1.5 text-[14px] text-[var(--rc-ink)]"
                  />
                </div>
              ))}
            </div>
          )}

          {/* Phosphorus, Potassium & Sodium Comparison Columns */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {evaluation.details.map((item) => {
              const barColor =
                item.status === 'alert'
                  ? 'bg-[var(--rc-status-alert)]'
                  : item.status === 'caution'
                    ? 'bg-[var(--rc-status-caution)]'
                    : 'bg-[var(--rc-secondary-teal)]';
              const clampedPct = Math.min(100, Math.max(0, item.projectedPctOfLimit));

              return (
                <div
                  key={item.key}
                  className="space-y-2.5 rounded-[12px] border border-[var(--rc-hairline)] bg-[var(--rc-canvas)] p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-[16px] font-semibold text-[var(--rc-ink)]">
                      {item.label}
                    </h4>
                    <StatusIndicator status={item.status} label={item.statusText} />
                  </div>

                  <p className="tabular-nums-strict text-[24px] font-semibold leading-none text-[var(--rc-ink)]">
                    +{item.itemAmount.toLocaleString()} {item.unit}
                  </p>

                  <div className="space-y-1">
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--rc-surface-subtle)]">
                      <div
                        className={`h-full transition-all duration-300 ${barColor}`}
                        style={{ width: `${clampedPct}%` }}
                      />
                    </div>
                    <p className="tabular-nums-strict text-[13px] text-[var(--rc-body-muted)]">
                      Remaining before: {item.remainingBefore.toLocaleString()} {item.unit} →{' '}
                      <strong
                        className={
                          item.remainingAfter < 0
                            ? 'font-semibold text-[var(--rc-status-alert)]'
                            : 'font-semibold text-[var(--rc-ink)]'
                        }
                      >
                        {item.remainingAfter >= 0
                          ? `${item.remainingAfter.toLocaleString()} ${item.unit} left`
                          : `${Math.abs(item.remainingAfter).toLocaleString()} ${item.unit} over`}
                      </strong>
                    </p>
                  </div>

                  {item.unlistedNote && (
                    <p className="text-[12px] leading-[1.35] text-[var(--rc-status-caution)]">
                      {item.unlistedNote}
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          {scanResult.confidenceNote && (
            <p className="text-[13px] text-[var(--rc-body-muted)]">
              <strong className="font-semibold text-[var(--rc-ink)]">Scanner note:</strong>{' '}
              {scanResult.confidenceNote}
            </p>
          )}

          {/* Confirmation banner after logging */}
          {loggedSuccess && (
            <div
              role="status"
              className="flex items-center gap-2 rounded-[12px] bg-[var(--rc-status-safe-bg)] px-4 py-3 text-[14px] font-semibold text-[var(--rc-status-safe)]"
            >
              <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{loggedSuccess}</span>
            </div>
          )}

          {/* Action Footer */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <button
              type="button"
              onClick={handleLogScannedFood}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 whitespace-nowrap rounded-[12px] bg-[var(--rc-primary)] px-5 py-2 text-[15px] font-semibold text-[var(--rc-on-primary)] transition-colors hover:bg-[var(--rc-primary-hover)]"
            >
              <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Log {servingMultiplier}× Scanned Food to Today</span>
            </button>

            <button
              type="button"
              onClick={handleResetScan}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 whitespace-nowrap rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-4 py-2 text-[14px] font-semibold text-[var(--rc-ink)] hover:bg-[var(--rc-surface-subtle)]"
            >
              <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Scan Another Label</span>
            </button>
          </div>
        </div>
      )}
    </section>
  );
};
