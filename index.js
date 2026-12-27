/**
 * dsh-session-bin — Host half.
 *
 * Exposes one operation set (list / trash / restore / purge / empty) through
 * two callers: the browser UI's loopback HTTP route and the agent's
 * `session_trash` tool. Both call the same core functions.
 */
import {
  assertSessionId,
  emptyTrash,
  listEntries,
  purgeEntry,
  resolveRoots,
  restoreEntry,
  trashBatch,
  trashSession,
  TrashError,
} from './core.js';
import {
  assignSession,
  createGroup,
  deleteGroup,
  moveGroup,
  mutateState,
  pruneSessions,
  readState,
  renameGroup,
} from './groups.js';

export const inject = ['webServer'];

export const ROUTE_PATH = '/api/session-trash';
const MAX_BODY_BYTES = 64 * 1024;

function readService(ctx, name) {
  try {
    return ctx.get(name);
  } catch {
    return undefined;
  }
}

/**
 * 0.4 把工作区路径搬进了环境表，Workspace 上不再有 path；
 * 0.2/0.3 仍直接给 path，两条路都留着。
 */
export function mainDirectoryOf(reg, workspace) {
  if (!workspace) return undefined;
  if (typeof workspace.path === 'string' && workspace.path.length > 0) return workspace.path;
  const environments = reg && reg.environments;
  if (environments && typeof environments.mainDirectory === 'function' && workspace.defaultEnvironmentId) {
    try {
      return environments.mainDirectory(workspace.defaultEnvironmentId);
    } catch {
      return undefined;
    }
  }
  return undefined;
}

function makeDeps(ctx) {
  const registry = () => readService(ctx, 'workspaceRegistry');

  /**
   * Every Session header this Host can see, assembled without asking one
   * all-or-nothing service.
   *
   * `sessionQuery.listSessions()` is the tidy source, but it validates while it
   * merges: one Session whose in-memory header disagrees with its stored log
   * makes the WHOLE call reject with `SESSION_QUERY_SOURCE_CONFLICT`, which
   * would take down listing, grouping, and every trash operation even though
   * the Session being removed is untouched. One drifted row must not be able to
   * block the others, so the two halves are read directly: the live registry
   * and the persistence listing. Both are cheap and neither validates across
   * Sessions. The strict corpus stays as the last resort for a Host that
   * exposes nothing else.
   */
  const headers = async () => {
    const seen = new Map();
    const push = (header) => {
      if (!header || typeof header.id !== 'string' || seen.has(header.id)) return;
      seen.set(header.id, header);
    };

    const sessions = readService(ctx, 'sessions');
    if (sessions && typeof sessions.list === 'function') {
      try {
        for (const session of sessions.list()) push(session && session.header);
      } catch {
        /* an unreadable live registry still leaves the stored half */
      }
    }

    const persistence = readService(ctx, 'sessionPersistence');
    if (persistence && typeof persistence.list === 'function') {
      try {
        for (const snapshot of await persistence.list()) push(snapshot && snapshot.header);
      } catch {
        /* an unreadable store still leaves the live half */
      }
    }

    if (seen.size === 0) {
      const query = readService(ctx, 'sessionQuery');
      if (query && typeof query.listSessions === 'function') {
        try {
          for (const record of await query.listSessions()) push(record && record.header);
        } catch (error) {
          let logger;
          try {
            logger = ctx.logger;
          } catch {
            logger = undefined;
          }
          if (logger && typeof logger.warn === 'function') {
            logger.warn(`session-bin: header listing failed: ${error instanceof Error ? error.message : String(error)}`);
          }
        }
      }
    }

    return [...seen.values()];
  };

  const workspaceFor = (sessionId) => {
    const reg = registry();
    if (!reg) return undefined;
    for (const workspace of reg.list()) {
      if (Array.isArray(workspace.sessionIds) && workspace.sessionIds.includes(sessionId)) return workspace;
    }
    return undefined;
  };

  const archivedIds = () => {
    const reg = registry();
    const ids = reg ? reg.archivedSessionIds : [];
    return Array.isArray(ids) ? ids : [];
  };

  const pinnedIds = () => {
    const reg = registry();
    const ids = reg ? reg.pinnedSessionIds : [];
    return Array.isArray(ids) ? ids : [];
  };

  return {
    async isLive(sessionId) {
      const live = readService(ctx, 'sessions')?.get(sessionId);
      if (live) return true;
      return Boolean(readService(ctx, 'agents')?.get(sessionId));
    },
    /**
     * A turn is generating right now. DSH keeps a Session "live" (loaded) long
     * after you switch away, so liveness alone cannot decide whether its log can
     * move — only an in-flight turn can.
     */
    async isRunning(sessionId) {
      const agent = readService(ctx, 'agents')?.get(sessionId);
      return agent?.status === 'running';
    },
    allHeaders: headers,
    workspaceFor,
    workspaceById(sessionId) {
      const reg = registry();
      return reg && typeof reg.get === 'function' ? reg.get(sessionId) : undefined;
    },
    async detach(workspaceId, sessionId) {
      const workspace = this.workspaceById(workspaceId);
      if (!workspace) return;
      if (typeof workspace.detachSession !== 'function') {
        throw new Error('workspace registry does not expose detachSession');
      }
      await workspace.detachSession(sessionId);
    },
    async attach(workspaceId, sessionId) {
      const workspace = this.workspaceById(workspaceId);
      if (!workspace) throw new Error(`unknown workspace ${workspaceId}`);
      if (typeof workspace.attachSession !== 'function') {
        throw new Error('workspace registry does not expose attachSession');
      }
      await workspace.attachSession(sessionId);
    },
    async insertBefore(workspaceId, sessionId, beforeSessionId) {
      const workspace = this.workspaceById(workspaceId);
      if (!workspace || typeof workspace.insertSessionBefore !== 'function') return;
      await workspace.insertSessionBefore(sessionId, beforeSessionId ?? undefined);
    },
    /**
     * Titles for a batch of Sessions, folded by the Host's own snapshot reader.
     * Titles are cosmetic here: a Host without the batch reader still lists every
     * Session, only without a name.
     */
    async titles(sessionIds) {
      const folded = new Map();
      const query = readService(ctx, 'sessionQuery');
      if (!query || typeof query.readTitleSnapshots !== 'function' || sessionIds.length === 0) return folded;
      try {
        const results = await query.readTitleSnapshots(sessionIds);
        for (const result of Array.isArray(results) ? results : []) {
          if (!result || result.status !== 'fulfilled') continue;
          const value = result.value && result.value.title;
          const title = value && typeof value.title === 'string' ? value.title.trim() : '';
          if (title.length > 0) folded.set(result.sessionId, title);
        }
      } catch {
        /* cosmetic only */
      }
      return folded;
    },
    listWorkspaces() {
      const reg = registry();
      return reg && typeof reg.list === 'function' ? reg.list() : [];
    },
    mainDirectory(workspace) {
      return mainDirectoryOf(registry(), workspace);
    },
    async resolveWorkspaceByPath(path) {
      const reg = registry();
      if (!reg || typeof reg.resolveByPath !== 'function') return undefined;
      try {
        return await reg.resolveByPath(path);
      } catch {
        return undefined;
      }
    },
    async createWorkspace(path) {
      const reg = registry();
      if (!reg || typeof reg.create !== 'function') {
        throw new TrashError('E_NO_REGISTRY', '当前 Harness 没有工作区注册表，无法保存到工作空间。', 409);
      }
      return await reg.create(path);
    },
    async deleteWorkspace(workspaceId) {
      const reg = registry();
      if (!reg || typeof reg.delete !== 'function') return;
      await reg.delete(workspaceId);
    },
    archivedIds,
    pinnedIds,
    /**
     * Hide the Session's row without touching its Workspace accounting slot.
     * This is the removal-hiding primitive: `detachSession` would strip the slot
     * and leave the still-live row orphaned into "未分组".
     */
    async archive(sessionId) {
      const reg = registry();
      // No registry means no Workspace surface to hide the row on; the log can
      // still move, so this degrades instead of blocking the removal.
      if (!reg || typeof reg.archiveSession !== 'function') return;
      await reg.archiveSession(sessionId);
    },
    async unarchive(sessionId) {
      const reg = registry();
      if (reg && archivedIds().includes(sessionId)) await reg.unarchiveSession(sessionId);
    },
    async pin(sessionId) {
      const reg = registry();
      if (reg) await reg.pinSession(sessionId);
    },
    async readTitle(sessionId) {
      const query = readService(ctx, 'sessionQuery');
      if (!query || typeof query.readTitle !== 'function') return undefined;
      return await query.readTitle(sessionId);
    },
  };
}

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'referrer-policy': 'no-referrer',
  });
  res.end(body);
}

/** Loopback + same-origin fence, the same posture the shipped loopback routes use. */
function isLoopbackRequest(request) {
  const address = request.socket?.remoteAddress;
  if (address !== '127.0.0.1' && address !== '::1' && address !== '::ffff:127.0.0.1') return false;
  const host = request.headers.host;
  if (typeof host !== 'string') return false;
  let hostUrl;
  try {
    hostUrl = new URL(`http://${host}`);
  } catch {
    return false;
  }
  if (hostUrl.hostname !== '127.0.0.1' && hostUrl.hostname !== 'localhost' && hostUrl.hostname !== '[::1]') return false;
  if (request.headers['sec-fetch-site'] === 'cross-site') return false;
  const origin = request.headers.origin;
  if (origin === undefined) return true;
  try {
    return new URL(origin).host === hostUrl.host;
  } catch {
    return false;
  }
}

async function readJsonBody(request) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) return undefined;
    chunks.push(chunk);
  }
  try {
    const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : undefined;
  } catch {
    return undefined;
  }
}

/** One read for the management panel: every Session with its group-relevant facts. */
async function listSessions({ roots, deps }) {
  const headers = (await deps.allHeaders()).filter((header) => header && typeof header.id === 'string');
  const workspaces = deps.listWorkspaces();
  const owner = new Map();
  for (const workspace of workspaces) {
    for (const id of Array.isArray(workspace.sessionIds) ? workspace.sessionIds : []) {
      if (!owner.has(id)) {
        owner.set(id, { id: workspace.id, title: workspace.title, path: deps.mainDirectory(workspace) });
      }
    }
  }
  const archived = new Set(deps.archivedIds());
  const pinned = new Set(deps.pinnedIds());
  const titles = await deps.titles(headers.map((header) => header.id));
  const sessions = [];
  for (const header of headers) {
    sessions.push({
      id: header.id,
      title: titles.get(header.id) ?? null,
      cwd: header.cwd ?? null,
      createdAt: header.createdAt ?? null,
      origin: header.origin ?? null,
      parentSession: header.parentSession ?? null,
      workspace: owner.get(header.id) ?? null,
      archived: archived.has(header.id),
      pinned: pinned.has(header.id),
      running: await deps.isRunning(header.id),
    });
  }
  return {
    sessions,
    workspaces: workspaces.map((workspace) => ({
      id: workspace.id,
      title: workspace.title,
      path: deps.mainDirectory(workspace),
      sessionIds: Array.isArray(workspace.sessionIds) ? [...workspace.sessionIds] : [],
    })),
    state: await readState(roots),
  };
}

/**
 * Account a loose Session inside a Workspace.
 *
 * Resolve the Session's cwd to a Workspace (creating it when needed) and attach
 * it there. A Session already accounted by another Workspace is refused rather
 * than moved across Workspaces.
 */
async function attachToWorkspace({ sessionId, deps }) {
  assertSessionId(sessionId);
  const owner = deps.workspaceFor(sessionId);
  if (owner) {
    throw new TrashError(
      'E_ALREADY_ACCOUNTED',
      `这个会话已经属于工作区「${owner.title || deps.mainDirectory(owner) || owner.id}」。`
        + 'DeepSeek Harness 不允许跨工作区搬会话，所以这里不提供移到另一个工作区。',
      409,
      { workspaceId: owner.id },
    );
  }
  if (deps.archivedIds().includes(sessionId)) {
    throw new TrashError('E_ARCHIVED', '这个会话还在回收站（已归档）里，先恢复它再保存到工作空间。', 409);
  }
  const header = (await deps.allHeaders()).find((item) => item && item.id === sessionId);
  const cwd = header && typeof header.cwd === 'string' ? header.cwd.trim() : '';
  if (cwd.length === 0) {
    throw new TrashError('E_NO_CWD', '读不到这个会话的工作目录，无法判断它该进哪个工作空间。', 409);
  }
  let workspace = await deps.resolveWorkspaceByPath(cwd);
  const created = workspace === undefined;
  if (created) workspace = await deps.createWorkspace(cwd);
  try {
    await deps.attach(workspace.id, sessionId);
  } catch (error) {
    // A Workspace created for this attempt must not linger when the attach is
    // refused, otherwise a failed click leaves an empty group behind.
    if (created) {
      try {
        await deps.deleteWorkspace(workspace.id);
      } catch {
        /* best effort */
      }
    }
    const message = error instanceof Error ? error.message : String(error);
    throw new TrashError('E_ATTACH', `保存到工作空间失败：${message}`, 409);
  }
  return {
    workspace: { id: workspace.id, title: workspace.title, path: deps.mainDirectory(workspace) },
    created,
  };
}

function createOperations(ctx) {
  const deps = makeDeps(ctx);
  const roots = resolveRoots();

  return async function run(request) {
    switch (request.op) {
      case 'list':
        return { entries: await listEntries(roots) };
      case 'sessions':
        return await listSessions({ roots, deps });
      case 'groups':
        return { state: await readState(roots) };
      case 'group-create':
        return { state: await mutateState(roots, (state) => createGroup(state, request.title)) };
      case 'group-rename':
        return { state: await mutateState(roots, (state) => renameGroup(state, request.groupId, request.title)) };
      case 'group-delete':
        return { state: await mutateState(roots, (state) => deleteGroup(state, request.groupId)) };
      case 'group-move':
        return {
          state: await mutateState(roots, (state) => moveGroup(state, request.groupId, request.beforeGroupId ?? null)),
        };
      case 'assign':
        return {
          state: await mutateState(
            roots,
            (state) => assignSession(state, request.sessionId, request.groupId ?? null, request.beforeSessionId),
          ),
        };
      case 'workspace-attach':
        return await attachToWorkspace({ sessionId: request.sessionId, deps });
      case 'trash':
        return await trashSession({
          sessionId: request.sessionId,
          title: request.title,
          workspaceId: request.workspaceId,
          roots,
          deps,
        });
      case 'trash-many':
        return await trashBatch({
          sessionIds: Array.isArray(request.sessionIds) ? request.sessionIds : request.ids,
          roots,
          deps,
        });
      case 'inspect':
        return {
          sessionId: request.sessionId,
          live: await deps.isLive(request.sessionId),
          running: await deps.isRunning(request.sessionId),
        };
      case 'restore':
        return await restoreEntry({ entryId: request.entryId, roots, deps });
      case 'purge': {
        // Read the entry first: purging is final, and a purged Session must not
        // keep a dangling membership (its id would never come back).
        const entries = await listEntries(roots);
        const entry = entries.find((candidate) => candidate.id === request.entryId);
        const result = await purgeEntry({ entryId: request.entryId, roots });
        if (entry && entry.sessionId) {
          await mutateState(roots, (state) => pruneSessions(state, [entry.sessionId]));
        }
        return result;
      }
      case 'empty': {
        const entries = await listEntries(roots);
        const result = await emptyTrash({ roots });
        const ids = entries.map((entry) => entry.sessionId).filter(Boolean);
        if (ids.length > 0) await mutateState(roots, (state) => pruneSessions(state, ids));
        return result;
      }
      default:
        throw new TrashError('E_BAD_OP', `unknown operation: ${JSON.stringify(request.op)}`, 400);
    }
  };
}

function makeHandler(ctx) {
  const run = createOperations(ctx);

  return async function handle(request, response) {
    if (!isLoopbackRequest(request)) {
      sendJson(response, 403, { ok: false, error: { code: 'E_FORBIDDEN', message: 'loopback only' } });
      return;
    }

    let body;
    if (request.method === 'GET') {
      body = { op: 'list' };
    } else if (request.method === 'POST') {
      body = await readJsonBody(request);
      if (!body) {
        sendJson(response, 400, { ok: false, error: { code: 'E_BAD_BODY', message: 'invalid JSON body' } });
        return;
      }
    } else {
      sendJson(response, 405, { ok: false, error: { code: 'E_METHOD', message: `method not allowed: ${request.method}` } });
      return;
    }

    try {
      const value = await run(body);
      sendJson(response, 200, { ok: true, ...value });
    } catch (error) {
      if (error instanceof TrashError) {
        sendJson(response, error.status, {
          ok: false,
          error: { code: error.code, message: error.message, details: error.details },
        });
        return;
      }
      const message = error instanceof Error ? error.message : String(error);
      sendJson(response, 500, { ok: false, error: { code: 'E_INTERNAL', message } });
    }
  };
}

const TOOL_OUTPUT = {
  schema: { type: 'object', additionalProperties: true, properties: {} },
  render(_args, value) {
    const text = typeof value === 'string' ? value : JSON.stringify(value, null, 2);
    return [{ type: 'text', text }];
  },
};

function createTool(ctx) {
  const run = createOperations(ctx);
  return {
    name: 'session_trash',
    description:
      'Physically remove Session logs from this machine, or manage the recycle bin that makes removal undoable. '
      + 'action=trash moves one Session directory (plus its subagent child Sessions) out of ~/.dsh/sessions into ~/.dsh/session-trash '
      + 'and hides the Session from its workspace list; action=trash with sessionIds (or many single calls) removes several; '
      + 'action=restore puts one back; action=purge permanently deletes one trash entry; '
      + 'action=empty permanently deletes the whole recycle bin; action=list shows what is in the bin. '
      + 'A Session that is generating a reply right now is refused (stop it first); a Session merely still loaded in the app is allowed. '
      + 'A batch reports each id separately. '
      + 'Prefer action=trash: it is reversible. Never claim a deletion succeeded unless the tool result says ok.',
    parameters: {
      type: 'object',
      properties: {
        action: {
          type: 'string',
          enum: ['list', 'trash', 'restore', 'purge', 'empty'],
          description: 'Operation to perform.',
        },
        sessionId: {
          type: 'string',
          description: 'Target Session id for action=trash (e.g. session-<uuid>).',
        },
        sessionIds: {
          type: 'array',
          items: { type: 'string' },
          description: 'Several Session ids for action=trash, removed one by one with a per-id result (max 200).',
        },
        entryId: {
          type: 'string',
          description: 'Recycle-bin entry id for action=restore or action=purge (from action=list).',
        },
        title: {
          type: 'string',
          description: 'Optional display title recorded with the trash entry (cosmetic).',
        },
        workspaceId: {
          type: 'string',
          description: 'Optional workspace id; omitted, the owning workspace is detected automatically.',
        },
      },
      required: ['action'],
      additionalProperties: false,
    },
    output: TOOL_OUTPUT,
    async execute(args) {
      const input = args && typeof args === 'object' ? { ...args } : {};
      // The tool speaks `action`; the operation table speaks `op`.
      if (typeof input.op !== 'string' && typeof input.action === 'string') input.op = input.action;
      try {
        const value = await run(input);
        return { ok: true, ...value };
      } catch (error) {
        if (error instanceof TrashError) {
          return { ok: false, error: { code: error.code, message: error.message } };
        }
        return { ok: false, error: { code: 'E_INTERNAL', message: error instanceof Error ? error.message : String(error) } };
      }
    },
  };
}

export function apply(ctx) {
  ctx.effect(
    () => ctx.webServer.register({ kind: 'exact', path: ROUTE_PATH, handler: makeHandler(ctx) }),
    'session-trash: http route',
  );

  const tools = readService(ctx, 'tools');
  if (tools && typeof tools.register === 'function') {
    ctx.effect(() => tools.register(createTool(ctx)), 'session-trash: session_trash tool');
  }
}
