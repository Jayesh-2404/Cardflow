import { useMemo, useRef, useState } from 'react';
import Icon, { type IconName } from './Icon';
import Linkify from './Linkify';
import { useAutoGrow } from '../lib/autoGrow';
import { absTime, dayLabel, relTime } from '../lib/format';
import type { EventType, JournalEvent } from '../lib/api';

export const EVENT_ICON: Record<EventType, IconName> = {
  created: 'plus',
  updated: 'pencil',
  moved: 'chevronRight',
  archived: 'archive',
  unarchived: 'undo',
  note: 'note',
  deleted: 'trash',
  'agent-started': 'activity',
  'agent-review': 'search',
  'agent-completed': 'check',
  'git-commit': 'hash',
};

export const EVENT_TONE: Record<EventType, string> = {
  created: 'var(--kb-ok)',
  updated: 'var(--kb-muted)',
  moved: 'var(--kb-accent)',
  archived: 'var(--kb-warn)',
  unarchived: 'var(--kb-muted)',
  note: 'var(--kb-accent)',
  deleted: 'var(--kb-danger)',
  'agent-started': 'var(--kb-warn)',
  'agent-review': 'var(--kb-accent)',
  'agent-completed': 'var(--kb-ok)',
  'git-commit': 'var(--kb-muted)',
};

/** Newest first is the server order; the timeline reads oldest → newest. */
export function chronological(events: JournalEvent[]): JournalEvent[] {
  return [...events].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

interface DayGroup {
  day: string;
  items: JournalEvent[];
}

/** Group by calendar day, keeping chronological order within a day. */
export function groupByDay(events: JournalEvent[]): DayGroup[] {
  const out: DayGroup[] = [];
  for (const e of events) {
    const day = dayLabel(e.createdAt);
    const last = out[out.length - 1];
    if (last && last.day === day) last.items.push(e);
    else out.push({ day, items: [e] });
  }
  return out;
}

export function TimelineRow({ event, onDelete }: { event: JournalEvent; onDelete?: (id: string) => void }) {
  const isNote = event.type === 'note';
  return (
    <li
      className="group/row relative flex gap-2.5 pb-3 pl-5 last:pb-0"
      data-testid="timeline-row"
      data-type={event.type}
    >
      <span
        className="absolute left-0 top-0 grid h-5 w-5 place-items-center rounded-full border"
        style={{
          borderColor: 'var(--kb-border)',
          background: 'var(--kb-card)',
          color: EVENT_TONE[event.type],
        }}
      >
        <Icon name={EVENT_ICON[event.type]} size={11} strokeWidth={2.25} />
      </span>
      <div className="min-w-0 flex-1">
        <p
          className={`text-[12.5px] leading-snug ${isNote ? 'whitespace-pre-wrap' : 'text-kb-muted'}`}
        >
          <Linkify text={isNote ? event.detail || event.summary : event.summary} />
        </p>
        <time
          dateTime={event.createdAt}
          title={absTime(event.createdAt)}
          className="font-mono-kb mt-0.5 block text-[10.5px] text-kb-faint"
        >
          {relTime(event.createdAt)}
        </time>
      </div>
      {onDelete && (
        <button
          onClick={() => onDelete(event.id)}
          title="Delete this entry"
          aria-label="Delete journal entry"
          data-testid="timeline-delete"
          className="grid h-5 w-5 shrink-0 place-items-center rounded-[4px] text-kb-faint opacity-0 transition-opacity duration-100 hover:bg-[var(--kb-danger-soft)] hover:text-kb-danger focus-visible:opacity-100 group-hover/row:opacity-100"
        >
          <Icon name="trash" size={11} />
        </button>
      )}
    </li>
  );
}

/** Continuous vertical rail + dots, grouped by day. */
export function Timeline({
  events,
  emptyLabel,
  onDelete,
}: {
  events: JournalEvent[];
  emptyLabel: string;
  onDelete?: (id: string) => void;
}) {
  const groups = useMemo(() => groupByDay(chronological(events)), [events]);

  if (groups.length === 0) {
    return (
      <p className="py-6 text-center text-[12.5px] text-kb-faint" data-testid="timeline-empty">
        {emptyLabel}
      </p>
    );
  }

  return (
    <ol className="relative" data-testid="timeline">
      {/* one rail behind every row, not one per row, so it reads as a thread */}
      <span aria-hidden className="absolute bottom-2 left-2.5 top-2 w-px bg-[var(--kb-border)]" />
      {groups.map((g) => (
        <li key={g.day} className="relative">
          <p className="font-mono-kb relative z-10 mb-1.5 mt-2 w-fit bg-[var(--kb-card)] py-px pr-2 text-[10px] font-medium uppercase tracking-[0.08em] text-kb-faint first:mt-0">
            {g.day}
          </p>
          <ol>
            {g.items.map((e) => (
              <TimelineRow key={e.id} event={e} onDelete={onDelete} />
            ))}
          </ol>
        </li>
      ))}
    </ol>
  );
}

/** Quick note composer: one pill row that grows with the note. Enter submits, Shift+Enter adds a line. */
export function NoteComposer({
  onSubmit,
  busy,
  placeholder = 'What happened? Log it…',
  testId = 'note-input',
}: {
  onSubmit: (note: string) => void;
  busy?: boolean;
  placeholder?: string;
  testId?: string;
}) {
  const [value, setValue] = useState('');
  const inputRef = useRef<HTMLTextAreaElement>(null);
  useAutoGrow(inputRef, value);

  function send() {
    const note = value.trim();
    if (!note || busy) return;
    onSubmit(note);
    setValue('');
  }

  return (
    <div className="flex min-h-[34px] items-end gap-2 rounded-[var(--kb-r-control)] border bg-[var(--kb-card)] py-1.5 pl-3 pr-1.5 kb-border transition-colors duration-150 focus-within:border-[var(--kb-accent)]">
      <textarea
        ref={inputRef}
        rows={1}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            send();
          }
        }}
        placeholder={placeholder}
        aria-label="Journal note"
        data-testid={testId}
        className="w-full flex-1 resize-none overflow-hidden bg-transparent text-[14px] leading-[20px] text-kb-text outline-none placeholder:text-kb-faint"
      />
      <button
        onClick={send}
        disabled={!value.trim() || busy}
        data-testid="note-submit"
        className="shrink-0 self-end rounded-full px-3 py-0 text-[12px] font-medium leading-[20px] text-kb-accent transition-colors duration-150 hover:bg-[var(--kb-accent-soft)] disabled:text-kb-faint disabled:hover:bg-transparent"
      >
        {busy ? 'Logging…' : 'Log entry'}
      </button>
    </div>
  );
}
