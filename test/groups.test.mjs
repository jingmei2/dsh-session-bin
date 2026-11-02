/**
 * Unit tests for the custom-group state and its one state file.
 *
 * The state transforms are pure, so most cases need no filesystem at all; the
 * storage cases run against a temp DSH_HOME so nothing touches the real profile.
 */
import { strict as assert } from 'node:assert';
import { mkdtemp, readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';

import {
  assignSession,
  createGroup,
  deleteGroup,
  emptyState,
  groupOf,
  moveGroup,
  mutateState,
  normalizeState,
  pruneSessions,
  readState,
  renameGroup,
  resolveGroupsFile,
} from '../groups.js';

const roots = { home: await mkdtemp(join(tmpdir(), 'dsh-groups-')) };

function seeded() {
  let state = emptyState();
  state = createGroup(state, 'Work', 1000);
  state = createGroup(state, 'Study', 2000);
  return state;
}

test('a new state is empty and has the file format version', () => {
  const state = emptyState();
  assert.equal(state.version, 1);
  assert.deepEqual(state.groups, []);
  assert.deepEqual(state.ungrouped, []);
});

test('normalizeState drops invalid ids, duplicates, and unknown fields', () => {
  const raw = {
    version: 99,
    groups: [
      { id: 'g-abc123', title: '  A  ', color: '#FF0000', sessionIds: ['s1', 's1', 'bad/id'], junk: true },
      { id: 'g-abc123', title: 'duplicate id', sessionIds: ['s2'] },
      { id: 'not-a-group', title: 'dropped', sessionIds: ['s3'] },
      { id: 'g-def456', title: 'B', color: 'nonsense', sessionIds: ['s2', 's1'] },
    ],
    ungrouped: ['s1', 's4', 's4'],
  };
  const state = normalizeState(raw);
  assert.equal(state.version, 1);
  assert.deepEqual(state.groups.map((group) => group.id), ['g-abc123', 'g-def456']);
  assert.equal(state.groups[0].title, 'A');
  assert.equal(state.groups[0].color, '#ff0000');
  // One Session lives in one group: the first claim wins.
  assert.deepEqual(state.groups[0].sessionIds, ['s1']);
  assert.deepEqual(state.groups[1].sessionIds, ['s2']);
  assert.deepEqual(state.ungrouped, ['s4'], 's1 is already filed in a group');
});

test('createGroup assigns a palette colour and refuses an empty title', () => {
  const state = createGroup(emptyState(), 'Work', 1000);
  assert.equal(state.groups.length, 1);
  assert.match(state.groups[0].id, /^g-[a-z0-9]{4,32}$/);
  assert.equal(state.groups[0].color, '#4c8dff');
  assert.throws(() => createGroup(state, '   '), /不能为空/);
});

test('createGroup and renameGroup reject an unknown group on rename', () => {
  assert.throws(() => renameGroup(emptyState(), 'g-missing', 'x'), (error) => error.code === 'E_NO_GROUP');
});

test('deleteGroup sends its members back to ungrouped, keeping their order', () => {
  let state = seeded();
  const work = state.groups[0];
  state = assignSession(state, 's1', work.id);
  state = assignSession(state, 's2', work.id);
  const next = deleteGroup(state, work.id);
  assert.equal(next.groups.length, 1);
  assert.deepEqual(next.ungrouped.slice(0, 2), ['s1', 's2']);
});

test('assignSession moves a Session between groups instead of copying it', () => {
  let state = seeded();
  const [work, study] = state.groups;
  state = assignSession(state, 's1', work.id);
  assert.equal(groupOf(state, 's1').id, work.id);
  state = assignSession(state, 's1', study.id);
  assert.equal(groupOf(state, 's1').id, study.id);
  assert.deepEqual(state.groups.find((group) => group.id === work.id).sessionIds, []);
});

test('assignSession inserts before the anchor, and appends without one', () => {
  let state = seeded();
  const work = state.groups[0].id;
  state = assignSession(state, 's1', work);
  state = assignSession(state, 's2', work);
  state = assignSession(state, 's3', work, 's2');
  assert.deepEqual(groupOf(state, 's1').sessionIds, ['s1', 's3', 's2']);

  state = assignSession(state, 's0', work);
  assert.deepEqual(groupOf(state, 's1').sessionIds, ['s1', 's3', 's2', 's0']);
});

test('assignSession with null puts a Session in the ungrouped bucket, in order', () => {
  let state = seeded();
  const work = state.groups[0].id;
  state = assignSession(state, 's1', work);
  state = assignSession(state, 's2', null);
  state = assignSession(state, 's1', null, 's2');
  assert.equal(groupOf(state, 's1'), undefined);
  assert.deepEqual(state.ungrouped, ['s1', 's2']);
});

test('assignSession refuses an unknown group and an invalid id', () => {
  assert.throws(() => assignSession(emptyState(), 's1', 'g-nope'), (error) => error.code === 'E_NO_GROUP');
  assert.throws(() => assignSession(emptyState(), '../etc/passwd', null), (error) => error.code === 'E_BAD_SESSION_ID');
});

test('moveGroup reorders, and an unknown anchor is refused', () => {
  let state = seeded();
  const [work, study] = state.groups.map((group) => group.id);
  state = moveGroup(state, study, work);
  assert.deepEqual(state.groups.map((group) => group.id), [study, work]);
  state = moveGroup(state, study, null);
  assert.deepEqual(state.groups.map((group) => group.id), [work, study]);
  assert.throws(() => moveGroup(state, work, 'g-missing'), (error) => error.code === 'E_NO_ANCHOR');
});

test('pruneSessions removes purged ids from every list', () => {
  let state = seeded();
  state = assignSession(state, 's1', state.groups[0].id);
  state = assignSession(state, 's2', null);
  const next = pruneSessions(state, ['s1', 's2']);
  assert.deepEqual(next.groups[0].sessionIds, []);
  assert.deepEqual(next.ungrouped, []);
  assert.equal(pruneSessions(state, []), state, 'an empty prune is a no-op');
});

test('readState tolerates a missing file, and mutateState persists', async () => {
  const file = resolveGroupsFile(roots);
  const fresh = await readState(roots);
  assert.deepEqual(fresh.groups, []);

  const written = await mutateState(roots, (state) => createGroup(state, 'Work', 5000));
  assert.equal(written.groups.length, 1);
  assert.equal(existsSync(file), true);

  const reloaded = await readState(roots);
  assert.deepEqual(reloaded.groups, written.groups);
});

test('mutateState serializes concurrent transforms instead of losing one', async () => {
  await mutateState(roots, () => emptyState());
  await Promise.all([
    mutateState(roots, (state) => createGroup(state, 'One', 6000)),
    mutateState(roots, (state) => createGroup(state, 'Two', 7000)),
  ]);
  const state = await readState(roots);
  assert.equal(state.groups.length, 2, 'both writers survive');
});

test('a corrupt state file is quarantined and the panel still opens', async () => {
  const file = resolveGroupsFile(roots);
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, '{ not json', 'utf8');
  const state = await readState(roots);
  assert.deepEqual(state.groups, []);
  const survivors = await readFile(file, 'utf8').catch(() => '');
  assert.equal(survivors, '', 'the unreadable file is moved away, not reused');
});
