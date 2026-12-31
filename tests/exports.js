import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import { build } from 'vite';

const require = createRequire(import.meta.url);

test('E01 公开样式路径能解析到组件 CSS', () => {
  const path = require.resolve('vue-turn-clock/style.css');
  assert.match(readFileSync(path, 'utf8'), /\.count-clock-container\b/);
});

test('E02 CommonJS 在无 DOM 环境中直接返回可安装的组件', () => {
  const clock = require('vue-turn-clock');
  assert.equal(clock.name, 'TurnClock');
  assert.equal(typeof clock.install, 'function');
});

test('E03 Node 原生 ESM 能默认导入组件', async () => {
  const { default: clock } = await import('vue-turn-clock');
  assert.equal(clock.name, 'TurnClock');
  assert.equal(typeof clock.install, 'function');
});

test('S07 浏览器打包时组件入口自动引入样式', async () => {
  // 由 Vite 按浏览器条件解析包根目录，避免直接指定某个构建产物。
  const { output } = await build({
    configFile: false,
    logLevel: 'error',
    build: {
      write: false,
      rolldownOptions: { input: process.cwd(), external: ['vue'] },
    },
  });
  const css = output.find(file => file.fileName.endsWith('.css'));
  assert.ok(css, '浏览器构建缺少 CSS');
  assert.match(css.source, /\.count-clock-container\b/);
});
