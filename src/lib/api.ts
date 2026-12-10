import type {
  AgentState,
  BoardState,
  ColumnKind,
  Priority,
  Project,
  RunStatus,
  TaskRun,
} from '../types';


/**
 * API origin. A production build calls its own origin: vercel.json rewrites
 * /api/* to the Render API, so the auth cookies are first-party. Cross-site
 * cookies are dropped by default in Brave and Safari, which logged people out
 * on every load. VITE_API_URL is only needed for a host with no proxy.
 */
const configured = (import.meta.env.VITE_API_URL as string | undefined)?.trim();

export const API_BASE = (configured || (import.meta.env.PROD ? '' : 'http://localhost:4000')).replace(
  /\/$/,
  '',
);

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

interface ServerRun {
  id: string;
  status: string;
  runner: string;
  model: string | null;
  branch: string | null;
  worktree: string | null;
  prUrl: string | null;
  prNumber: number | null;
  startedAt: string;
  heartbeatAt: string;
  finishedAt: string | null;
  elapsedMs: number | null;
  error: string | null;
}

interface ServerBoard {
  columns: { id: string; title: string; kind: string }[];
  tasks: {
    id: string;
    columnId: string;
    title: string;
    description: string;
    priority: string;
    dueDate: string | null;
    tags: string[];
    archived: boolean;
    projectKey: string;
    agentState: string;
    gitEnabled: boolean;
    branch: string | null;
    lastCommit: string | null;
    run: ServerRun | null;
    createdAt: string;
    updatedAt: string;
  }[];
}

interface BoardResponse {
  board: ServerBoard;
}

interface SessionResponse extends BoardResponse {
  user: { email: string };
}

export type EventType =
  | 'created'
  | 'updated'
  | 'moved'
  | 'archived'
  | 'unarchived'
  | 'note'
  | 'deleted'
  | 'agent-started'
  | 'agent-review'
  | 'agent-completed'
  | 'git-commit';

export interface JournalEvent {
  id: string;
  taskId: string;
  taskTitle: string;
  type: EventType;
  summary: string;
  detail: string | null;
  fromColumn: string | null;
  toColumn: string | null;
  createdAt: string;
}

const PRIORITIES: Priority[] = ['low', 'medium', 'high'];
const COLUMN_KINDS: ColumnKind[] = ['todo', 'active', 'review', 'done'];
const AGENT_STATES: AgentState[] = ['idle', 'running', 'under-review', 'completed'];
const RUN_STATUSES: RunStatus[] = [
  'claimed',
  'running',
  'review',
  'completed',
  'failed',
  'abandoned',
];

function parseRun(run: ServerRun): TaskRun {
  return {
    id: run.id,
    status: (RUN_STATUSES.includes(run.status as RunStatus)
      ? run.status
      : 'running') as RunStatus,
    runner: typeof run.runner === 'string' && run.runner ? run.runner : 'agent',
    model: typeof run.model === 'string' ? run.model : null,
    branch: typeof run.branch === 'string' ? run.branch : null,
    worktree: typeof run.worktree === 'string' ? run.worktree : null,
    prUrl: typeof run.prUrl === 'string' ? run.prUrl : null,
    prNumber: typeof run.prNumber === 'number' ? run.prNumber : null,
    startedAt: toMillis(run.startedAt),
    heartbeatAt: toMillis(run.heartbeatAt),
    finishedAt: run.finishedAt ? toMillis(run.finishedAt) : null,
    elapsedMs: typeof run.elapsedMs === 'number' ? run.elapsedMs : null,
    error: typeof run.error === 'string' ? run.error : null,
  };
}

const toMillis = (iso: string | undefined): number => {
  const n = iso ? Date.parse(iso) : NaN;
  return Number.isNaN(n) ? Date.now() : n;
};

export function fromServer(b: ServerBoard): BoardState {
  return {
    columns: b.columns.map((c) => ({
      id: c.id,
      title: c.title,
      kind: (COLUMN_KINDS.includes(c.kind as ColumnKind) ? c.kind : 'active') as ColumnKind,
      createdAt: 0,
    })),
    tasks: b.tasks.map((t) => ({
      id: t.id,
      columnId: t.columnId,
      title: t.title,
      description: t.description,
      priority: (PRIORITIES.includes(t.priority as Priority) ? t.priority : 'medium') as Priority,
      dueDate: t.dueDate,
      tags: t.tags,
      archived: t.archived,
      projectKey: typeof t.projectKey === 'string' ? t.projectKey : '',
      agentState: (AGENT_STATES.includes(t.agentState as AgentState)
        ? t.agentState
        : 'idle') as AgentState,
      gitEnabled: t.gitEnabled === true,
      branch: typeof t.branch === 'string' ? t.branch : null,
      lastCommit: typeof t.lastCommit === 'string' ? t.lastCommit : null,
      run: t.run ? parseRun(t.run) : null,
      createdAt: toMillis(t.createdAt),
      updatedAt: toMillis(t.updatedAt),
    })),
  };
}

async function raw(path: string, init?: RequestInit): Promise<Response> {
  return fetch(`${API_BASE}${path}`, {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    ...init,
  });
}

/**
 * Endpoints where a 401 is a final answer, not an expired access token.
 *
 * `/api/auth/me` must NOT be listed here: it is the session bootstrap call, so
 * excluding it meant an expired 15-minute access token threw the user back to
 * the login screen on every page load, even though the 30-day refresh cookie
 * was still valid. Login/register fail on bad credentials and password fails on
 * a wrong current password, so retrying those would only mask the real error.
 */
const NO_RETRY_ON_401 = new Set([
  '/api/auth/refresh',
  '/api/auth/login',
  '/api/auth/register',
  '/api/auth/password',
]);

let refreshInFlight: Promise<boolean> | null = null;

/**
 * One refresh at a time, shared by every caller that hits a 401.
 *
 * The server rotates the refresh token on use, so two refreshes sent in parallel
 * race: the second presents the token the first just consumed and is rejected.
 * The app fires a mutation and `refreshJournal()` together, so that race is
 * reachable on ordinary edits. Coalescing keeps it to a single rotation.
 */
function refreshOnce(): Promise<boolean> {
  refreshInFlight ??= raw('/api/auth/refresh', { method: 'POST' })
    .then((r) => r.ok)
    .catch(() => false)
    .finally(() => {
      refreshInFlight = null;
    });
  return refreshInFlight;
}

/**
 * Refresh the session outside the 401-retry path.
 *
 * The SSE stream reconnects with whatever cookies the browser has; once the
 * 15-minute access cookie has expired those reconnects get a 401 that
 * `EventSource` cannot retry its way out of. live.ts calls this on error so a
 * stale cookie becomes a fresh one before the next attempt.
 */
export function refreshSession(): Promise<boolean> {
  return refreshOnce();
}

async function req<T>(path: string, init?: RequestInit): Promise<T> {
  let res = await raw(path, init);
  if (res.status === 401 && !NO_RETRY_ON_401.has(path) && (await refreshOnce())) {
    res = await raw(path, init);
  }
  if (!res.ok) {
    let msg = `request failed (${res.status})`;
    try {
      const body = (await res.json()) as { error?: unknown };
      if (typeof body.error === 'string') msg = body.error;
    } catch {
      // keep default
    }
    throw new ApiError(res.status, msg);
  }
  return (await res.json()) as T;
}

function body(data: unknown): RequestInit {
  return { method: 'POST', body: JSON.stringify(data) };
}

export const api = {
  me(): Promise<SessionResponse> {
    return req<SessionResponse>('/api/auth/me');
  },
  register(email: string, password: string): Promise<SessionResponse> {
    return req<SessionResponse>('/api/auth/register', body({ email, password }));
  },
  login(email: string, password: string): Promise<SessionResponse> {
    return req<SessionResponse>('/api/auth/login', body({ email, password }));
  },
  async logout(): Promise<void> {
    try {
      await req<{ ok: boolean }>('/api/auth/logout', { method: 'POST' });
    } catch {
      // still logged out locally
    }
  },
  changePassword(current: string, next: string): Promise<{ ok: boolean; relogin?: boolean }> {
    return req('/api/auth/password', body({ current, next }));
  },

  async getBoard(): Promise<BoardState> {
    return fromServer((await req<BoardResponse>('/api/board')).board);
  },
  async renameColumn(id: string, title: string): Promise<BoardState> {
    return fromServer(
      (await req<BoardResponse>(`/api/board/columns/${id}`, { method: 'PATCH', body: JSON.stringify({ title }) })).board,
    );
  },
  /** Persist list order. `order` must list every list id exactly once. */
  async reorderColumns(order: string[]): Promise<BoardState> {
    return fromServer(
      (
        await req<BoardResponse>('/api/board/columns/order', {
          method: 'PATCH',
          body: JSON.stringify({ order }),
        })
      ).board,
    );
  },

  async createTask(input: {
    columnId: string;
    title: string;
    description: string;
    priority: Priority;
    dueDate: string;
    tags: string[];
    projectKey?: string;
    gitEnabled?: boolean;
  }): Promise<BoardState> {
    return fromServer((await req<BoardResponse>('/api/board/tasks', body(input))).board);
  },
  async updateTask(
    id: string,
    patch: Partial<{
      title: string;
      description: string;
      priority: Priority;
      dueDate: string | null;
      tags: string[];
      archived: boolean;
      columnId: string;
      projectKey: string;
      gitEnabled: boolean;
      branch: string | null;
      lastCommit: string | null;
    }>,
  ): Promise<BoardState> {
    return fromServer(
      (await req<BoardResponse>(`/api/board/tasks/${id}`, { method: 'PATCH', body: JSON.stringify(patch) })).board,
    );
  },
  async moveTask(id: string, columnId: string, position: number): Promise<BoardState> {
    return fromServer(
      (await req<BoardResponse>(`/api/board/tasks/${id}/move`, body({ columnId, position }))).board,
    );
  },
  async deleteTask(id: string): Promise<BoardState> {
    return fromServer((await req<BoardResponse>(`/api/board/tasks/${id}`, { method: 'DELETE' })).board);
  },
  async releaseTask(id: string): Promise<BoardState> {
    return fromServer(
      (await req<BoardResponse>(`/api/board/tasks/${id}/release`, body({}))).board,
    );
  },

  async projects(): Promise<Project[]> {
    return (await req<{ projects: Project[] }>('/api/board/projects')).projects;
  },
  async createProject(input: { key: string; name?: string; rootPath: string }): Promise<Project> {
    return (await req<{ project: Project }>('/api/board/projects', body(input))).project;
  },
  async updateProject(
    id: string,
    patch: { name?: string; rootPath?: string },
  ): Promise<Project> {
    return (
      await req<{ project: Project }>(`/api/board/projects/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      })
    ).project;
  },
  async deleteProject(id: string): Promise<void> {
    await req<{ ok: boolean }>(`/api/board/projects/${id}`, { method: 'DELETE' });
  },

  async replaceBoard(board: BoardState, events: JournalEvent[] = []): Promise<BoardState> {
    return fromServer(
      (await req<BoardResponse>('/api/board/replace', body({ board, events }))).board,
    );
  },
  async clearBoard(): Promise<BoardState> {
    return fromServer((await req<BoardResponse>('/api/board', { method: 'DELETE' })).board);
  },
  async resetBoard(): Promise<BoardState> {
    return fromServer((await req<BoardResponse>('/api/board/reset', body({}))).board);
  },

  /** Entry counts per task plus the cross-task feed, in one round trip. */
  async journal(limit = 150): Promise<{ counts: Record<string, number>; events: JournalEvent[] }> {
    return req<{ counts: Record<string, number>; events: JournalEvent[] }>(
      `/api/board/journal?limit=${limit}`,
    );
  },
  async timeline(taskId: string): Promise<JournalEvent[]> {
    return (await req<{ events: JournalEvent[] }>(`/api/board/tasks/${taskId}/timeline`)).events;
  },
  async addNote(taskId: string, note: string): Promise<JournalEvent> {
    return (await req<{ event: JournalEvent }>(`/api/board/tasks/${taskId}/notes`, body({ note })))
      .event;
  },
  async deleteJournalEvent(id: string): Promise<void> {
    await req<{ ok: boolean }>(`/api/board/journal/${id}`, { method: 'DELETE' });
  },
  async pruneJournal(filter: { before?: string; taskId?: string; type?: string }): Promise<number> {
    const q = new URLSearchParams();
    if (filter.before) q.set('before', filter.before);
    if (filter.taskId) q.set('taskId', filter.taskId);
    if (filter.type) q.set('type', filter.type);
    const res = await req<{ deleted: number }>(`/api/board/journal?${q.toString()}`, {
      method: 'DELETE',
    });
    return res.deleted;
  },
};
