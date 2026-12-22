import React, { useMemo, useState } from 'react';
import { Check, Pencil, Trash2, X } from 'lucide-react';
import { useCareContext } from '../../../../app/providers/CareContextProvider';
import { StatusIndicator } from '../../../../shared/components/StatusIndicator';
import { ClinicalNoteCategory } from '../../../auth/domain/types';

const NOTE_CATEGORIES: ClinicalNoteCategory[] = [
  'Question for Nephrologist',
  'Dietitian Question',
  'Symptom Observation',
  'Medication / Binder Note',
];

const QUICK_STARTERS: { label: string; category: ClinicalNoteCategory; text: string }[] = [
  {
    label: 'Dry weight check',
    category: 'Question for Nephrologist',
    text: 'Ask whether my current dry weight target needs adjustment based on recent swelling or cramping.',
  },
  {
    label: 'Binder timing',
    category: 'Medication / Binder Note',
    text: 'Confirm phosphate binder timing with snacks and higher-protein meals.',
  },
  {
    label: 'Fluid / thirst note',
    category: 'Symptom Observation',
    text: 'Observed increased thirst on non-dialysis evenings; review sodium or fluid pacing.',
  },
];

export const ClinicalNotes: React.FC = () => {
  const {
    activeProfile,
    activeProfileClinicalNotes,
    addClinicalNote,
    toggleClinicalNoteAddressed,
    updateClinicalNote,
    removeClinicalNote,
  } = useCareContext();

  const [category, setCategory] = useState<ClinicalNoteCategory>(
    'Question for Nephrologist',
  );
  const [content, setContent] = useState('');
  const [filterCategory, setFilterCategory] = useState<ClinicalNoteCategory | 'All'>('All');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const openCount = useMemo(
    () => activeProfileClinicalNotes.filter((n) => !n.addressed).length,
    [activeProfileClinicalNotes],
  );

  const visibleNotes = useMemo(() => {
    if (filterCategory === 'All') return activeProfileClinicalNotes;
    return activeProfileClinicalNotes.filter((n) => n.category === filterCategory);
  }, [activeProfileClinicalNotes, filterCategory]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim()) {
      setFormError('Please enter a question or observation before saving.');
      return;
    }
    addClinicalNote({
      category,
      content: content.trim(),
    });
    setContent('');
    setFormError(null);
  };

  const startEditing = (id: string, currentContent: string) => {
    setEditingId(id);
    setEditingText(currentContent);
  };

  const saveEdit = (id: string) => {
    if (editingText.trim()) {
      updateClinicalNote(id, editingText);
    }
    setEditingId(null);
    setEditingText('');
  };

  return (
    <section
      aria-label="Clinical appointment questions and observations"
      className="rounded-[16px] border border-[var(--rc-hairline)] bg-[var(--rc-surface-elevated)] p-5 shadow-[var(--rc-shadow-card)] sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--rc-divider-soft)] pb-4">
        <div className="space-y-1">
          <h2 className="text-[20px] font-semibold leading-[1.3] tracking-[-0.015em] text-[var(--rc-ink)]">
            Appointment Questions &amp; Observations
          </h2>
          <p className="text-[14px] text-[var(--rc-body-muted)]">
            Jot down specific questions or symptoms for {activeProfile.careTeamContact}.
          </p>
        </div>

        <StatusIndicator
          status={openCount > 0 ? 'info' : 'safe'}
          label={
            openCount > 0
              ? `${openCount} open for next visit`
              : 'All items addressed'
          }
        />
      </div>

      {/* Add Appointment Note Form */}
      <form onSubmit={handleSubmit} className="no-print mt-4 space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="sm:w-64">
            <label
              htmlFor="clinical-note-category"
              className="block text-[14px] font-semibold text-[var(--rc-ink)]"
            >
              Note Type
            </label>
            <select
              id="clinical-note-category"
              value={category}
              onChange={(e) =>
                setCategory(e.target.value as ClinicalNoteCategory)
              }
              className="mt-1 min-h-[44px] w-full rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3.5 py-2 text-[15px] text-[var(--rc-ink)]"
            >
              {NOTE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {QUICK_STARTERS.map((starter) => (
              <button
                key={starter.label}
                type="button"
                onClick={() => {
                  setCategory(starter.category);
                  setContent(starter.text);
                  setFormError(null);
                }}
                className="min-h-[40px] whitespace-nowrap rounded-full bg-[var(--rc-surface-subtle)] px-3 py-1.5 text-[13px] font-semibold text-[var(--rc-body)] transition-colors hover:bg-[var(--rc-primary-tint)] hover:text-[var(--rc-primary)]"
              >
                + {starter.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label
            htmlFor="clinical-note-content"
            className="block text-[14px] font-semibold text-[var(--rc-ink)]"
          >
            Question or Clinical Observation
          </label>
          <textarea
            id="clinical-note-content"
            rows={2}
            value={content}
            onChange={(e) => {
              setContent(e.target.value);
              setFormError(null);
            }}
            placeholder="Write a question for your nephrologist or dietitian, or note any symptoms between sessions..."
            className="mt-1 w-full rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3.5 py-2.5 text-[16px] leading-[1.45] text-[var(--rc-ink)] placeholder:text-[var(--rc-text-subtle)]"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          {formError ? (
            <p
              role="alert"
              className="text-[14px] font-semibold text-[var(--rc-status-alert)]"
            >
              {formError}
            </p>
          ) : (
            <span className="text-[13px] text-[var(--rc-text-subtle)]">
              Open notes are also included in your exported nephrologist PDF report.
            </span>
          )}

          <button
            type="submit"
            className="inline-flex min-h-[44px] shrink-0 items-center justify-center whitespace-nowrap rounded-[12px] bg-[var(--rc-primary)] px-5 py-2 text-[15px] font-semibold text-[var(--rc-on-primary)] transition-colors hover:bg-[var(--rc-primary-hover)] active:bg-[var(--rc-primary-active)]"
          >
            Add Appointment Note
          </button>
        </div>
      </form>

      {/* Filter Chips */}
      <div
        role="group"
        aria-label="Filter clinical notes by category"
        className="no-print mt-5 flex flex-wrap items-center gap-2 border-t border-[var(--rc-divider-soft)] pt-4"
      >
        {(['All', ...NOTE_CATEGORIES] as const).map((cat) => {
          const active = filterCategory === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setFilterCategory(cat)}
              aria-pressed={active}
              className={`min-h-[40px] whitespace-nowrap rounded-full px-3.5 py-1.5 text-[13px] font-semibold transition-colors ${
                active
                  ? 'border border-[var(--rc-primary)] bg-[var(--rc-primary-tint)] text-[var(--rc-primary)]'
                  : 'border border-transparent bg-[var(--rc-surface-subtle)] text-[var(--rc-body)] hover:bg-[var(--rc-divider-soft)]'
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {/* Notes List */}
      {visibleNotes.length === 0 ? (
        <p className="mt-4 text-[16px] text-[var(--rc-body-muted)]">
          No notes in this category yet.
        </p>
      ) : (
        <ul className="mt-4 divide-y divide-[var(--rc-divider-soft)]">
          {visibleNotes.map((note) => {
            const isEditing = editingId === note.id;

            return (
              <li key={note.id} className="space-y-2 py-3.5 first:pt-2 last:pb-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-[13px] text-[var(--rc-text-subtle)]">
                    <span className="font-semibold text-[var(--rc-secondary-teal)]">
                      {note.category}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums-strict">{note.createdAtLabel}</span>
                  </div>

                  <div className="no-print flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => toggleClinicalNoteAddressed(note.id)}
                      aria-pressed={note.addressed}
                      className={`inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-[8px] px-2.5 py-1 text-[13px] font-semibold transition-colors ${
                        note.addressed
                          ? 'bg-[var(--rc-status-safe-bg)] text-[var(--rc-status-safe)]'
                          : 'bg-[var(--rc-surface-subtle)] text-[var(--rc-body)] hover:bg-[var(--rc-primary-tint)] hover:text-[var(--rc-primary)]'
                      }`}
                    >
                      <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{note.addressed ? 'Discussed' : 'Mark Discussed'}</span>
                    </button>

                    {!isEditing && (
                      <button
                        type="button"
                        onClick={() => startEditing(note.id, note.content)}
                        aria-label="Edit note"
                        className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-[8px] text-[var(--rc-body-muted)] transition-colors hover:bg-[var(--rc-surface-subtle)] hover:text-[var(--rc-ink)]"
                      >
                        <Pencil className="h-4 w-4" aria-hidden="true" />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => removeClinicalNote(note.id)}
                      aria-label="Delete note"
                      className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-[8px] text-[var(--rc-body-muted)] transition-colors hover:bg-[var(--rc-status-alert-bg)] hover:text-[var(--rc-status-alert)]"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {isEditing ? (
                  <div className="space-y-2">
                    <textarea
                      rows={2}
                      value={editingText}
                      onChange={(e) => setEditingText(e.target.value)}
                      className="w-full rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 py-2 text-[15px] text-[var(--rc-ink)]"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => saveEdit(note.id)}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[8px] bg-[var(--rc-primary)] px-3.5 py-1.5 text-[14px] font-semibold text-[var(--rc-on-primary)]"
                      >
                        <Check className="h-4 w-4" aria-hidden="true" />
                        <span>Save</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[8px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3.5 py-1.5 text-[14px] font-semibold text-[var(--rc-ink)]"
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                        <span>Cancel</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <p
                    className={`text-[15px] leading-[1.5] ${
                      note.addressed
                        ? 'text-[var(--rc-text-subtle)] line-through'
                        : 'text-[var(--rc-ink)]'
                    }`}
                  >
                    {note.content}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};
