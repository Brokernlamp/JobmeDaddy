import test from 'node:test';
import assert from 'node:assert/strict';
import { mergeLastWriteWins } from './merge.ts';

test('mergeLastWriteWins keeps newer record by updatedAt and sorts descending', () => {
  const local = [
    { clientId: 'a', updatedAt: 100, title: 'Old A' },
    { clientId: 'b', updatedAt: 300, title: 'New B' },
  ];
  const remote = [
    { clientId: 'a', updatedAt: 200, title: 'New A' },
    { clientId: 'b', updatedAt: 150, title: 'Old B' },
    { clientId: 'c', updatedAt: 250, title: 'Remote C' },
  ];
  const merged = mergeLastWriteWins(local, remote);
  assert.deepEqual(
    merged.map((x) => [x.clientId, x.title]),
    [
      ['b', 'New B'],
      ['c', 'Remote C'],
      ['a', 'New A'],
    ],
  );
});
