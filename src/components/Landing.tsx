import Icon, { type IconName } from './Icon';

/**
 * The logged-out front page. It reads nothing from the API on purpose: a
 * visitor sees the product before the free-tier API has even woken up.
 */
export default function Landing({ onEnter }: { onEnter: () => void }) {
  return (
    <div className="kb-bg flex min-h-full items-center justify-center px-4 py-10" data-testid="landing">
      <main className="w-full max-w-[52rem]">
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

        <BoardPreview />

        <div className="mt-6 grid gap-3 sm:grid-cols-3">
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

const PREVIEW: {
  title: string;
  dot: string;
  cards: { title: string; tone: string; tag: string }[];
}[] = [
  {
    title: 'Todo',
    dot: 'var(--kb-faint)',
    cards: [
      { title: 'Remote MCP endpoint for agents', tone: 'var(--kb-warn)', tag: 'api' },
      { title: 'Landing page board preview', tone: 'var(--kb-accent)', tag: 'web' },
    ],
  },
  {
    title: 'Doing',
    dot: 'var(--kb-warn)',
    cards: [{ title: 'Per-user agent tokens', tone: 'var(--kb-warn)', tag: 'auth' }],
  },
  {
    title: 'Under Review',
    dot: 'var(--kb-accent)',
    cards: [{ title: 'Clickable links in the journal', tone: 'var(--kb-accent)', tag: 'web' }],
  },
  {
    title: 'Done',
    dot: 'var(--kb-ok)',
    cards: [
      { title: 'Four lists, one journal', tone: 'var(--kb-ok)', tag: 'core' },
      { title: 'Live sync across tabs', tone: 'var(--kb-ok)', tag: 'core' },
    ],
  },
];

/** A still picture of the board, built from the real tokens. Not interactive. */
function BoardPreview() {
  return (
    <div
      role="img"
      aria-label="Preview of a Cardflow board: Todo, Doing, Under Review and Done, with cards in each"
      className="mt-10 rounded-[var(--kb-r-xl)] border kb-border bg-[var(--kb-card)] p-3 shadow-[var(--kb-shadow-sm)]"
    >
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {PREVIEW.map((column) => (
          <div key={column.title} className="rounded-[var(--kb-r-lg)] bg-[var(--kb-sunken)] p-2">
            <div className="flex items-center gap-1.5 px-1 pb-2">
              <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: column.dot }} />
              <span className="truncate text-[11px] font-medium text-kb-label">{column.title}</span>
              <span className="ml-auto font-mono-kb text-[10px] text-kb-faint">
                {column.cards.length}
              </span>
            </div>
            <div className="flex flex-col gap-1.5">
              {column.cards.map((card) => (
                <div
                  key={card.title}
                  className="rounded-[var(--kb-r-sm)] border kb-border bg-[var(--kb-card)] px-2 py-1.5 shadow-[var(--kb-shadow-sm)]"
                >
                  <p className="clamp-2 text-[11px] leading-snug">{card.title}</p>
                  <div className="mt-1 flex items-center gap-1">
                    <span className="h-1 w-1 shrink-0 rounded-full" style={{ background: card.tone }} />
                    <span className="font-mono-kb text-[9.5px] text-kb-faint">{card.tag}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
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
