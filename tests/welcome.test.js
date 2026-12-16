const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { read } = require('./helpers');

function visit(opts = {}, keys = [], desktop = false, blocked = false) {
  const location = { protocol: 'https:', pathname: '/CatsEye/', replace(path) { this.destination = path; }, ...opts };
  const localStorage = { length: keys.length, key: i => keys[i], setItem(k, v) {
    if (blocked) throw new Error('blocked');
    keys.push(k);
    this[k] = v;
  }, getItem(k) { return this[k]; } };
  vm.runInNewContext(read('app/map.js').split('  var TX =')[0] + '}());', { location, localStorage, window: { wcDesktop: desktop } });
  return location.destination;
}
test('first bare Pages visit opens About exactly once', () => {
  const keys = [];
  assert.equal(visit({}, keys), 'about.html');
  assert.equal(visit({}, keys), undefined);
  assert.equal(visit({ pathname: '/CatsEye/index.html' }), 'about.html');
  assert.match(read('app/about.js'), /setItem\('wcmap:welcome'/);
});
test('existing users, direct links, login, desktop and blocked storage stay on the map', () => {
  for (const opts of [{ pathname: '/CatsEye/map.html' }, { protocol: 'file:' }, { hash: '#rp=123' }, { search: '?code=123' }])
    assert.equal(visit(opts), undefined);
  assert.equal(visit({}, ['wcmap:lang']), undefined);
  assert.equal(visit({}, [], true), undefined);
  assert.equal(visit({}, [], false, true), undefined);
});
