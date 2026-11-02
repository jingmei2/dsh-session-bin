/**
 * dsh-session-bin — custom Session groups (the "分组" layer).
 *
 * DSH itself can only group Sessions by Workspace: a Workspace owns a directory
 * and `attachSession` refuses a Session whose cwd differs. Custom groups are
 * therefore a plugin-owned overlay: an ordered list of groups, each holding an
 * ordered list of Session ids, stored in one JSON file next to the recycle bin.
 *
 * Everything here is a pure state transform plus one serialized file pair
 * (read / mutate) so two browser windows cannot interleave a read-modify-write.
 * Group membership is deliberately independent of the trash: a Session moved to
 * the bin keeps its group, so restoring it lands back where it was.
 */
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { TrashError } from './core.js';

/** Format version written into the file; bump on an incompatible reshape. */
export const GROUPS_VERSION = 1;
export const GROUPS_FILE = 'groups.json';
export const MAX_GROUPS = 100;
export const MAX_TITLE = 60;
export const MAX_MEMBERS = 5000;
export const MAX_SESSION_ID = 200;

/** Group ids are generated here, never taken from a request. */
const GROUP_ID = /^g-[a-z0-9]{4,32}$/;

/** Stable accent per group, assigned round-robin at creation. */
export const PALETTE = ['#4c8dff', '#2fb37a', '#e0a028', '#9b6cf0', '#e5626f', '#2aa8b8'];

/** @param {{home: string}} roots @returns {string} the state file path. */
export function resolveGroupsFile(roots) {
  return join(roots.home, 'session-bin', GROUPS_FILE);
}

/** @returns {{version: number, groups: Array<object>, ungrouped: string[]}} an empty state. */
export function emptyState() {
  return { version: GROUPS_VERSION, groups: [], ungrouped: [] };
}

// Same shape the Host accepts for a Session id: a path separator can never be
// smuggled into the state file.
const SESSION_ID = /^[A-Za-z0-9][A-Za-z0-9._-]{0,199}$/;

function isSessionId(value) {
  return typeof value === 'string' && value.length <= MAX_SESSION_ID && SESSION_ID.test(value) && !value.includes('..');
}

function cleanTitle(value) {
  if (typeof value !== 'string') return '';
  return value.replace(/\s+/g, ' ').trim().slice(0, MAX_TITLE);
}

function requireTitle(value) {
  const title = cleanTitle(value);
  if (title.length === 0) throw new TrashError('E_EMPTY_TITLE', '分组名称不能为空。', 400);
  return title;
}

function cleanColor(value, index) {
  if (typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value)) return value.toLowerCase();
  return PALETTE[index % PALETTE.length];
}

/**
 * Coerce one unknown payload into the canonical shape: unknown fields dropped,
 * invalid ids and duplicates resolved, and one Session allowed in one group only.
 * A hand-edited or older file must never make the panel throw.
 */
export function normalizeState(raw) {
  const state = emptyState();
  const source = raw && typeof raw === 'object' ? raw : {};
  const seen = new Set();

  const take = (id) => {
    if (!isSessionId(id) || seen.has(id)) return false;
    seen.add(id);
    return true;
  };

  for (const entry of Array.isArray(source.groups) ? source.groups : []) {
    if (!entry || typeof entry !== 'object') continue;
    if (state.groups.length >= MAX_GROUPS) break;
    const id = typeof entry.id === 'string' && GROUP_ID.test(entry.id) ? entry.id : undefined;
    if (id === undefined || state.groups.some((group) => group.id === id)) continue;
    const sessionIds = (Array.isArray(entry.sessionIds) ? entry.sessionIds : []).filter(take).slice(0, MAX_MEMBERS);
    state.groups.push({
      id,
      title: cleanTitle(entry.title),
      color: cleanColor(entry.color, state.groups.length),
      sessionIds,
    });
  }

  state.ungrouped = (Array.isArray(source.ungrouped) ? source.ungrouped : []).filter(take).slice(0, MAX_MEMBERS);
  return state;
}

function newGroupId(now) {
  const random = Math.random().toString(36).slice(2, 6).padEnd(4, '0');
  return `g-${now.toString(36)}${random}`;
}

/** @returns {{id: string, title: string, color: string, sessionIds: string[]}|undefined} */
export function groupOf(state, sessionId) {
  for (const group of state.groups) {
    if (group.sessionIds.includes(sessionId)) return group;
  }
  return undefined;
}

export function createGroup(state, title, now = Date.now()) {
  if (state.groups.length >= MAX_GROUPS) {
    throw new TrashError('E_GROUP_LIMIT', `最多只能有 ${MAX_GROUPS} 个分组。`, 409);
  }
  const group = {
    id: newGroupId(now),
    title: requireTitle(title),
    color: PALETTE[state.groups.length % PALETTE.length],
    sessionIds: [],
  };
  return { ...state, groups: [...state.groups, group] };
}

export function renameGroup(state, groupId, title) {
  const name = requireTitle(title);
  let found = false;
  const groups = state.groups.map((group) => {
    if (group.id !== groupId) return group;
    found = true;
    return { ...group, title: name };
  });
  if (!found) throw new TrashError('E_NO_GROUP', '分组不存在，可能已经在别处删掉了。', 404);
  return { ...state, groups };
}

/** Deleting a group never deletes Sessions: its members fall back to ungrouped. */
export function deleteGroup(state, groupId) {
  const group = state.groups.find((candidate) => candidate.id === groupId);
  if (!group) throw new TrashError('E_NO_GROUP', '分组不存在，可能已经在别处删掉了。', 404);
  const kept = state.ungrouped.filter((id) => !group.sessionIds.includes(id));
  return {
    version: GROUPS_VERSION,
    groups: state.groups.filter((candidate) => candidate.id !== groupId),
    ungrouped: [...group.sessionIds, ...kept].slice(0, MAX_MEMBERS),
  };
}

export function moveGroup(state, groupId, beforeGroupId) {
  const ids = state.groups.map((group) => group.id);
  if (!ids.includes(groupId)) throw new TrashError('E_NO_GROUP', '分组不存在，可能已经在别处删掉了。', 404);
  const rest = ids.filter((id) => id !== groupId);
  if (beforeGroupId === undefined || beforeGroupId === null || beforeGroupId === '') rest.push(groupId);
  else {
    const at = rest.indexOf(beforeGroupId);
    if (at < 0) throw new TrashError('E_NO_ANCHOR', '拖动落点已经不在了，请重试。', 409);
    rest.splice(at, 0, groupId);
  }
  const byId = new Map(state.groups.map((group) => [group.id, group]));
  return { ...state, groups: rest.map((id) => byId.get(id)) };
}

/**
 * Put one Session in a group (or in `ungrouped` when groupId is null), at the
 * drop position when an anchor is given. A Session lives in exactly one place.
 */
export function assignSession(state, sessionId, groupId, beforeSessionId) {
  if (!isSessionId(sessionId)) {
    throw new TrashError('E_BAD_SESSION_ID', `invalid session id: ${JSON.stringify(sessionId)}`, 400);
  }
  const target = groupId === undefined || groupId === null || groupId === '' ? null : groupId;
  if (target !== null && !state.groups.some((group) => group.id === target)) {
    throw new TrashError('E_NO_GROUP', '分组不存在，可能已经在别处删掉了。', 404);
  }

  const groups = state.groups.map((group) => ({
    ...group,
    sessionIds: group.sessionIds.filter((id) => id !== sessionId),
  }));
  let ungrouped = state.ungrouped.filter((id) => id !== sessionId);

  const bucket = target === null ? ungrouped : groups.find((group) => group.id === target).sessionIds;
  const at = typeof beforeSessionId === 'string' && beforeSessionId !== sessionId
    ? bucket.indexOf(beforeSessionId)
    : -1;
  if (at >= 0) bucket.splice(at, 0, sessionId);
  else bucket.push(sessionId);

  if (bucket === ungrouped) ungrouped = bucket.slice(0, MAX_MEMBERS);
  return { ...state, groups, ungrouped };
}

/** Drop ids that no longer exist (a purged Session) from every list. */
export function pruneSessions(state, sessionIds) {
  const drop = new Set((Array.isArray(sessionIds) ? sessionIds : []).filter(isSessionId));
  if (drop.size === 0) return state;
  const groups = state.groups.map((group) => ({
    ...group,
    sessionIds: group.sessionIds.filter((id) => !drop.has(id)),
  }));
  const ungrouped = state.ungrouped.filter((id) => !drop.has(id));
  return { ...state, groups, ungrouped };
}

/* --------------------------------------------------------------- storage */

// One promise chain per file: two windows editing groups at once must not
// interleave read-modify-write and silently drop the other's change.
const chains = new Map();

function serialize(key, task) {
  const previous = chains.get(key) || Promise.resolve();
  const next = previous.then(task, task);
  chains.set(key, next.then(() => undefined, () => undefined));
  return next;
}

async function readUnlocked(roots) {
  const file = resolveGroupsFile(roots);
  let raw;
  try {
    raw = await readFile(file, 'utf8');
  } catch (error) {
    if (error && error.code === 'ENOENT') return emptyState();
    throw error;
  }
  try {
    return normalizeState(JSON.parse(raw));
  } catch {
    // Keep the unreadable file for the user instead of silently discarding it,
    // then start from an empty state so the panel still opens.
    try {
      await rename(file, `${file}.corrupt-${Date.now()}`);
    } catch {
      /* best effort */
    }
    return emptyState();
  }
}

async function writeUnlocked(roots, state) {
  const file = resolveGroupsFile(roots);
  const normalized = normalizeState(state);
  await mkdir(dirname(file), { recursive: true });
  const temp = `${file}.tmp`;
  await writeFile(temp, `${JSON.stringify(normalized, null, 2)}\n`, 'utf8');
  await rename(temp, file);
  return normalized;
}

export function readState(roots) {
  const file = resolveGroupsFile(roots);
  return serialize(file, () => readUnlocked(roots));
}

/** Read, transform, write — the only write path, so every change is atomic. */
export function mutateState(roots, transform) {
  const file = resolveGroupsFile(roots);
  return serialize(file, async () => {
    const current = await readUnlocked(roots);
    const next = transform(current);
    return await writeUnlocked(roots, next === undefined ? current : next);
  });
}
