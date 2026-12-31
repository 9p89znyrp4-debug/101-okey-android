const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('.');
test('strategy views are independent snapshots of public data', () => {
  const s = E.deal();
  s.board.push({faces:[1,2,3], ids:[1,2,3]});
  const before = structuredClone(s);
  const v = E.view(s);
  v.board[0].faces.pop();
  v.hand.pop();
  v.limits.series = 999;
  v.opponents[1].discards.push(10);
  assert.deepEqual(s, before);
  assert.equal('deck' in v, false);
  assert.ok(v.opponents.every(p => !('hand' in p)));
});
test('a player cannot draw twice or discard a missing tile', () => {
  const s = E.deal();
  assert.equal(E.discard(s, E.active(s).hand[0]), '');
  assert.equal(E.draw(s), '');
  const before = structuredClone(s);
  assert.ok(E.draw(s));
  assert.ok(E.discard(s, -1));
  assert.deepEqual(s, before);
});
