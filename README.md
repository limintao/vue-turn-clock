# vue-turn-clock  [![License: MITNC-1.0](https://img.shields.io/badge/license-MITNC--1.0-blue.svg)](https://github.com/limintao/vue-turn-clock/blob/master/LICENSE) [![npm version](https://img.shields.io/npm/v/vue-turn-clock.svg?style=flat)](https://www.npmjs.com/package/vue-turn-clock) [![npm](https://img.shields.io/npm/dt/vue-turn-clock.svg)](https://www.npmjs.com/package/vue-turn-clock)

这是一个简单的翻页倒计时组件，也可以是展示当前时间！

- 💪 支持 Vue 3 组合式 API
- 🔥 使用 TypeScript 编写

### 效果预览

![Playground 中的组合翻页、逐位翻页和纯文本倒计时，以及本机与模拟服务器的时间对比](./example/playground.png)

在仓库根目录安装依赖后运行 `npm run dev`，打开终端显示的地址，即可切换倒计时时长、重新计时或调整模拟服务器的时间偏差。

### 安装

With NPM:
```
npm install vue-turn-clock
```
With Yarn:
```
yarn add vue-turn-clock
```
With PNPM:
```
pnpm add vue-turn-clock
```

### 快速开始：1 分钟倒计时

将下面的代码复制到 Vue 3 项目的 `App.vue`。页面打开后开始倒计时，点击「重新计时」可以随时开始新的一分钟。

```vue
<script setup>
import { computed, ref } from 'vue';
import TurnClock from 'vue-turn-clock';
import 'vue-turn-clock/style.css';

const startTime = ref(Date.now());
const endTime = computed(() => startTime.value + 60000);
const overCount = ref(0);

function restart() {
  startTime.value = Date.now();
}
</script>

<template>
  <TurnClock :start-time="startTime" :end-time="endTime" @over="overCount++" />
  <button type="button" @click="restart">重新计时</button>
  <output>已结束 {{ overCount }} 次</output>
</template>
```

每轮开始时只读取一次当前时间，`endTime` 由同一个起点加上 60000 毫秒得到。点击按钮更新起点后，`computed` 才会重新计算截止时间。避免在模板中直接绑定 `Date.now() + 60000`，否则父组件重新渲染时会推迟截止时间。

浏览器的 ESM 入口会自动引入样式，使用该入口时可省略示例中的 CSS 导入。需要手动加载时，在客户端入口引入一次 `vue-turn-clock/style.css` 即可。也可以在应用入口调用 `app.use(TurnClock)` 全局注册组件。

### 参数配置

| 名称 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `startTime` | Date / Number / String | 实例创建时的 `Date.now()` | 计时起点。可传入服务器返回的当前时间，之后按实际经过的时间走时。 |
| `endTime` | Date / Number / String | 未设置 | 倒计时的截止时刻。省略或设为 `null`、`undefined` 时显示普通时钟。 |
| `formatter` | String | `YYYY-MM-DD HH:mm:ss` | 仅用于 `text` 普通时钟。按本地时区显示，支持区分大小写的 `YYYY`、`MM`、`DD`、`HH`、`mm`、`ss`。 |
| `units` | String[] | `[':', ':', ':', '']` | 翻页时钟和所有倒计时中，每组数字后面的单位或分隔符。 |
| `theme` | String | `combine` | `combine` 每组数字一起翻页，`separate` 每位数字单独翻页，`text` 显示纯文本。 |
| `color` | String | 未设置 | 数字或文本的颜色。 |
| `bgColor` | String | 未设置 | 翻页卡片的背景色和分隔符颜色。 |

### 计时与事件

- **时间输入**：`startTime` 和 `endTime` 接受 `Date` 对象、毫秒时间戳或 `new Date()` 可解析的字符串。数字用 `:` 绑定，例如 `:end-time="0"` 是有效的时间戳。倒计时剩余不足一秒时仍显示 `01`，到期归零。
- **重新计时**：运行中或结束后，将 `endTime` 改为新的未来时刻即可重新倒计时。只改 `endTime` 会保留上次校时以来经过的时间；修改 `startTime` 会立即重新校时。移除 `endTime` 可切回普通时钟。
- **`over` 事件**：每轮倒计时到期时触发一次，无参数。挂载或更新时间时若已到期，立即归零并触发一次。提前替换截止时间会取消旧一轮，普通时钟不会触发 `over`。
- **无效输入**：任一时间无法解析时，组件暂停计时，不触发 `over`。`text` 普通时钟显示空白，翻页时钟和所有倒计时显示零占位。改回有效时间后自动恢复。
- **单位与位数**：`units` 按天、时、分、秒从右对齐，超过四项只取最后四项。传 `['分', '秒']` 只显示分和秒，小时不会折算成分钟。空字符串保留数字并隐藏该组的单位。普通翻页时钟的第一组默认显示当月几号。

### 主题示例

可用下表中的标签替换上例的 `<TurnClock />`。倒计时沿用上例的 `startTime` 和 `endTime`；如需统计结束次数，请保留 `@over="overCount++"`。

| 代码 | 效果 |
| --- | --- |
| `<TurnClock />` | 组合翻页时钟 |
| `<TurnClock theme="separate" />` | 逐位翻页时钟 |
| `<TurnClock :start-time="startTime" :end-time="endTime" theme="combine" bg-color="rgb(35, 45, 55)" />` | 组合翻页倒计时 |
| `<TurnClock :start-time="startTime" :end-time="endTime" theme="separate" bg-color="rgb(35, 45, 55)" />` | 逐位翻页倒计时 |
| `<TurnClock theme="text" />` | 文本时钟 |
| `<TurnClock theme="text" formatter="YYYY年MM月DD日 HH点mm分ss秒" />` | 中文日期格式 |
| `<TurnClock :start-time="startTime" :end-time="endTime" theme="text" :units="['天', '时', '分', '秒']" />` | 带中文单位的文本倒计时 |

* 有什么问题欢迎随时提Issues！😊
