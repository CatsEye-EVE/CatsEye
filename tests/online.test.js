// Real counter and MQTT framing, deterministic timers and in-memory WebSockets. No public traffic.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { read } = require('./helpers');
const source = read('app/draw.js').replace('var api = null;', 'var api = injected;');
const shard = 'catseye/v1/on/0', stats = 'catseye/v1/st';
function fixture(options = {}) {
  let time = 1000000, serial = 0;
  const timers = new Map(), sockets = [], events = {}, results = [];
  // options.late: some timers run this many ms late, as in a real browser. options.minute: a hidden page's intervals
  // run once a minute at most
  let turn = 0;
  const late = () => options.late && turn++ * 7 % 11 < 5 ? options.late : 0;
  function schedule(fn, ms, repeat) {
    timers.set(++serial, { fn, at: time + ms, due: time + ms + late(), repeat });
    return serial;
  }
  function tick(ms) {
    const end = time + ms;
    for (;;) {
      const next = [...timers].sort((a, b) => a[1].due - b[1].due)[0];
      if (!next || next[1].due > end) break;
      const [id, job] = next;
      time = Math.max(time, job.due);
      if (job.repeat) {
        job.at = options.minute && win.hidden ? Math.max(job.at + job.repeat, time + 60000) : job.at + job.repeat;
        job.due = job.at + late();
      } else timers.delete(id);
      job.fn();
    }
    time = end;
  }
  class Socket {
    constructor(url) { this.url = url; this.sent = []; this.readyState = 1; sockets.push(this); }
    send(data) {
      const b = Buffer.from(data);
      if (b[0] === 192) this.receive([208, 0]);
      if (b[0] === 48) this.sent.push(b.subarray(4 + b.readUInt16BE(2)).toString());
    }
    receive(data) { this.onmessage({ data: Uint8Array.from(data) }); }
    connect(code = 0) {
      this.onopen();
      this.receive([32, 2, 0, 0]);
      this.receive([144, 4, 0, 1, code, 0]);
    }
    msg(value, topic = shard) {
      const t = Buffer.from(topic), b = Buffer.from(value);
      this.receive([48, 2 + t.length + b.length, 0, t.length, ...t, ...b]);
    }
    close() {
      if (this.readyState !== 3) { this.readyState = 3; this.onclose(); }
    }
  }
  const win = {
    addEventListener(key, fn) { events[key] = fn; },
    removeEventListener(key) { delete events[key]; }
  };
  const ctx = {
    window: win, document: win, crypto, Date: { now: () => time }, TextDecoder, TextEncoder,
    WebSocket: Socket, BroadcastChannel: options.channel,
    setTimeout: (f, ms) => schedule(f, ms), setInterval: (f, ms) => schedule(f, ms, ms),
    clearTimeout: id => timers.delete(id), clearInterval: id => timers.delete(id),
    injected: { canNet: true, load: (k, d) => options[k] ?? d, stat: () => 'ko 3.15.9 web' }
  };
  vm.runInNewContext(source, ctx);
  const draw = win.WCDraw;
  if (options.admin) draw.watchStats(v => results.push(v));
  else draw.startOnline((n, est) => results.push([n, est]));
  // the device sleeps or the tab is frozen: the clock goes on, nothing runs
  function sleep(ms) { time += ms; }
  function hide(v) { win.hidden = v; events.visibilitychange(); }
  return { sockets, tick, sleep, hide, draw, events, win, results, last: () => results.at(-1) };
}

test('35 s warm-up, union of 30 and 6 IDs, deduplication, legacy, expiry and beats in turn', () => {
  const f = fixture(), [a, b] = f.sockets;
  a.connect(); b.connect();
  assert.equal(a.sent.length, 2);
  assert.deepEqual(b.sent, [a.sent[0]]);   // the relay that came second hears the ID at once too
  for (let i = 1; i <= 36; i++) (i <= 30 ? a : b).msg(String(i).padStart(10, '0'));
  b.msg('0000000001'); b.msg('abcdefghij', 'catseye/v1/online');
  b.msg('bad'); b.msg('0123456789', 'invalid');
  f.tick(34999);
  assert.deepEqual(f.last(), [null, false]);
  f.tick(1);
  assert.deepEqual(f.last(), [38, false]); // 36 + legacy + self
  a.msg('-0000000001'); f.tick(1000);
  assert.deepEqual(f.last(), [37, false]);
  f.tick(54000);
  assert.deepEqual(f.last(), [1, false]);
});

test('fallback keeps counting, recovered relay warms independently, stopped sockets stay stopped', () => {
  const f = fixture(), [a, b] = f.sockets;
  a.connect(); b.connect(); f.tick(35000);
  const id = a.sent[0];
  a.close();
  assert.deepEqual(f.last(), [1, true]);
  assert.equal(b.sent[0], id);
  f.tick(4000);
  const c = f.sockets[2];
  c.connect(); c.msg('abcdefghij'); a.msg('stalestale'); f.tick(34000);
  assert.deepEqual(f.last(), [2, true]);
  f.tick(1000);
  assert.deepEqual(f.last(), [2, false]);
  c.close(); f.draw.stopOnline(); f.tick(180000);
  assert.equal(f.sockets.length, 3);
  assert.equal(b.sent.at(-1), '-' + id);
  assert.equal(b.readyState, 3);
});

test('mobile resume after a long suspension waits for fresh signals', () => {
  const f = fixture();
  f.sockets.forEach(s => s.connect());
  f.tick(1000); f.hide(true); f.sleep(90000); f.hide(false);
  assert.deepEqual(f.last(), [null, false]);
  assert.equal(f.sockets.length, 4);
  f.sockets.slice(2).forEach(s => s.connect());
  f.tick(35000);
  assert.deepEqual(f.last(), [1, false]);
});

test('a shared session survives closing one of two tabs without an extra ID', () => {
  const channels = new Set();
  class Channel {
    constructor() { channels.add(this); }
    postMessage(data) { for (const c of channels) if (c !== this) c.onmessage({ data }); }
    close() { channels.delete(this); }
  }
  const a = fixture({ channel: Channel });
  a.sockets[0].connect();
  const b = fixture({ channel: Channel });
  b.sockets[0].connect();
  const id = b.sockets[0].sent[0];
  assert.equal(a.sockets[0].sent.filter(s => s.length === 10).at(-1), id);
  const n = a.sockets[0].sent.length;
  a.draw.stopOnline();
  assert.equal(a.sockets[0].sent.length, n);
  b.draw.stopOnline();
  assert.equal(b.sockets[0].sent.at(-1), '-' + id);
  assert.equal(channels.size, 0);
});

test('admin reports count both relays, merging repeated IDs only in the total', () => {
  const f = fixture({ admin: true }), [a, b] = f.sockets;
  a.connect(); b.connect();
  for (const s of [a, b]) s.msg('abcdefghij ko 3.15.9 web', stats);
  b.msg('0123456789 en 3.14.0 app', stats); f.tick(5000);
  assert.equal(f.last().rows.length, 2);
  assert.deepEqual(Array.from(f.last().relays, r => r.count), [1, 2]);
  f.tick(250000);
  assert.equal(f.last().rows.length, 0);
});

test('opt out, explicit custom relay and rejected subscription', () => {
  assert.equal(fixture({ noCount: true }).sockets.length, 0);
  const f = fixture({ onlineBroker: 'wss://example.org/mqtt' });
  assert.equal(f.sockets.length, 1);
  f.sockets[0].connect(128); f.tick(4000);
  assert.deepEqual(f.last(), [null, false]);
  f.sockets[1].connect(); f.tick(35000);
  assert.deepEqual(f.last(), [1, false]);
});

test('high traffic still scales by shard, not by number of relays', () => {
  const f = fixture();
  f.sockets.forEach(s => s.connect());
  for (let i = 0; i < 128; i++) f.sockets[i % 2].msg(String(i).padStart(10, '0'), shard.slice(0, -1) + (i % 16).toString(16));
  f.tick(36000);
  assert.equal(f.draw._test.online().lv, 1);
  assert.deepEqual(f.last(), [130, true]);
});

test('opting out while connected sends no further ID, usage report or farewell',()=>{
  for (const storageWritable of [true,false]) {
    const prefs={};
    const f=fixture(prefs), [a,b]=f.sockets;
    a.connect(); b.connect();
    const sent=[a.sent.length,b.sent.length];
    assert.ok(sent[0] > 0);
    if(storageWritable) {
      prefs.noCount=true;
      // Another tab changed the preference before this tab handles the event.
      f.tick(185000);
    }
    f.draw.stopOnline(true);
    f.tick(210000);
    assert.deepEqual([a.sent.length,b.sent.length], sent);
    assert.equal(f.sockets.length,2);
    assert.equal(a.readyState,3);
    assert.equal(b.readyState,3);
  }
});

const ids = (s) => s.sent.filter(x => /^[a-z0-9]{10}$/.test(x));

test('a page that ran behind another window keeps its number and its relays on return', () => {
  const f = fixture();
  f.sockets.forEach(s => s.connect());
  f.tick(35000); f.hide(true);
  for (let i = 0; i < 20; i++) { f.sockets[i % 2].msg('abcdefghij'); f.tick(30000); }
  const n = f.results.length;
  f.hide(false);
  assert.equal(f.sockets.length, 2);
  assert.ok(f.results.slice(n - 5).every(r => r[0] === 2), JSON.stringify(f.results.slice(n - 5)));
});

test('return replaces only a relay that has gone silent', () => {
  const f = fixture(), [a, b] = f.sockets;
  a.connect(); b.connect(); f.tick(35000);
  f.hide(true);
  a.receive = () => {};   // gone without a close; the ping check looks at 70 s only when its timer runs
  f.tick(60000); f.sleep(20000); b.msg('abcdefghij'); f.hide(false);
  assert.equal(f.sockets.length, 3);
  assert.equal(f.sockets[2].url, a.url);
  assert.deepEqual(f.last(), [2, true]);
});

test('a tab that wakes from sleep by a message or a timer starts over, in the background too', () => {
  for (const by of ['message', 'timer']) {
    const f = fixture();
    f.sockets.forEach(s => s.connect());
    f.tick(35000); f.hide(true); f.sleep(300000);
    if (by === 'message') f.sockets[0].msg('abcdefghij'); else f.tick(4000);   // the ping check may close them first
    assert.equal(f.sockets.length, 4, by);
    assert.ok(f.sockets.slice(0, 2).every(s => s.readyState === 3), by);
  }
});

test('with timers once a minute, other beats keep this one near 30 s and on both relays', () => {
  const f = fixture({ minute: true }), [a, b] = f.sockets;
  a.connect(); b.connect(); f.hide(true); f.tick(60000);
  const n = [ids(a).length, ids(b).length];
  for (let i = 0; i < 300; i++) { f.sockets[i % 2].msg('abcdefghij'); f.tick(2000); }   // ten minutes
  const got = [ids(a).length - n[0], ids(b).length - n[1]];
  assert.ok(got[0] + got[1] >= 17 && got[0] + got[1] <= 21, String(got));
  assert.ok(Math.abs(got[0] - got[1]) <= 1, String(got));
});

test('a page that reaches one relay hears a page that reaches both every minute, and waits for it', () => {
  const f = fixture(), [a, b] = f.sockets;
  a.connect(); b.connect(); f.tick(600000);
  assert.ok(Math.abs(ids(a).length - ids(b).length) <= 1);
  assert.ok(ids(a).length >= 10);
  const g = fixture(), [, d] = g.sockets;   // the first relay never answers
  d.connect(); g.tick(50000); d.msg('abcdefghij');
  assert.deepEqual(g.last(), [null, false]);
  g.tick(41000); d.msg('abcdefghij');
  assert.deepEqual(g.last(), [2, true]);
});

test('usage reports leave every 3 minutes although timers run a few ms late', () => {
  const f = fixture({ late: 5 }), [a, b] = f.sockets;
  a.connect(); b.connect(); f.tick(10); f.tick(3600000);
  const n = [...a.sent, ...b.sent].filter(s => / ko /.test(s)).length;
  assert.equal(n, 21);   // at the start and every 3 minutes for an hour; a missed turn makes it 20
});

test('the admin window bridges the 4 minutes of a throttled tab of an older version', () => {
  const f = fixture({ admin: true }), [a, b] = f.sockets;
  a.connect(); b.connect();
  a.msg('abcdefghij ko 5.8.0 web', stats); f.tick(240500);
  assert.equal(f.last().rows.length, 1);
  f.tick(15000);
  assert.equal(f.last().rows.length, 0);
});
