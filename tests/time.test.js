import assert from 'node:assert/strict';
import test from 'node:test';
import { formatDate, getTimeCountDown } from '../packages/utils/util.ts';

const zero = { day: '00', hour: '00', min: '00', second: '00' };

for (const [name, target, current, expected] of [
  ['U01 剩余整秒时不多显示一秒', 2000, 1000, { second: '01', diff: 1 }],
  ['U01 最后 1 毫秒仍显示一秒', 2000, 1999, { second: '01', diff: 0.001 }],
  ['U02 到达截止时间时归零', 1000, 1000, { diff: 0 }],
  ['U03 过期 5 秒后保持归零', 1000, 6000, { diff: -5 }],
  ['U03 时间戳 0 也是有效截止时间', 0, 6000, { diff: -6 }],
  ['60 秒进位为一分钟', 60_000, 0, { min: '01', diff: 60 }],
  ['3600 秒进位为一小时', 3_600_000, 0, { hour: '01', diff: 3600 }],
  ['86400 秒进位为一天', 86_400_000, 0, { day: '01', diff: 86400 }],
]) {
  test(name, () => {
    assert.deepEqual(getTimeCountDown(target, current), { ...zero, ...expected });
  });
}

test('U04 普通时钟使用传入时间的本地日时分秒', (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: new Date(2024, 2, 4, 5, 6, 7).getTime() });
  const { day, hour, min, second } = getTimeCountDown(undefined, new Date(2025, 0, 2, 3, 4, 5));
  assert.deepEqual([day, hour, min, second], ['02', '03', '04', '05']);
});

test('U05 按目标日期的本地时间格式化一月和七月', (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: new Date(2025, 0, 2).getTime() });
  for (const [month, label] of [[0, '01'], [6, '07']]) {
    const date = new Date(2025, month, 2, 12, 34, 56);
    assert.equal(formatDate('HH:mm:ss', date), '12:34:56');
    assert.equal(formatDate('YYYY年MM月DD日 HH点mm分ss秒', date), `2025年${label}月02日 12点34分56秒`);
  }
});

test('S05 formatDate 遇到无效日期时返回空文本', () => {
  assert.equal(formatDate('YYYY-MM-DD HH:mm:ss', new Date(NaN)), '');
});
