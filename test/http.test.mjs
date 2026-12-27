/**
 * Integration test of the Host half without a running Harness.
 *
 * `apply()` is called with a stub context that captures the HTTP route and
 * the registered tool, so the real body parsing, loopback fence, op
 * dispatch, and `action` → `op` mapping run exactly as they do in-process.
 * Storage roots come from DSH_HOME, so every operation stays in a temp dir.
 */
import { strict as assert } from 'node:assert';
import { mkdtemp, mkdir, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

const home = await mkdtemp(join(tmpdir(), 'dsh-trash-http-'));
process.env.DSH_HOME = home;

const { apply, ROUTE_PATH } = await import('../index.js');

const PROJECT = '--Users-magi-work--';

async function seedSession(sessionId) {
  const dir = join(home, 'sessions', PROJECT, sessionId);
  await mkdir(dir, { recursive: true });
  await writeFile(join(dir, 'session.v4.jsonl.zstd'), 'x'.repeat(32));
  return dir;
}

function fakeResponse() {
  return {
    status: 0,
    body: '',
    writeHead(status) {
      this.status = status;
    },
    end(body) {
      this.body = body;
    },
  };
}

function fakeRequest(body, { method = 'POST', remoteAddress = '127.0.0.1', origin } = {}) {
  const headers = { host: '127.0.0.1:5123', 'content-type': 'application/json' };
  if (origin !== undefined) headers.origin = origin;
  const text = typeof body === 'string' ? body : JSON.stringify(body ?? {});
  return {
    method,
    headers,
    socket: { remoteAddress },
    async *[Symbol.asyncIterator]() {
      yield Buffer.from(text);
    },
  };
}

test('the plugin registers its route and tool', async () => {
  const routes = [];
  let tool = null;
  const ctx = {
    webServer: {
      register(route) {
        routes.push(route);
        return () => {};
      },
    },
    get(name) {
      return name === 'tools' ? { register(definition) { tool = definition; return () => {}; } } : undefined;
    },
    effect(fn) {
      fn();
      return () => {};
    },
  };

  apply(ctx);

  assert.equal(routes.length, 1);
  assert.equal(routes[0].path, ROUTE_PATH);
  assert.equal(routes[0].kind, 'exact');
  assert.equal(tool.name, 'session_trash');
  assert.ok(tool.parameters.properties.sessionIds, 'the tool exposes the batch parameter');
});

async function callRoute(payload, options) {
  const routes = [];
  const services = (options && options.services) || {};
  const ctx = {
    webServer: { register(route) { routes.push(route); return () => {}; } },
    get(name) {
      return services[name];
    },
    effect(fn) {
      fn();
      return () => {};
    },
  };
  apply(ctx);
  const response = fakeResponse();
  await routes[0].handler(fakeRequest(payload, options), response);
  return { status: response.status, data: JSON.parse(response.body) };
}

test('trash-many removes every removable id and reports the batch totals', async () => {
  const a = await seedSession('session-a');
  const b = await seedSession('session-b');

  const { status, data } = await callRoute({ op: 'trash-many', sessionIds: ['session-a', 'session-b'] });

  assert.equal(status, 200);
  assert.equal(data.ok, true);
  assert.equal(data.trashed, 2);
  assert.equal(data.skipped, 0);
  assert.deepEqual(data.results.map((result) => result.ok), [true, true]);
  assert.equal(existsSync(a), false);
  assert.equal(existsSync(b), false);

  const listed = await callRoute({ op: 'list' });
  assert.equal(listed.data.entries.length, 2);
});

test('trash-many keeps going after one id fails', async () => {
  await seedSession('session-c');
  const { data } = await callRoute({ op: 'trash-many', sessionIds: ['session-missing', 'session-c'] });

  assert.equal(data.ok, true);
  assert.equal(data.trashed, 1);
  assert.equal(data.skipped, 1);
  assert.equal(data.results[0].code, 'E_NOT_FOUND');
  assert.equal(data.results[1].ok, true);
});

test('trash-many rejects an empty selection with its own code', async () => {
  const { status, data } = await callRoute({ op: 'trash-many', sessionIds: [] });
  assert.equal(status, 400);
  assert.equal(data.error.code, 'E_EMPTY_BATCH');
});

test('the route refuses a non-loopback caller', async () => {
  const { status, data } = await callRoute({ op: 'list' }, { remoteAddress: '10.0.0.7' });
  assert.equal(status, 403);
  assert.equal(data.error.code, 'E_FORBIDDEN');
});

test('inspect separates a loaded Session from a running one', async () => {
  const loaded = { get: (id) => (id === 'session-loaded' ? { status: 'idle' } : undefined) };
  const running = { get: (id) => (id === 'session-running' ? { status: 'running' } : undefined) };

  const idle = await callRoute(
    { op: 'inspect', sessionId: 'session-loaded' },
    { services: { sessions: loaded, agents: loaded } },
  );
  assert.equal(idle.status, 200);
  assert.equal(idle.data.live, true, 'a loaded Session still reports live');
  assert.equal(idle.data.running, false, 'but it is not running');

  const busy = await callRoute(
    { op: 'inspect', sessionId: 'session-running' },
    { services: { agents: running } },
  );
  assert.equal(busy.data.live, true);
  assert.equal(busy.data.running, true);
});

test('trash-many skips the Session that is generating a reply', async () => {
  const dir = await seedSession('session-busy');
  const agents = { get: (id) => (id === 'session-busy' ? { status: 'running' } : undefined) };

  const { data } = await callRoute(
    { op: 'trash-many', sessionIds: ['session-busy'] },
    { services: { agents } },
  );

  assert.equal(data.trashed, 0);
  assert.equal(data.skipped, 1);
  assert.equal(data.results[0].code, 'E_RUNNING');
  assert.equal(existsSync(dir), true);
});

test('the agent tool maps action to op and can list and trash', async () => {
  const tools = [];
  const ctx = {
    webServer: { register() { return () => {}; } },
    get(name) {
      return name === 'tools'
        ? {
            register(definition) {
              tools.push(definition);
              return () => {};
            },
          }
        : undefined;
    },
    effect(fn) {
      fn();
      return () => {};
    },
  };
  apply(ctx);
  const tool = tools[0];

  const before = await tool.execute({ action: 'list' });
  assert.equal(before.ok, true, 'action must be translated to op');
  assert.ok(Array.isArray(before.entries));

  await seedSession('session-tool');
  const trashed = await tool.execute({ action: 'trash', sessionId: 'session-tool' });
  assert.equal(trashed.ok, true);
  assert.equal(trashed.entry.sessionId, 'session-tool');
});

/* ------------------------------------------------------------------ groups */

test('groups round-trip through the route: create, assign, rename, delete', async () => {
  const before = await callRoute({ op: 'groups' });
  assert.equal(before.status, 200);
  assert.ok(Array.isArray(before.data.state.groups));

  const created = await callRoute({ op: 'group-create', title: 'Projects' });
  assert.equal(created.status, 200);
  const group = created.data.state.groups[created.data.state.groups.length - 1];
  assert.equal(group.title, 'Projects');

  const assigned = await callRoute({ op: 'assign', sessionId: 'session-grouped', groupId: group.id });
  assert.equal(assigned.status, 200);
  assert.deepEqual(
    assigned.data.state.groups.find((item) => item.id === group.id).sessionIds,
    ['session-grouped'],
  );

  const renamed = await callRoute({ op: 'group-rename', groupId: group.id, title: 'Work' });
  assert.equal(renamed.data.state.groups.find((item) => item.id === group.id).title, 'Work');

  const removed = await callRoute({ op: 'group-delete', groupId: group.id });
  assert.equal(removed.status, 200);
  assert.equal(removed.data.state.groups.some((item) => item.id === group.id), false);
  assert.ok(removed.data.state.ungrouped.includes('session-grouped'), 'members fall back to ungrouped');
});

test('assign refuses an unknown group with its own code', async () => {
  const { status, data } = await callRoute({ op: 'assign', sessionId: 'session-x', groupId: 'g-nope' });
  assert.equal(status, 404);
  assert.equal(data.error.code, 'E_NO_GROUP');
});

test('sessions lists every header with its workspace membership', async () => {
  const registry = {
    list: () => [{ id: 'ws-1', title: 'Project', path: '/tmp/project', sessionIds: ['session-owned'] }],
    archivedSessionIds: ['session-archived'],
    pinnedSessionIds: [],
  };
  const sessionQuery = {
    listSessions: async () => [
      { header: { id: 'session-owned', cwd: '/tmp/project', createdAt: 2 } },
      { header: { id: 'session-loose', cwd: '/tmp/loose', createdAt: 1 } },
      { header: { id: 'session-archived', cwd: '/tmp/project', createdAt: 3 } },
      { header: { id: 'session-child', cwd: '/tmp/project', createdAt: 4, origin: 'subagent' } },
    ],
  };
  const { status, data } = await callRoute(
    { op: 'sessions' },
    { services: { workspaceRegistry: registry, sessionQuery } },
  );
  assert.equal(status, 200);
  const byId = new Map(data.sessions.map((row) => [row.id, row]));
  assert.equal(byId.get('session-owned').workspace.id, 'ws-1');
  assert.equal(byId.get('session-loose').workspace, null);
  assert.equal(byId.get('session-archived').archived, true);
  assert.equal(byId.get('session-child').origin, 'subagent');
  assert.ok(data.state && Array.isArray(data.state.groups), 'the same read carries the group state');
});

/* --------------------------------------------------------------- workspaces */

function fakeRegistry({ workspaces = [], attachError } = {}) {
  const calls = [];
  const byId = new Map();
  for (const workspace of workspaces) byId.set(workspace.id, workspace);
  return {
    calls,
    list: () => workspaces,
    get: (id) => byId.get(id),
    resolveByPath: async (path) => workspaces.find((workspace) => workspace.path === path),
    async create(path) {
      calls.push(['create', path]);
      const made = {
        id: 'ws-new',
        title: 'New',
        path,
        sessionIds: [],
        async attachSession(sessionId) {
          if (attachError) throw new Error(attachError);
          calls.push(['attach', sessionId]);
        },
      };
      byId.set(made.id, made);
      workspaces.push(made);
      return made;
    },
    async delete(id) {
      calls.push(['delete', id]);
      byId.delete(id);
    },
    archivedSessionIds: [],
    pinnedSessionIds: [],
  };
}

const looseQuery = {
  listSessions: async () => [{ header: { id: 'session-loose', cwd: '/tmp/loose' } }],
};

test('workspace-attach creates the workspace its cwd names, then attaches', async () => {
  const registry = fakeRegistry();
  const { status, data } = await callRoute(
    { op: 'workspace-attach', sessionId: 'session-loose' },
    { services: { workspaceRegistry: registry, sessionQuery: looseQuery } },
  );
  assert.equal(status, 200);
  assert.equal(data.created, true);
  assert.equal(data.workspace.path, '/tmp/loose');
  assert.deepEqual(registry.calls, [['create', '/tmp/loose'], ['attach', 'session-loose']]);
});

test('workspace-attach reuses an existing workspace for the same path', async () => {
  const workspace = {
    id: 'ws-1',
    title: 'Loose',
    path: '/tmp/loose',
    sessionIds: [],
    attachSession: async (sessionId) => {},
  };
  const registry = fakeRegistry({ workspaces: [workspace] });
  const { status, data } = await callRoute(
    { op: 'workspace-attach', sessionId: 'session-loose' },
    { services: { workspaceRegistry: registry, sessionQuery: looseQuery } },
  );
  assert.equal(status, 200);
  assert.equal(data.created, false);
  assert.equal(data.workspace.id, 'ws-1');
});

test('workspace-attach refuses a Session that already belongs to a workspace', async () => {
  const registry = {
    list: () => [{ id: 'ws-a', title: 'A', path: '/tmp/a', sessionIds: ['session-loose'] }],
    archivedSessionIds: [],
    pinnedSessionIds: [],
  };
  const { status, data } = await callRoute(
    { op: 'workspace-attach', sessionId: 'session-loose' },
    { services: { workspaceRegistry: registry, sessionQuery: looseQuery } },
  );
  assert.equal(status, 409);
  assert.equal(data.error.code, 'E_ALREADY_ACCOUNTED');
});

test('workspace-attach refuses a Session with no recorded cwd', async () => {
  const registry = fakeRegistry();
  const query = { listSessions: async () => [{ header: { id: 'session-loose' } }] };
  const { status, data } = await callRoute(
    { op: 'workspace-attach', sessionId: 'session-loose' },
    { services: { workspaceRegistry: registry, sessionQuery: query } },
  );
  assert.equal(status, 409);
  assert.equal(data.error.code, 'E_NO_CWD');
});

test('a refused attach deletes the workspace it had just created', async () => {
  const registry = fakeRegistry({ attachError: 'its cwd resolves elsewhere' });
  const { status, data } = await callRoute(
    { op: 'workspace-attach', sessionId: 'session-loose' },
    { services: { workspaceRegistry: registry, sessionQuery: looseQuery } },
  );
  assert.equal(status, 409);
  assert.equal(data.error.code, 'E_ATTACH');
  assert.deepEqual(registry.calls, [['create', '/tmp/loose'], ['delete', 'ws-new']]);
});

test('a conflicting host corpus does not block listing', async () => {
  // The shipped `sessionQuery.listSessions()` validates while it merges: one
  // Session whose in-memory header disagrees with its stored log rejects the
  // whole call. That must not take the plugin's own listing down with it.
  const poison = {
    listSessions() {
      throw new Error('session source headers conflict for session "session-drifted"');
    },
  };
  const persistence = {
    list: async () => [{ header: { id: 'session-stored', cwd: '/w', createdAt: 1 } }],
  };
  const sessions = {
    list: () => [{ header: { id: 'session-live', cwd: '/w', createdAt: 2 } }],
  };

  const { status, data } = await callRoute(
    { op: 'sessions' },
    { services: { sessionQuery: poison, sessionPersistence: persistence, sessions } },
  );

  assert.equal(status, 200);
  assert.deepEqual(
    data.sessions.map((session) => session.id).sort(),
    ['session-live', 'session-stored'],
  );
});

test('a conflicting host corpus does not block a trash operation', async () => {
  const dir = await seedSession('session-to-remove');
  const poison = {
    listSessions() {
      throw new Error('session source headers conflict for session "session-drifted"');
    },
  };
  const persistence = {
    list: async () => [{ header: { id: 'session-to-remove', cwd: '/w', createdAt: 1 } }],
  };

  const { status, data } = await callRoute(
    { op: 'trash', sessionId: 'session-to-remove' },
    { services: { sessionQuery: poison, sessionPersistence: persistence } },
  );

  assert.equal(status, 200, JSON.stringify(data));
  assert.equal(data.ok, true);
  assert.equal(existsSync(dir), false);
});

test('listing resolves 0.4 workspace paths through the environment table', async () => {
  // DSH 0.4 replaces Workspace.path with defaultEnvironmentId + environments.
  const registry = {
    list: () => [{
      id: 'ws-04',
      title: 'Four',
      defaultEnvironmentId: 'env-main',
      sessionIds: ['session-in-ws'],
    }],
    environments: { mainDirectory: (id) => (id === 'env-main' ? '/tmp/four' : undefined) },
    archivedSessionIds: [],
    pinnedSessionIds: [],
  };
  const sessions = {
    list: () => [{ header: { id: 'session-in-ws', cwd: '/tmp/four', createdAt: 1 } }],
  };

  const { status, data } = await callRoute(
    { op: 'sessions' },
    { services: { workspaceRegistry: registry, sessions } },
  );

  assert.equal(status, 200, JSON.stringify(data));
  assert.equal(data.workspaces[0].path, '/tmp/four');
  assert.equal(data.sessions[0].workspace.path, '/tmp/four');
});
