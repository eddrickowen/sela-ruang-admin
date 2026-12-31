'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { parse, timeLabel } = require('./web/import.js');

test('Android, iOS and desktop copies with Indonesian dates and multiline messages', () => {
  const text =
    '\ufeff31/12/2026, 08.19 - Messages are end-to-end encrypted\r\n' +
    '31/12/26, 08.20 - Alya: Tolong kirim\r\nNS-1042\r\n' +
    '[31/12/2026, 08:21:05] \u200e+62 123 456: Oke, Kak 🙏\n' +
    '[8:22\u202fPM, 31/12/26] Rani: Lanjut: besok.\n';
  const { items, skipped } = parse(text);
  assert.equal(skipped, 1);
  assert.deepEqual(items, [
    {
      sender: 'Alya',
      phone_time: '2026-12-31T08:20:00',
      body: 'Tolong kirim\nNS-1042',
    },
    { sender: '+62 123 456', phone_time: '2026-12-31T08:21:05', body: 'Oke, Kak 🙏' },
    { sender: 'Rani', phone_time: '2026-12-31T20:22:00', body: 'Lanjut: besok.' },
  ]);
  assert.equal(timeLabel(items[1].phone_time), '31/12/2026 · 08:21:05');
});

test('date order, 12-hour times and impossible dates', () => {
  const input = '2/29/24, 12:31 AM - A: Midnight\n2/29/24, 12:31 PM - B: Noon';
  assert.equal(parse(input).items.length, 0);
  assert.deepEqual(
    parse(input, 'mdy').items.map((x) => x.phone_time),
    ['2024-02-29T00:31:00', '2024-02-29T12:31:00'],
  );
  for (const row of [
    '29/02/23, 23:59',
    '02/01/2026, 12:60',
    '31/04/26, 16:00',
    '31/01/26, 24:00',
  ]) {
    assert.equal(parse(row + ' - Rani: test').items.length, 0);
  }
});

test('ignored notices and invalid timestamps do not spill into another message', () => {
  const { items } = parse(
    '31/12/26, 10:00 - Raka: public\n31/12/26, 10:02 - You created this group\nhidden\n31/12/26, 10:03 - Alya: next\n31/12/26, 26:00 - C: private\n31/12/26, 10:06 - Raka: ' +
      'a'.repeat(5001),
  );
  assert.deepEqual(
    items.map((i) => i.body),
    ['public', 'next'],
  );
  assert.throws(() => parse('a'.repeat(2 * 1024 ** 2 + 1)), /2 MB/);
});
