<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import TurnClock from '../packages';

const themes = [
  { name: 'combine', label: '组合翻页', color: '#26272b' },
  { name: 'separate', label: '逐位翻页', color: '#d94b20' },
  { name: 'text', label: '纯文本', color: undefined },
] as const;
const overCount = reactive({ combine: 0, separate: 0, text: 0 });
const duration = ref(60);
const startTime = ref(Date.now());
const endTime = computed(() => startTime.value + duration.value * 1000);

function restart(seconds: number) {
  duration.value = seconds;
  startTime.value = Date.now();
}

// 仅在切换偏差时模拟服务器返回的时间戳，后续走时由组件负责。
const offsetMinutes = ref(5);
const serverTime = computed(() => Date.now() + offsetMinutes.value * 60_000);
</script>

<template>
  <header>
    <strong>
      <img src="./clock.svg" width="32" height="32" alt="" />
      vue-turn-clock
    </strong>
    <a href="https://github.com/limintao/vue-turn-clock">GitHub ↗</a>
  </header>

  <main>
    <div class="toolbar">
      <h1>翻页倒计时</h1>
      <div class="presets" role="group" aria-label="选择时长并重新计时">
        <button v-for="seconds in [5, 30, 60]" :key="seconds"
          :aria-pressed="duration === seconds" @click="restart(seconds)">
          {{ seconds === 60 ? '1 分钟' : `${seconds} 秒` }}
        </button>
      </div>
      <button class="restart" @click="restart(duration)">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M3 4v6h6M3 10a9 9 0 1 1 2 8" />
        </svg>
        重新计时
      </button>
    </div>

    <section class="themes" aria-label="主题对比">
      <article v-for="theme in themes" :key="theme.name">
        <div>
          <h2>{{ theme.label }}</h2>
          <code>{{ theme.name }}</code>
        </div>
        <TurnClock
          :theme="theme.name"
          :bg-color="theme.color"
          :units="theme.name === 'text' ? ['时', '分', '秒'] : [':', ':', '']"
          :start-time="startTime"
          :end-time="endTime"
          :aria-hidden="theme.name !== 'text'"
          @over="overCount[theme.name]++"
        />
        <output>over <b>{{ overCount[theme.name] }}</b> 次</output>
      </article>
    </section>

    <section class="sync" aria-label="服务器校时">
      <div>
        <h2>服务器校时</h2>
        <code>startTime</code>
      </div>
      <div class="clocks">
        <div>本机时间<TurnClock theme="text" formatter="HH:mm:ss" /></div>
        <div>模拟服务器<TurnClock theme="text" formatter="HH:mm:ss" :start-time="serverTime" /></div>
      </div>
      <select v-model="offsetMinutes" aria-label="模拟服务器时间偏差">
        <option :value="5">快 5 分钟</option>
        <option :value="0">与本机同步</option>
        <option :value="-5">慢 5 分钟</option>
      </select>
    </section>
  </main>
</template>

<style src="./style.css"></style>
