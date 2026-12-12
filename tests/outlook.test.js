const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');

function app(hourly) {
  const ctx = vm.createContext({
    document: { addEventListener() {} },
    fetch: async () => ({ ok: true, json: async () => ({ hourly }) }),
    AbortController, setTimeout, clearTimeout
  });
  ctx.window = ctx;
  for (const file of ['scenarios', 'model', 'forecast']) {
    const path = join(__dirname, '..', 'js', file + '.js');
    vm.runInContext(readFileSync(path, 'utf8'), ctx, { filename: path });
  }
  const { A } = ctx;
  A.S = A.SC[0];
  A.T = 0;
  A.live = { point: [] };
  A.HERE = { la: 33.684, lo: -117.826 };
  A.rerender = () => {};
  return A;
}

test('a wind advisory changes the recommendation without changing model results', async () => {
  const A = app({ time: ['2026-01-01T12:00'], temperature_2m: [70], wind_speed_10m: [8], wind_gusts_10m: [12] });
  const { la, lo } = A.HERE;
  await A.loadForecast(la, lo);
  A.live.point = [{ event: 'Wind Advisory' }];
  const model = A.model(la, lo);
  assert.equal(model.power.pk, 0);
  assert.equal(model.power.days[1], null);
  assert.equal(A.level(model).lv, 'prep');
  A.live.point[0].ends = '2020-01-01T00:00:00Z';
  assert.equal(A.level(model).lv, 'stay');
});

test('missing days preserve a valid peak and official alerts take priority over it', async () => {
  const A = app({ time: ['2026-01-01T12:00', '2026-01-02T12:00'], temperature_2m: [110, null] });
  const { la, lo } = A.HERE;
  await A.loadForecast(la, lo);
  const model = A.model(la, lo);
  assert.equal(model.heat.pk, 1);
  assert.equal(model.heat.days[1], null);
  assert.equal(A.level(model).h, 'heat');
  assert.equal(A.level(model).lv, 'prep');
  A.live.point = [{ event: 'Dense Fog Advisory' }];
  assert.equal(A.level(model).alert.event, 'Dense Fog Advisory');
  A.live.point.push({ event: 'Evacuation Immediate' });
  assert.equal(A.level(model).lv, 'evac');
});

test('the Milton replay ignores live orders and observes the historical order time', () => {
  const A = app();
  A.live.point = [{ event: 'Evacuation Immediate' }];
  A.S = A.SC.find(s => s.id === 'milton');
  const [la, lo] = A.S.orders[0].c;
  const model = A.model(la, lo);
  const start = A.ordersOf()[0].t;
  assert.notEqual(A.level(model, la, lo, start - .01).lv, 'evac');
  assert.equal(A.level(model, la, lo, start).lv, 'evac');
});

test('the Airport Fire recommendation follows the selected day', () => {
  const A = app();
  A.S = A.SC.find(s => s.id === 'airport');
  const la = 33.641, lo = -117.603;
  const model = A.model(la, lo);
  assert.notEqual(A.level(model, la, lo, 0).h, 'smoke');
  assert.equal(A.level(model, la, lo, 2).h, 'smoke');
});
