import Icon, { type IconName } from './Icon';

/**
 * The logged-out front page. It reads nothing from the API on purpose: a
 * visitor sees the product before the free-tier API has even woken up.
 */
export default function Landing({ onEnter }: { onEnter: () => void }) {
  return (
    <div className="kb-bg flex min-h-full items-center justify-center px-4 py-10" data-testid="landing">
      <main className="w-full max-w-[46rem]">
        <header className="flex items-center gap-2.5">
          <span className="kb-accent kb-accent-soft grid h-[30px] w-[30px] place-items-center rounded-[10px]">
            <Icon name="columns" size={16} />
          </span>
          <span className="text-[15px] font-medium tracking-[-0.02em]">Cardflow</span>
          <button
            onClick={onEnter}
            data-testid="landing-login"
            className="kb-btn kb-btn-outline ml-auto h-8 px-3 text-[12.5px]"
          >
            Log in
          </button>
        </header>

        <section className="mt-12">
          <p className="font-mono-kb text-[10px] uppercase tracking-[0.16em] text-kb-faint">
            Kanban board · journal per card · agents
          </p>
          <h1 className="mt-2 max-w-[34rem] text-[34px] font-medium leading-[1.1] tracking-[-0.03em] sm:text-[42px]">
            A kanban board with a memory.
          </h1>
          <p className="mt-4 max-w-[38rem] text-[14.5px] leading-[1.65] text-kb-muted">
            Four fixed lists, and every change to a card is appended to that card&rsquo;s journal:
            created, moved, edited, archived. The same journal records what an AI agent does when it
            claims a card over the MCP server. Agents move cards and prepare pull requests. A human
            merges.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button onClick={onEnter} className="kb-btn kb-btn-primary h-9 px-3.5 text-[13px]">
              Open the board
              <Icon name="enter" size={14} />
            </button>
            <span className="text-[11.5px] text-kb-faint">Free account, private board.</span>
          </div>
        </section>

        <div className="mt-12 grid gap-3 sm:grid-cols-3">
          <Feature
            tone="accent"
            icon="columns"
            title="Four lists"
            body="Todo, Doing, Under Review, Done. Drag cards across them; rename or reorder, but the four stay."
          />
          <Feature
            tone="ok"
            icon="note"
            title="A journal per card"
            body="Every change appends an event. Open a card for its history, or press J for the feed across the whole board."
          />
          <Feature
            tone="warn"
            icon="sparkle"
            title="Agents that work it"
            body="An agent claims a card over MCP, moves it to review and journals the run. It cannot mark work Done."
          />
        </div>

        <footer className="mt-12 flex flex-wrap items-center gap-x-3 gap-y-1 border-t kb-border pt-4 text-[11px] text-kb-faint">
          <span className="font-mono-kb">React · Express · Prisma · Postgres · MCP</span>
          <span>Humans merge. Agents prepare.</span>
        </footer>
      </main>
    </div>
  );
}

const TONE: Record<'accent' | 'ok' | 'warn', { bg: string; fg: string }> = {
  accent: { bg: 'var(--kb-accent-soft)', fg: 'var(--kb-accent)' },
  ok: { bg: 'var(--kb-ok-soft)', fg: 'var(--kb-ok)' },
  warn: { bg: 'var(--kb-warn-soft)', fg: 'var(--kb-warn)' },
};

function Feature(props: { tone: 'accent' | 'ok' | 'warn'; icon: IconName; title: string; body: string }) {
  const tone = TONE[props.tone];
  return (
    <div className="rounded-[var(--kb-r-lg)] px-4 py-3.5" style={{ background: tone.bg }}>
      <span style={{ color: tone.fg }}>
        <Icon name={props.icon} size={15} />
      </span>
      <h2 className="mt-2 text-[13px] font-medium">{props.title}</h2>
      <p className="mt-1 text-[12px] leading-relaxed text-kb-muted">{props.body}</p>
    </div>
  );
}
