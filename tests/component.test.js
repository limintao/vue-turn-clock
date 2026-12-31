import assert from 'node:assert/strict';
import test from 'node:test';
import vueJsx from '@vitejs/plugin-vue-jsx';
import { createServer } from 'vite';
import { h, nextTick, shallowRef, ssrContextKey, toRaw } from 'vue';
import { createApp, createNode, displayText, findByClass, textContent } from './renderer.js';

const startTime = new Date(2025, 0, 2, 3, 4, 5).getTime();

async function loadClock() {
  const vite = await createServer({
    configFile: false,
    plugins: [vueJsx()],
    server: { middlewareMode: true, ws: false },
    optimizeDeps: { noDiscovery: true },
  });
  try {
    return (await vite.ssrLoadModule('/packages/index.ts')).default;
  } finally {
    await vite.close();
  }
}

// Node 22 的 MockTimers 不提供待执行计时器数量，记录注册、执行和取消。
function trackTimers(t) {
  const pending = new Set();
  for (const type of ['Interval', 'Timeout']) {
    const schedule = globalThis[`set${type}`];
    const cancel = globalThis[`clear${type}`];
    t.mock.method(globalThis, `set${type}`, (callback, delay, ...args) => {
      const id = schedule(() => {
        if (type === 'Timeout') pending.delete(id);
        callback(...args);
      }, delay);
      pending.add(id);
      return id;
    });
    t.mock.method(globalThis, `clear${type}`, (id) => {
      // Node 计时器句柄是对象，放入 Vue ref 后可能被代理。
      pending.delete(toRaw(id));
      cancel(id);
    });
  }
  return pending;
}

async function mountClock(t, props, mountDelay = 0) {
  t.mock.timers.enable({ apis: ['Date', 'setInterval', 'setTimeout'], now: startTime });
  const TurnClock = await loadClock();
  if (mountDelay) t.mock.timers.tick(mountDelay);
  globalThis.window = globalThis;

  const pending = trackTimers(t);
  let elapsed = 0;
  t.mock.method(performance, 'now', () => elapsed);
  async function advance(ms, timerMs = ms) {
    elapsed += ms;
    t.mock.timers.tick(timerMs);
    await nextTick();
  }

  const events = [];
  const root = createNode();
  const clockProps = shallowRef({
    theme: 'text',
    ...props,
    onOver(...args) {
      assert.deepEqual(args, []);
      events.push(elapsed);
    },
  });
  // 通过父组件更新属性，始终复用同一个 TurnClock 实例。
  const app = createApp(() => h(TurnClock, clockProps.value));
  async function setProps(changes) {
    clockProps.value = { ...clockProps.value, ...changes };
    await nextTick();
  }
  // Vite 加载 TSX 时会注入 SSR 模块登记逻辑，实际挂载使用 Vue 内存渲染器。
  app.provide(ssrContextKey, {});
  let mounted = false;
  function unmount() {
    if (mounted) app.unmount();
    mounted = false;
  }
  t.after(() => {
    unmount();
    delete globalThis.window;
  });

  app.mount(root);
  mounted = true;
  await nextTick();
  return { root, advance, setProps, unmount, events, pending };
}

test('C01 一秒倒计时到期归零，只触发一次 over 并停止计时', async (t) => {
  const { root, advance, events, pending } = await mountClock(t, { endTime: startTime + 1000 });
  assert.equal(displayText(root), '00:00:00:01');
  assert.deepEqual(events, []);
  assert.equal(pending.size, 1);
  await advance(1000);
  assert.equal(displayText(root), '00:00:00:00');
  assert.deepEqual(events, [1000]);
  assert.equal(pending.size, 0);
});

test('C02 已过期的倒计时只在挂载时触发 over', async (t) => {
  const { root, advance, events, pending } = await mountClock(t, { endTime: startTime - 5000 });
  assert.equal(displayText(root), '00:00:00:00');
  assert.deepEqual(events, [0]);
  const pendingAtMount = pending.size;
  await advance(1000);
  await advance(1000);
  assert.equal(displayText(root), '00:00:00:00');
  assert.deepEqual(events, [0]);
  assert.equal(pendingAtMount, 0);
  assert.equal(pending.size, 0);
});

test('C03 无参数 over 事件通过 Vue 开发模式校验', async (t) => {
  const warnings = [];
  t.mock.method(console, 'warn', (...args) => warnings.push(args.join(' ')));
  const { events } = await mountClock(t, { endTime: startTime });
  assert.deepEqual(events, [0]);
  assert.deepEqual(warnings, []);
});

test('C04 普通时钟卸载时释放计时器，之后不触发事件', async (t) => {
  const { advance, unmount, events, pending } = await mountClock(t, {});
  assert.equal(pending.size, 1);
  unmount();
  await nextTick();
  assert.equal(pending.size, 0);
  await advance(1000);
  assert.deepEqual(events, []);
});

test('C05 默认文本时钟在创建实例时读取当前时间', async (t) => {
  const { root } = await mountClock(t, { theme: 'text' }, 5000);
  assert.equal(displayText(root), '2025-01-02 03:04:10');
});

test('C06 服务器时钟延迟五秒后首次回调就追上实际时间', async (t) => {
  const { root, advance, events, pending } = await mountClock(t, { startTime });
  assert.equal(displayText(root), '2025-01-02 03:04:05');
  // 单调时钟走过 5 秒，系统时钟只走 1 秒，定时器只派发第一次回调。
  await advance(5000, 1000);
  assert.equal(displayText(root), '2025-01-02 03:04:10');
  assert.deepEqual(events, []);
  assert.equal(pending.size, 1);
});

test('C07 数值 0 是有效截止时间，挂载即归零', async (t) => {
  const { root, events, pending } = await mountClock(t, { endTime: 0 });
  assert.equal(displayText(root), '00:00:00:00');
  assert.deepEqual(events, [0]);
  assert.equal(pending.size, 0);
});

test('C08 到期后只改 endTime，从已流逝的时间继续倒计时', async (t) => {
  const { root, advance, setProps, events, pending } = await mountClock(t, {
    startTime, endTime: startTime + 1000,
  });
  await advance(1000);
  assert.deepEqual(events, [1000]);
  assert.equal(pending.size, 0);
  await advance(2000);
  await setProps({ endTime: startTime + 5000 });
  assert.equal(displayText(root), '00:00:00:02');
  assert.equal(pending.size, 1);
  await advance(1000);
  assert.equal(displayText(root), '00:00:00:01');
  await advance(1000);
  assert.equal(displayText(root), '00:00:00:00');
  assert.deepEqual(events, [1000, 5000]);
  assert.equal(pending.size, 0);
});

test('C09 半秒倒计时在最后一毫秒仍显示 01，到期立即结束', async (t) => {
  const { root, advance, events, pending } = await mountClock(t, { endTime: startTime + 500 });
  await advance(499);
  assert.equal(displayText(root), '00:00:00:01');
  assert.deepEqual(events, []);
  await advance(1);
  assert.equal(displayText(root), '00:00:00:00');
  assert.deepEqual(events, [500]);
  assert.equal(pending.size, 0);
});

test('普通翻页时钟跨过时间戳 0 时按整秒更新，不触发 over', async (t) => {
  const { root, advance, events, pending } = await mountClock(t, { theme: 'combine', startTime: -500 });
  assert.deepEqual(events, []);
  await advance(499);
  assert.match(displayText(root), /:59$/);
  await advance(1);
  assert.match(displayText(root), /:00$/);
  assert.deepEqual(events, []);
  assert.equal(pending.size, 1);
});

test('倒计时在剩余整秒处更新，错过截止后在首次回调结束', async (t) => {
  const { root, advance, events, pending } = await mountClock(t, { endTime: startTime + 1500 });
  assert.equal(displayText(root), '00:00:00:02');
  await advance(500);
  assert.equal(displayText(root), '00:00:00:01');
  assert.equal(pending.size, 1);
  await advance(2000, 1000);
  assert.equal(displayText(root), '00:00:00:00');
  assert.deepEqual(events, [2500]);
  assert.equal(pending.size, 0);
});

for (const [id, theme] of [['C10', 'text'], ['C11', 'separate'], ['C12', 'combine']]) {
  test(`${id} ${theme} 主题将三位天数与对应单位一起显示`, async (t) => {
    const { root } = await mountClock(t, {
      theme,
      units: ['天', '时', '分', '秒'],
      startTime,
      endTime: startTime + 100 * 86400000 + 1500,
    });
    assert.equal(displayText(root), '100天00时00分02秒');
  });
}

for (const [id, theme] of [['C13', 'combine'], ['C14', 'separate']]) {
  test(`${id} ${theme} 主题在没有截止时间时显示服务器时间`, async (t) => {
    const { root } = await mountClock(t, { theme, startTime: new Date(2024, 2, 4, 5, 6, 7) });
    assert.equal(displayText(root), '04:05:06:07');
  });
}

test('C15 运行中改 startTime 立即校时并从新时间继续走时', async (t) => {
  const { root, advance, setProps, events, pending } = await mountClock(t, { startTime });
  await advance(500);
  await setProps({ startTime: startTime + 10000 });
  assert.equal(displayText(root), '2025-01-02 03:04:15');
  assert.equal(pending.size, 1);
  await advance(500);
  assert.equal(displayText(root), '2025-01-02 03:04:15');
  await advance(500);
  assert.equal(displayText(root), '2025-01-02 03:04:16');
  assert.deepEqual(events, []);
  assert.equal(pending.size, 1);
});

test('C16 无效 endTime 显示零占位，改回有效截止时间后正常结束', async (t) => {
  const { root, advance, setProps, events, pending } = await mountClock(t, { endTime: 'invalid' });
  assert.deepEqual({ text: displayText(root), timers: pending.size, events }, {
    text: '00:00:00:00', timers: 0, events: [],
  });
  await advance(1000);
  assert.deepEqual(events, []);
  await setProps({ endTime: new Date(startTime + 2000).toISOString() });
  assert.equal(displayText(root), '00:00:00:01');
  assert.equal(pending.size, 1);
  await advance(1000);
  assert.deepEqual(events, [2000]);
  assert.equal(pending.size, 0);
});

test('C17 无效 startTime 暂停并清空文本时钟，重新校时后继续走时', async (t) => {
  const { root, advance, setProps, events, pending } = await mountClock(t, {
    startTime: 'invalid', formatter: 'HH:mm:ss',
  });
  assert.deepEqual({ text: displayText(root), timers: pending.size, events }, {
    text: '', timers: 0, events: [],
  });
  await advance(2000);
  await setProps({ startTime });
  assert.equal(displayText(root), '03:04:05');
  assert.equal(pending.size, 1);
  await advance(1000);
  assert.equal(displayText(root), '03:04:06');
  await setProps({ startTime: new Date(NaN) });
  assert.equal(displayText(root), '');
  assert.equal(pending.size, 0);
  assert.deepEqual(events, []);
});

for (const theme of ['text', 'separate', 'combine']) {
  test(`C18 ${theme} 主题只使用最后四个单位，不修改父组件数组或产生警告`, async (t) => {
    const warnings = [];
    t.mock.method(console, 'warn', (message) => warnings.push(message));
    const units = ['多', '天', '时', '分', '秒'];
    const { root } = await mountClock(t, { theme, units, endTime: startTime + 1500 });
    assert.deepEqual(warnings, []);
    assert.deepEqual(units, ['多', '天', '时', '分', '秒']);
    assert.equal(displayText(root), '00天00时00分02秒');
  });
}

test('S04 到期前替换截止时间，旧截止点不影响新一轮', async (t) => {
  const { root, advance, setProps, events, pending } = await mountClock(t, {
    startTime, endTime: startTime + 1000,
  });
  await advance(250);
  await setProps({ endTime: new Date(startTime + 2750) });
  assert.equal(displayText(root), '00:00:00:03');
  assert.equal(pending.size, 1);
  await advance(500);
  assert.equal(displayText(root), '00:00:00:02');
  await advance(250);
  assert.deepEqual(events, []);
  assert.equal(pending.size, 1);
  await advance(1750);
  assert.deepEqual(events, [2750]);
  assert.equal(pending.size, 0);
});

test('S04 去掉 endTime 切回时钟，再设置未来截止时间', async (t) => {
  const { root, advance, setProps, events, pending } = await mountClock(t, {
    startTime, endTime: startTime + 1500,
  });
  await advance(1000);
  await setProps({ endTime: undefined });
  assert.equal(displayText(root), '2025-01-02 03:04:06');
  assert.equal(pending.size, 1);
  await advance(1000);
  assert.equal(displayText(root), '2025-01-02 03:04:07');
  assert.deepEqual(events, []);
  await setProps({ endTime: new Date(startTime + 2500).toISOString() });
  assert.equal(displayText(root), '00:00:00:01');
  await advance(500);
  assert.deepEqual(events, [2500]);
  assert.equal(pending.size, 0);
});

test('S04 修改颜色或格式不重启计时，也不重复触发 over', async (t) => {
  const { advance, setProps, events, pending } = await mountClock(t, { endTime: startTime + 1000 });
  const [timer] = pending;
  await advance(500);
  await setProps({ color: 'red', formatter: 'HH:mm:ss' });
  assert.equal(pending.size, 1);
  assert.ok(pending.has(timer));
  await advance(500);
  assert.deepEqual(events, [1000]);
  await setProps({ color: 'blue', formatter: 'mm:ss' });
  assert.deepEqual(events, [1000]);
  assert.equal(pending.size, 0);
});

for (const [theme, invalid] of [
  ['combine', { endTime: Infinity }],
  ['separate', { startTime: new Date(NaN) }],
]) {
  test(`S05 ${theme} 倒计时运行中时间变为无效，清零并取消旧计时器`, async (t) => {
    const { root, advance, setProps, events, pending } = await mountClock(t, {
      theme, startTime, endTime: startTime + 1000,
    });
    assert.equal(displayText(root), '00:00:00:01');
    await setProps(invalid);
    assert.equal(displayText(root), '00:00:00:00');
    assert.equal(pending.size, 0);
    await advance(1000);
    assert.deepEqual(events, []);
  });
}

test('S06 separate 从 100 天切换到 99 天时，单位始终跟在整组数字之后', async (t) => {
  const { root, advance } = await mountClock(t, {
    theme: 'separate', units: ['天', '时', '分', '秒'], endTime: startTime + 100 * 86400000,
  });
  const before = displayText(root);
  await advance(1000);
  assert.deepEqual([before, displayText(root)], ['100天00时00分00秒', '99天23时59分59秒']);
});

test('S06 不足四个单位时从右对齐，空分隔符保留对应数字', async (t) => {
  const { root } = await mountClock(t, {
    theme: 'combine', units: ['时', '', '秒'], endTime: startTime + 86400000 + 3723000,
  });
  assert.equal(displayText(root), '01时0203秒');
});

test('S06 运行中改变单位数量立即更新显示，保持原有计时器', async (t) => {
  const { root, advance, setProps, pending } = await mountClock(t, {
    units: ['分', '秒'], endTime: startTime + 3723000,
  });
  assert.equal(displayText(root), '02分03秒');
  const [timer] = pending;
  await advance(250);
  await setProps({ units: [':', ':', ''] });
  assert.equal(displayText(root), '01:02:03');
  assert.equal(pending.size, 1);
  assert.ok(pending.has(timer));
  await advance(750);
  assert.equal(displayText(root), '01:02:02');
});

for (const theme of ['combine', 'separate']) {
  test(`S08 ${theme} 翻页未结束时快速重设，上下半页都显示新的倒计时`, async (t) => {
    const { root, advance, setProps } = await mountClock(t, { theme, startTime, endTime: startTime });
    await setProps({ endTime: startTime + 9000 });
    assert.equal(displayText(root), '00:00:00:09');
    assert.equal(findByClass(root, 'animation').length, 1);
    await advance(100);
    await setProps({ startTime: startTime + 1000, endTime: startTime + 3000 });

    // 取消的 CSS 动画不会触发 animationend，只让仍在翻页的卡片结束动画。
    await advance(650);
    for (const card of findByClass(root, 'animation')) {
      const [current] = findByClass(card, 'count-clock-current');
      const [upper] = findByClass(current, 'count-clock-up');
      upper.onAnimationend();
    }
    await nextTick();
    const digits = (layer, side) => findByClass(root, `count-clock-${layer}`)
      .map(face => textContent(findByClass(face, `count-clock-${side}`)[0])).join('');
    assert.deepEqual({ upper: digits('current', 'up'), lower: digits('next', 'down') }, {
      upper: '00000002', lower: '00000002',
    });
  });
}
