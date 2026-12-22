import React, { useMemo, useState } from 'react';
import {
  Bell,
  BellOff,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
} from 'lucide-react';
import { useCareContext } from '../../../../app/providers/CareContextProvider';
import { renalDataService } from '../../../../core/network/renalDataService';
import { StatusIndicator } from '../../../../shared/components/StatusIndicator';
import {
  MedicationItem,
  PatientProfile,
  SemanticStatus,
} from '../../../auth/domain/types';

interface MedicationCalendarProps {
  profile?: PatientProfile;
  medications?: MedicationItem[];
  onToggleDoseToday?: (medId: string, timeLabel: string) => void;
}

interface ScheduledDoseSlot {
  medId: string;
  medName: string;
  dose: string;
  frequency: MedicationItem['frequency'];
  timeLabel: string;
  clinicalNote: string;
  reminderEnabled: boolean;
  takenToday: boolean;
}

const WEEKDAY_HEADERS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const JS_DAY_ABBR = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

function toIsoDate(year: number, monthZeroIdx: number, day: number): string {
  const m = String(monthZeroIdx + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${year}-${m}-${d}`;
}

function parseMinutes(label: string): number {
  const match = label.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i);
  if (!match) return 9999;
  let hours = Number(match[1]);
  const minutes = Number(match[2]);
  const meridiem = match[3]?.toUpperCase();
  if (meridiem === 'AM' && hours === 12) hours = 0;
  if (meridiem === 'PM' && hours < 12) hours += 12;
  return hours * 60 + minutes;
}

function getDialysisWeekdays(profile: PatientProfile): Set<number> {
  if (profile.modality !== 'HD') return new Set();
  const label = profile.modalityLabel;
  const days = new Set<number>();
  if (/\bSun\b/i.test(label)) days.add(0);
  if (/\bMon\b/i.test(label)) days.add(1);
  if (/\bTue\b/i.test(label)) days.add(2);
  if (/\bWed\b/i.test(label)) days.add(3);
  if (/\bThu\b/i.test(label)) days.add(4);
  if (/\bFri\b/i.test(label)) days.add(5);
  if (/\bSat\b/i.test(label)) days.add(6);
  // Fallback Mon/Wed/Fri for HD if label doesn't enumerate days
  if (days.size === 0) {
    days.add(1);
    days.add(3);
    days.add(5);
  }
  return days;
}

function getScheduledSlotsForDate(
  dateObj: Date,
  medications: MedicationItem[],
  dialysisWeekdays: Set<number>,
): ScheduledDoseSlot[] {
  const weekday = dateObj.getDay();
  const isDialysisDay = dialysisWeekdays.has(weekday);
  const slots: ScheduledDoseSlot[] = [];

  for (const med of medications) {
    let applies = true;
    if (med.frequency === 'Dialysis Days Only') {
      applies = dialysisWeekdays.size > 0 ? isDialysisDay : weekday === 1 || weekday === 3 || weekday === 5;
    } else if (med.frequency === 'Weekly') {
      // Schedule weekly medications consistently on Sundays
      applies = weekday === 0;
    }

    if (!applies) continue;

    for (const timeLabel of med.scheduledTimes) {
      slots.push({
        medId: med.id,
        medName: med.name,
        dose: med.dose,
        frequency: med.frequency,
        timeLabel,
        clinicalNote: med.clinicalNote,
        reminderEnabled: med.reminderEnabled,
        takenToday: med.takenTimesToday.includes(timeLabel),
      });
    }
  }

  return slots.sort((a, b) => parseMinutes(a.timeLabel) - parseMinutes(b.timeLabel));
}

export const MedicationCalendar: React.FC<MedicationCalendarProps> = ({
  profile: profileProp,
  medications: medsProp,
  onToggleDoseToday,
}) => {
  const {
    activeProfile,
    activeProfileMedications,
    toggleMedicationDose,
  } = useCareContext();

  const profile = profileProp ?? activeProfile;
  const medications = medsProp ?? activeProfileMedications;
  const handleToggleDose = onToggleDoseToday ?? toggleMedicationDose;

  const today = useMemo(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }, []);

  const todayIso = useMemo(
    () => toIsoDate(today.getFullYear(), today.getMonth(), today.getDate()),
    [today],
  );

  const [viewYear, setViewYear] = useState<number>(() => today.getFullYear());
  const [viewMonth, setViewMonth] = useState<number>(() => today.getMonth());
  const [selectedIso, setSelectedIso] = useState<string>(() => todayIso);

  const dialysisWeekdays = useMemo(() => getDialysisWeekdays(profile), [profile]);

  // Map past historical adherence entries (shortDate e.g. "Dec 2") for visual history on calendar days
  const adherenceByShortDate = useMemo(() => {
    const history = renalDataService.getMedicationAdherenceHistory(profile.id);
    const map = new Map<string, { missedDoses: number; takenDoses: number; missedContext?: string }>();
    for (const point of history) {
      map.set(point.shortDate, {
        missedDoses: point.missedDoses,
        takenDoses: point.takenDoses,
        missedContext: point.missedContext,
      });
    }
    return map;
  }, [profile.id]);

  const monthData = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1);
    const startOffset = firstDay.getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const monthShort = firstDay.toLocaleDateString('en-US', { month: 'short' });
    const monthTitle = firstDay.toLocaleDateString('en-US', {
      month: 'long',
      year: 'numeric',
    });

    const cells: {
      key: string;
      iso: string | null;
      dayNumber: number | null;
      dateObj: Date | null;
      slots: ScheduledDoseSlot[];
      isToday: boolean;
      isPast: boolean;
      isDialysisDay: boolean;
      takenCount: number;
      missedPastCount: number;
      missedContext?: string;
    }[] = [];

    for (let i = 0; i < startOffset; i += 1) {
      cells.push({
        key: `pad-start-${i}`,
        iso: null,
        dayNumber: null,
        dateObj: null,
        slots: [],
        isToday: false,
        isPast: false,
        isDialysisDay: false,
        takenCount: 0,
        missedPastCount: 0,
      });
    }

    let totalMonthDoses = 0;
    let activeDaysCount = 0;

    for (let day = 1; day <= daysInMonth; day += 1) {
      const dateObj = new Date(viewYear, viewMonth, day);
      const iso = toIsoDate(viewYear, viewMonth, day);
      const isToday = iso === todayIso;
      const isPast = dateObj.getTime() < today.getTime();
      const slots = getScheduledSlotsForDate(dateObj, medications, dialysisWeekdays);
      const isDialysisDay = dialysisWeekdays.has(dateObj.getDay());

      if (slots.length > 0) {
        activeDaysCount += 1;
        totalMonthDoses += slots.length;
      }

      const takenCount = isToday
        ? slots.filter((s) => s.takenToday).length
        : 0;

      const shortKey = `${monthShort} ${day}`;
      const pastRecord = isPast ? adherenceByShortDate.get(shortKey) : undefined;

      cells.push({
        key: iso,
        iso,
        dayNumber: day,
        dateObj,
        slots,
        isToday,
        isPast,
        isDialysisDay,
        takenCount,
        missedPastCount: pastRecord?.missedDoses ?? 0,
        missedContext: pastRecord?.missedContext,
      });
    }

    while (cells.length % 7 !== 0) {
      cells.push({
        key: `pad-end-${cells.length}`,
        iso: null,
        dayNumber: null,
        dateObj: null,
        slots: [],
        isToday: false,
        isPast: false,
        isDialysisDay: false,
        takenCount: 0,
        missedPastCount: 0,
      });
    }

    return {
      monthTitle,
      daysInMonth,
      totalMonthDoses,
      activeDaysCount,
      cells,
    };
  }, [
    viewYear,
    viewMonth,
    today,
    todayIso,
    medications,
    dialysisWeekdays,
    adherenceByShortDate,
  ]);

  const selectedCell = useMemo(() => {
    const match = monthData.cells.find((c) => c.iso === selectedIso);
    if (match && match.dateObj) return match;
    const todayMatch = monthData.cells.find((c) => c.isToday);
    if (todayMatch) return todayMatch;
    return monthData.cells.find((c) => c.dateObj !== null) ?? null;
  }, [monthData.cells, selectedIso]);

  const handleShiftMonth = (delta: number) => {
    const nextDate = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(nextDate.getFullYear());
    setViewMonth(nextDate.getMonth());
    const defaultDay =
      nextDate.getFullYear() === today.getFullYear() &&
      nextDate.getMonth() === today.getMonth()
        ? todayIso
        : toIsoDate(nextDate.getFullYear(), nextDate.getMonth(), 1);
    setSelectedIso(defaultDay);
  };

  const handleJumpToday = () => {
    setViewYear(today.getFullYear());
    setViewMonth(today.getMonth());
    setSelectedIso(todayIso);
  };

  const selectedStatus: { status: SemanticStatus; label: string } = useMemo(() => {
    if (!selectedCell) return { status: 'info', label: 'No date selected' };
    if (selectedCell.slots.length === 0) {
      return { status: 'info', label: 'No doses scheduled' };
    }
    if (selectedCell.isToday) {
      const done = selectedCell.takenCount;
      const total = selectedCell.slots.length;
      if (done === total) return { status: 'safe', label: 'All doses taken today' };
      return { status: 'caution', label: `${done} of ${total} taken today` };
    }
    if (selectedCell.isPast) {
      if (selectedCell.missedPastCount > 0) {
        return {
          status: 'alert',
          label: `${selectedCell.missedPastCount} missed dose${selectedCell.missedPastCount === 1 ? '' : 's'}`,
        };
      }
      return { status: 'safe', label: 'Scheduled doses completed' };
    }
    return {
      status: 'info',
      label: `${selectedCell.slots.length} upcoming doses`,
    };
  }, [selectedCell]);

  return (
    <div className="space-y-5">
      {/* Month Navigation & Summary Strip */}
      <div className="flex flex-col justify-between gap-3 border-b border-[var(--rc-divider-soft)] pb-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-2.5">
          <CalendarDays
            className="h-5 w-5 shrink-0 text-[var(--rc-primary)]"
            aria-hidden="true"
          />
          <div>
            <h3 className="text-[18px] font-semibold text-[var(--rc-ink)]">
              {monthData.monthTitle}
            </h3>
            <p className="tabular-nums-strict text-[13px] text-[var(--rc-body-muted)]">
              {monthData.totalMonthDoses} scheduled doses across {monthData.activeDaysCount} days
              {profile.modality === 'HD' ? ' · HD days highlighted' : ''}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => handleShiftMonth(-1)}
            aria-label="Previous month"
            className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-[10px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] text-[var(--rc-ink)] transition-colors hover:bg-[var(--rc-surface-subtle)]"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={handleJumpToday}
            className="inline-flex min-h-[40px] items-center justify-center whitespace-nowrap rounded-[10px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 text-[13px] font-semibold text-[var(--rc-ink)] transition-colors hover:bg-[var(--rc-surface-subtle)]"
          >
            Today
          </button>

          <button
            type="button"
            onClick={() => handleShiftMonth(1)}
            aria-label="Next month"
            className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-[10px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] text-[var(--rc-ink)] transition-colors hover:bg-[var(--rc-surface-subtle)]"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Calendar Grid + Selected Day Details */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Monthly 7-Column Calendar */}
        <div className="space-y-3 lg:col-span-7">
          <div className="grid grid-cols-7 gap-1.5 text-center">
            {WEEKDAY_HEADERS.map((day) => (
              <div
                key={day}
                className="py-1 text-[12px] font-semibold tracking-[0.02em] text-[var(--rc-text-subtle)]"
              >
                {day}
              </div>
            ))}

            {monthData.cells.map((cell) => {
              if (!cell.iso || cell.dayNumber === null || !cell.dateObj) {
                return (
                  <div
                    key={cell.key}
                    aria-hidden="true"
                    className="min-h-[60px] rounded-[10px] bg-[var(--rc-surface-subtle)]/40"
                  />
                );
              }

              const isSelected = selectedCell?.iso === cell.iso;
              const allTakenToday =
                cell.isToday &&
                cell.slots.length > 0 &&
                cell.takenCount === cell.slots.length;
              const hasPastMiss = cell.isPast && cell.missedPastCount > 0;

              return (
                <button
                  key={cell.key}
                  type="button"
                  onClick={() => setSelectedIso(cell.iso!)}
                  aria-pressed={isSelected}
                  aria-label={`${cell.dateObj.toDateString()}, ${cell.slots.length} scheduled doses`}
                  className={`flex min-h-[64px] flex-col items-start justify-between rounded-[10px] border p-1.5 text-left transition-colors sm:min-h-[72px] sm:p-2 ${
                    isSelected
                      ? 'border-[var(--rc-primary)] bg-[var(--rc-primary-tint)] ring-1 ring-[var(--rc-primary)]'
                      : cell.isToday
                        ? 'border-[var(--rc-secondary-teal)] bg-[var(--rc-secondary-teal-tint)]/55'
                        : 'border-[var(--rc-hairline)] bg-[var(--rc-canvas)] hover:bg-[var(--rc-surface-subtle)]'
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-1">
                    <span
                      className={`tabular-nums-strict text-[13px] font-semibold leading-none ${
                        isSelected
                          ? 'text-[var(--rc-primary)]'
                          : cell.isToday
                            ? 'text-[var(--rc-secondary-teal)]'
                            : 'text-[var(--rc-ink)]'
                      }`}
                    >
                      {cell.dayNumber}
                    </span>

                    {cell.isDialysisDay && (
                      <span className="rounded-[4px] bg-[var(--rc-surface-subtle)] px-1 py-0.5 text-[10px] font-semibold leading-none text-[var(--rc-secondary-teal)]">
                        HD
                      </span>
                    )}
                  </div>

                  <div className="w-full">
                    {cell.slots.length === 0 ? (
                      <span className="text-[11px] text-[var(--rc-text-subtle)]">—</span>
                    ) : hasPastMiss ? (
                      <span className="tabular-nums-strict inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--rc-status-alert)]">
                        <span
                          className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--rc-status-alert)]"
                          aria-hidden="true"
                        />
                        <span>-{cell.missedPastCount}</span>
                      </span>
                    ) : allTakenToday ? (
                      <span className="tabular-nums-strict inline-flex items-center gap-0.5 text-[11px] font-semibold text-[var(--rc-status-safe)]">
                        <Check className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span>{cell.slots.length}/{cell.slots.length}</span>
                      </span>
                    ) : cell.isToday ? (
                      <span className="tabular-nums-strict text-[11px] font-semibold text-[var(--rc-status-caution)]">
                        {cell.takenCount}/{cell.slots.length}
                      </span>
                    ) : (
                      <span className="tabular-nums-strict text-[11px] font-semibold text-[var(--rc-body-muted)]">
                        {cell.slots.length} {cell.slots.length === 1 ? 'dose' : 'doses'}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Calendar Legend */}
          <div className="flex flex-wrap items-center gap-4 text-[12px] text-[var(--rc-body-muted)]">
            <span className="inline-flex items-center gap-1.5">
              <span
                className="h-2.5 w-2.5 rounded-[3px] border border-[var(--rc-secondary-teal)] bg-[var(--rc-secondary-teal-tint)]"
                aria-hidden="true"
              />
              <span>Today</span>
            </span>
            {profile.modality === 'HD' && (
              <span className="inline-flex items-center gap-1.5">
                <span className="rounded-[4px] bg-[var(--rc-surface-subtle)] px-1 text-[10px] font-semibold text-[var(--rc-secondary-teal)]">
                  HD
                </span>
                <span>Dialysis day (extra post-HD doses)</span>
              </span>
            )}
            <span className="inline-flex items-center gap-1.5">
              <span
                className="h-2 w-2 rounded-full bg-[var(--rc-status-alert)]"
                aria-hidden="true"
              />
              <span>Past missed dose</span>
            </span>
          </div>
        </div>

        {/* Selected Day Dose Schedule Drawer */}
        <div className="rounded-[12px] border border-[var(--rc-hairline)] bg-[var(--rc-canvas)] p-4 lg:col-span-5">
          {selectedCell && selectedCell.dateObj ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[var(--rc-divider-soft)] pb-3">
                <div>
                  <p className="text-[12px] font-semibold tracking-[0.02em] text-[var(--rc-text-subtle)]">
                    {selectedCell.isToday
                      ? 'TODAY’S SCHEDULE'
                      : selectedCell.isPast
                        ? 'PAST LOGGED DAY'
                        : 'UPCOMING SCHEDULE'}
                    {selectedCell.isDialysisDay ? ' · DIALYSIS DAY' : ''}
                  </p>
                  <h4 className="mt-0.5 text-[17px] font-semibold text-[var(--rc-ink)]">
                    {JS_DAY_ABBR[selectedCell.dateObj.getDay()]},{' '}
                    {selectedCell.dateObj.toLocaleDateString('en-US', {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                    })}
                  </h4>
                </div>

                <StatusIndicator
                  status={selectedStatus.status}
                  label={selectedStatus.label}
                />
              </div>

              {selectedCell.missedContext && (
                <p className="rounded-[10px] bg-[var(--rc-status-alert-bg)] px-3 py-2 text-[13px] text-[var(--rc-status-alert)]">
                  {selectedCell.missedContext}
                </p>
              )}

              {selectedCell.slots.length === 0 ? (
                <p className="text-[14px] text-[var(--rc-body-muted)]">
                  No recurring medications scheduled for this date.
                </p>
              ) : (
                <ul className="divide-y divide-[var(--rc-divider-soft)]">
                  {selectedCell.slots.map((slot) => (
                    <li
                      key={`${slot.medId}-${slot.timeLabel}`}
                      className="flex items-start justify-between gap-3 py-3 first:pt-1 last:pb-0"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="tabular-nums-strict inline-flex items-center gap-1 text-[13px] font-semibold text-[var(--rc-primary)]">
                            <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span>{slot.timeLabel}</span>
                          </span>
                          {slot.reminderEnabled ? (
                            <Bell
                              className="h-3.5 w-3.5 shrink-0 text-[var(--rc-secondary-teal)]"
                              aria-label="Reminder active"
                            />
                          ) : (
                            <BellOff
                              className="h-3.5 w-3.5 shrink-0 text-[var(--rc-text-subtle)]"
                              aria-label="Reminder muted"
                            />
                          )}
                        </div>
                        <p className="text-[15px] font-semibold text-[var(--rc-ink)]">
                          {slot.medName} ·{' '}
                          <span className="tabular-nums-strict font-normal text-[var(--rc-body)]">
                            {slot.dose}
                          </span>
                        </p>
                        <p className="text-[12px] text-[var(--rc-body-muted)]">
                          {slot.frequency} — {slot.clinicalNote}
                        </p>
                      </div>

                      {selectedCell.isToday && (
                        <button
                          type="button"
                          onClick={() => handleToggleDose(slot.medId, slot.timeLabel)}
                          aria-pressed={slot.takenToday}
                          className={`inline-flex min-h-[40px] shrink-0 items-center gap-1 whitespace-nowrap rounded-[8px] border px-2.5 py-1 text-[13px] font-semibold transition-colors ${
                            slot.takenToday
                              ? 'border-[var(--rc-status-safe)] bg-[var(--rc-status-safe-bg)] text-[var(--rc-status-safe)]'
                              : 'border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] text-[var(--rc-ink)] hover:bg-[var(--rc-surface-subtle)]'
                          }`}
                        >
                          {slot.takenToday && (
                            <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          )}
                          <span>{slot.takenToday ? 'Taken' : 'Mark Taken'}</span>
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
};
