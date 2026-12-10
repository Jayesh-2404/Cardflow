import { useMemo } from 'react';
import Icon, { type IconName } from './Icon';
import RollingCount from './RollingCount';
import { EVENT_ICON, EVENT_TONE } from './Timeline';
import { elapsedLabel, relTime, runElapsed, todayISO } from '../lib/format';
import type { LiveStatus } from '../lib/live';
import type { JournalEvent } from '../lib/api';
import type { BoardState, ColumnKind } from '../types';

interface Props {
  board: BoardState;
  events: JournalEvent[];
  live: LiveStatus;
  onBack: () => void;
  onOpenTask: (taskId: string) => void;
  onOpenJournal: () => void;
  onOpenProjects: () => void;
}

/** List tint, reusing the colours the board already gives each kind. */
const KIND_COLOR: Record<ColumnKind, string> = {
  todo: 'var(--kb-faint)',
  active: 'var(--kb-warn)',
  review: 'var(--kb-accent)',
  done: 'var(--kb-ok)',
};

const LIVE_RUNS = new Set(['claimed', 'running', 'review']);

/** Dot colour for a run in flight; anything else is a quiet claim. */
const RUN_COLOR: Record<string, string> = {
  review: 'var(--kb-accent)',
  running: 'var(--kb-warn)',
};

/**
 * The product, at a glance.
 *
 * One page for a demo: the numbers come from the same board the API serves,
 * and the copy explains the three parts a visitor cannot see from a screenshot
 * (the journal, live sync, and the MCP agents). Every figure is derived here,
 * so the page has no state of its own and cannot drift from the board.
 */
export default function Overview(props: Props) {
  const { board, events, live } = props;

  const stats = useMemo(() => {
    const open = board.tasks.filter((t) => !t.archived);
    const countByColumn = new Map<string, number>();
    for (const task of open) {
      countByColumn.set(task.columnId, (countByColumn.get(task.columnId) ?? 0) + 1);
    }
    const columns = board.columns.map((column) => ({
      ...column,
      count: countByColumn.get(column.id) ?? 0,
    }));
    const doneIds = new Set(columns.filter((c) => c.kind === 'done').map((c) => c.id));
    const total = open.length;
    const done = columns
      .filter((c) => c.kind === 'done')
      .reduce((sum, c) => sum + c.count, 0);
    const today = todayISO();
    const overdue = open.filter(
      (t) => !doneIds.has(t.columnId) && t.dueDate && t.dueDate < today,
    ).length;
    const running = open.filter((t) => t.agentState === 'running').length;
    const inReview = open.filter((t) => t.agentState === 'under-review').length;
    const activeRuns = open
      .flatMap((task) =>
        task.run && LIVE_RUNS.has(task.run.status) ? [{ task, run: task.run }] : [],
      )
      .sort((a, b) => b.run.startedAt - a.run.startedAt)
      .slice(0, 3);
    const recent = [...events]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 5);
    return {
      columns,
      total,
      done,
      overdue,
      running,
      inReview,
      activeRuns,
      recent,
    };
  }, [board, events]);

  return (
    <div className="min-h-0 flex-1 p-2">
      <main
        aria-labelledby="overview-title"
        data-testid="overview-page"
        className="kb-scroll h-full overflow-y-auto rounded-[var(--kb-r-2xl)] border kb-border bg-[var(--kb-card)] shadow-[var(--kb-shadow-sm)]"
      >
        <div className="mx-auto flex w-full max-w-[68rem] flex-col gap-7 px-5 pb-10 pt-5 sm:gap-8 sm:px-8 sm:pt-7">
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-2.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="kb-accent kb-accent-soft grid h-[26px] w-[26px] place-items-center rounded-[8px]">
                <Icon name="columns" size={14} />
              </span>
              <span className="text-[13.5px] font-medium">Cardflow</span>
              <span className="text-kb-faint">/</span>
              <span className="text-[13.5px] text-kb-muted">Overview</span>
            </div>
            <div className="flex w-full items-center justify-between gap-3 sm:ml-auto sm:w-auto sm:justify-end">
              <span
                data-testid="overview-live"
                className="flex items-center gap-1.5 text-[11.5px] text-kb-muted"
                title={live === 'live' ? 'Live sync on' : 'Reconnecting'}
              >
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ background: live === 'live' ? 'var(--kb-ok)' : 'var(--kb-danger)' }}
                />
                {live === 'live' ? 'Live' : 'Reconnecting'}
              </span>
              <button
                onClick={props.onBack}
                data-testid="overview-back"
                className="kb-btn kb-btn-outline h-8 px-3 text-[12.5px]"
              >
                Back to board
              </button>
            </div>
          </div>

          <section className="max-w-[46rem]">
            <p className="font-mono-kb text-[10px] uppercase tracking-[0.16em] text-kb-faint">
              Product overview
            </p>
            <h1
              id="overview-title"
              className="mt-2 text-[30px] font-medium leading-[1.12] tracking-[-0.03em] sm:text-[34px]"
            >
              A kanban board with a memory.
            </h1>
            <p className="mt-3 max-w-[42rem] text-[14px] leading-[1.65] text-kb-muted">
              Every change to a card is appended to its journal. The same journal records what an
              AI agent does when it works the board. Agents move cards and open pull requests. A
              human closes them.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <button
                onClick={props.onBack}
                className="kb-btn kb-btn-primary h-9 px-3.5 text-[13px]"
              >
                Open board
                <Icon name="enter" size={14} />
              </button>
              <button
                onClick={props.onOpenJournal}
                className="kb-btn kb-btn-outline h-9 px-3.5 text-[13px]"
              >
                <Icon name="journal" size={14} />
                View journal
              </button>
            </div>
          </section>

          <div className="kb-panel-inset flex flex-col gap-2.5 px-3.5 py-3 sm:flex-row sm:items-center sm:gap-3">
            <div className="flex min-w-0 flex-1 items-start gap-3">
              <span className="kb-accent kb-accent-soft grid h-7 w-7 shrink-0 place-items-center rounded-[8px]">
                <Icon name="sparkle" size={14} />
              </span>
              <p className="min-w-0 flex-1 text-[12.5px] leading-relaxed text-kb-muted">
                Agents work this board through the MCP server. Add a project root so an agent can
                open the right checkout.
              </p>
            </div>
            <button
              onClick={props.onOpenProjects}
              className="kb-btn kb-btn-outline h-8 shrink-0 self-start px-3 text-[12.5px] sm:self-auto"
            >
              Projects
            </button>
          </div>

          <div className="grid gap-x-8 gap-y-7 md:grid-cols-3">
            <section aria-labelledby="overview-flow">
              <SectionHead id="overview-flow" title="Board flow" action="Open board" onAction={props.onBack} />
              <ul className="mt-1">
                {stats.columns.map((column) => (
                  <li key={column.id} className="py-2" data-testid={`overview-list-${column.kind}`}>
                    <div className="flex items-center gap-2">
                      <span
                        className="h-1.5 w-1.5 shrink-0 rounded-full"
                        style={{ background: KIND_COLOR[column.kind] }}
                      />
                      <span className="truncate text-[13px]">{column.title}</span>
                      <RollingCount
                        value={column.count}
                        className="ml-auto text-[13px] text-kb-muted"
                      />
                    </div>
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-[11.5px] leading-relaxed text-kb-faint">
                {stats.total === 0
                  ? 'No cards yet. Open the board to add the first one.'
                  : `${stats.done} of ${stats.total} cards done${
                      stats.overdue ? ` · ${stats.overdue} overdue` : ''
                    }`}
              </p>
            </section>

            <section aria-labelledby="overview-runs">
              <SectionHead
                id="overview-runs"
                title="Agent runs"
                action="Projects"
                onAction={props.onOpenProjects}
              />
              {stats.activeRuns.length === 0 ? (
                <div className="py-2" data-testid="overview-runs-empty">
                  <p className="text-[13px] text-kb-muted">No active runs.</p>
                  <p className="mt-1 text-[12px] leading-relaxed text-kb-faint">
                    An OpenCode session claims a card through the MCP server and journals the run
                    here.
                  </p>
                </div>
              ) : (
                <ul className="mt-1">
                  {stats.activeRuns.map(({ task, run }) => (
                    <li key={task.id}>
                      <button
                        onClick={() => props.onOpenTask(task.id)}
                        data-testid="overview-run"
                        className="kb-focus -mx-1 flex w-[calc(100%+0.5rem)] items-start gap-2 rounded-[var(--kb-r-xs)] px-1 py-2.5 text-left hover:bg-[var(--kb-sunken)]"
                      >
                        <span
                          className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full"
                          style={{ background: RUN_COLOR[run.status] ?? 'var(--kb-faint)' }}
                        />
                        <span className="min-w-0 flex-1">
                          <span className="clamp-1 block text-[13px]">{task.title}</span>
                          <span className="mt-0.5 block truncate text-[11.5px] text-kb-faint">
                            {[run.runner, run.model].filter(Boolean).join(' · ')}
                          </span>
                        </span>
                        <span className="tabular-kb shrink-0 text-[11px] text-kb-faint">
                          {elapsedLabel(runElapsed(run.startedAt, run.finishedAt, run.elapsedMs))}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {stats.running + stats.inReview > 0 && (
                <p className="mt-2 text-[11.5px] text-kb-faint">
                  {stats.running} running · {stats.inReview} in review
                </p>
              )}
            </section>

            <section aria-labelledby="overview-journal">
              <SectionHead
                id="overview-journal"
                title="Recent journal"
                action="View journal"
                onAction={props.onOpenJournal}
              />
              {stats.recent.length === 0 ? (
                <p className="py-2 text-[13px] text-kb-muted" data-testid="overview-journal-empty">
                  No entries yet. Changes and notes appear here.
                </p>
              ) : (
                <ul className="mt-1">
                  {stats.recent.map((event) => (
                    <li key={event.id}>
                      <button
                        onClick={() => props.onOpenTask(event.taskId)}
                        data-testid="overview-journal-row"
                        className="kb-focus -mx-1 flex w-[calc(100%+0.5rem)] items-center gap-2.5 rounded-[var(--kb-r-xs)] px-1 py-2 text-left hover:bg-[var(--kb-sunken)]"
                      >
                        <span
                          className="grid h-[17px] w-[17px] shrink-0 place-items-center rounded-full border"
                          style={{
                            borderColor: 'var(--kb-border)',
                            color: EVENT_TONE[event.type],
                          }}
                        >
                          <Icon name={EVENT_ICON[event.type]} size={10} strokeWidth={2.25} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="clamp-1 block text-[12.5px] text-kb-muted">
                            {event.taskTitle}
                          </span>
                          <span className="clamp-1 block text-[11px] text-kb-faint">
                            {event.summary}
                          </span>
                        </span>
                        <span className="font-mono-kb shrink-0 text-[10px] text-kb-faint">
                          {relTime(event.createdAt)}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <section aria-labelledby="overview-how">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <h2 id="overview-how" className="text-[14px] font-medium text-kb-label">
                How it works
              </h2>
              <span className="text-[12px] text-kb-faint">The journal is the product.</span>
            </div>
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              <InfoCard
                tone="accent"
                icon="note"
                title="One history per card"
                body="Create, edit, move, archive. Every change appends an event, and agent runs write to the same journal."
              />
              <InfoCard
                tone="ok"
                icon="activity"
                title="Tabs stay in step"
                body="The API pushes one server-sent event per change, and every open tab refetches the board."
              />
              <InfoCard
                tone="warn"
                icon="sparkle"
                title="Agents prepare, humans decide"
                body="The MCP server lets an agent claim cards, move them, and open a pull request. It cannot mark one Done."
              />
            </div>
          </section>

          <footer className="flex flex-wrap items-center justify-between gap-2 border-t kb-border pt-4 text-[10.5px] text-kb-faint">
            <span className="font-mono-kb">React · Express · Prisma · Postgres · MCP</span>
            <span>Humans merge. Agents prepare.</span>
          </footer>
        </div>
      </main>
    </div>
  );
}

function SectionHead(props: {
  id: string;
  title: string;
  action: string;
  onAction: () => void;
}) {
  return (
    <div className="flex items-baseline justify-between gap-2">
      <h2 id={props.id} className="text-[14px] font-medium text-kb-label">
        {props.title}
      </h2>
      <button
        onClick={props.onAction}
        className="kb-focus -mr-1 rounded px-1 text-[11.5px] text-kb-accent hover:underline"
      >
        {props.action}
      </button>
    </div>
  );
}

const TONE: Record<'accent' | 'ok' | 'warn', { bg: string; fg: string }> = {
  accent: { bg: 'var(--kb-accent-soft)', fg: 'var(--kb-accent)' },
  ok: { bg: 'var(--kb-ok-soft)', fg: 'var(--kb-ok)' },
  warn: { bg: 'var(--kb-warn-soft)', fg: 'var(--kb-warn)' },
};

function InfoCard(props: {
  tone: 'accent' | 'ok' | 'warn';
  icon: IconName;
  title: string;
  body: string;
}) {
  const tone = TONE[props.tone];
  return (
    <div
      className="rounded-[var(--kb-r-lg)] px-4 py-3.5"
      style={{ background: tone.bg }}
    >
      <span style={{ color: tone.fg }}>
        <Icon name={props.icon} size={15} />
      </span>
      <h3 className="mt-2 text-[13px] font-medium">{props.title}</h3>
      <p className="mt-1 text-[12px] leading-relaxed text-kb-muted">{props.body}</p>
    </div>
  );
}
