import type { ComponentOptionsMixin, DefineComponent, PropType } from 'vue';
import { computed, defineComponent, Fragment, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import type { DateParams, TimeStackDesc } from '../utils/util';
import { formatDate, getTimeCountDown } from '../utils/util';
import ClockItem from './clockItem';
import './style.less';

const timeKeys = ['day', 'hour', 'min', 'second'] as const;

const timeType = [Date, Number, String] as PropType<DateParams>;
const clockProps = {
  endTime: timeType, // 倒计时的时间值
  startTime: {
    type: timeType,
    default: () => Date.now(),
  }, // 设置系统当前时间
  formatter: String, // 日期格式，仅 theme 为 text 时生效
  units: {
    type: Array as PropType<string[]>,
    default: () => [':', ':', ':', ''],
  },
  theme: {
    type: String as PropType<'combine' | 'separate' | 'text'>,
    default: 'combine',
  },
  color: String, // 文字颜色
  bgColor: String, // 卡片的背景颜色
};
const clockEmits = { over: () => true };

const clock = defineComponent({
  name: 'TurnClock',
  props: clockProps,
  emits: clockEmits,
  setup(props, { emit }) {
    let timer: number | undefined;
    const newTimeFormat = ref<string>(); // 仅显示时间格式的时间
    const timeParts = ref<TimeStackDesc>();
    const timeGroups = computed(() => {
      // 单位与天、时、分、秒右对齐，再按主题拆分组内数字。
      const labels = props.units.slice(-timeKeys.length);
      const offset = timeKeys.length - labels.length;
      return labels.map((unit, index) => {
        const key = timeKeys[offset + index];
        const value = timeParts.value?.[key] ?? '00';
        return { key, unit, digits: props.theme === 'combine' ? [value] : value.split('') };
      });
    });

    /**
     ** 设置时间
     */
    const setCurrentTime = (currentTime: number, target?: number) => {
      if (props.theme === 'text' && target == null) {
        newTimeFormat.value = formatDate(props.formatter, currentTime);
      } else {
        timeParts.value = getTimeCountDown(target, currentTime);
      }
    };

    const stop = () => {
      if (timer === undefined) return;
      window.clearTimeout(timer);
      timer = undefined;
    };

    const getStartTime = () => new Date(props.startTime).getTime();
    const getEndTime = () => props.endTime == null ? undefined : new Date(props.endTime).getTime();
    let startedAt: number;

    const play = (initialTime: number, target?: number) => {
      stop();
      if (!Number.isFinite(initialTime) || (target != null && !Number.isFinite(target))) {
        newTimeFormat.value = '';
        timeParts.value = undefined;
        return;
      }

      const update = () => {
        // 按单调时钟的实际耗时校准，回调延迟或系统时间被修改时仍以初始时间为准。
        const currentTime = initialTime + Math.floor(performance.now() - startedAt);
        setCurrentTime(currentTime, target);

        if (target != null && currentTime >= target) {
          timer = undefined;
          emit('over');
          return;
        }

        // 时钟在下一整秒更新，倒计时在剩余秒数变化或到期时更新。
        const delay = target == null
          ? 1000 - new Date(currentTime).getMilliseconds()
          : (target - currentTime) % 1000;
        timer = window.setTimeout(update, delay || 1000);
      };
      update();
    };

    // 获取单位的颜色
    const getUnitColor = (): { color: string } | undefined => {
      if (props.color && props.theme === 'text') return { color: props.color };
      if (props.bgColor) return { color: props.bgColor };
    };

    onMounted(() => {
      watch([getStartTime, getEndTime], ([start, end], [previousStart]) => {
        // 只改截止时间时沿用上次校时的起点，包括倒计时结束后经过的时间。
        if (start !== previousStart) startedAt = performance.now();
        play(start, end);
      }, { immediate: true });
    });
    onBeforeUnmount(stop);

    return () => (
      <div class="count-clock-container">
        {props.theme !== 'text' || props.endTime != null ? (
          <div
            class={{ 'count-down-view': true, 'count-down-view--text': props.theme === 'text' }}
            style={props.color && { color: props.color }}
          >
            {timeGroups.value.map(({ key, unit, digits }) => (
              <Fragment key={key}>
                {digits.map((digit, index) => props.theme === 'text' ? (
                  <div class="count-down-text" style={props.color && { color: props.color }}>
                    { digit }
                  </div>
                ) : (
                  <ClockItem
                    key={digits.length - index}
                    current={digit}
                    bgColor={props.bgColor}
                    single={props.theme === 'separate'}
                  />
                ))}
                {unit && (
                  <div class="count-clock-time-unit" style={getUnitColor()}>
                    <span>{ unit }</span>
                  </div>
                )}
              </Fragment>
            ))}
          </div>
        ) : (
          <div class="count-down-text" style={props.color && { color: props.color }}>{ newTimeFormat.value }</div>
        )}
      </div>
    );
  },
});

// 仅使用 Vue 3 各版本共有的类型参数。Vue 3.0.1 不会从 emits 推导 onOver。
const TurnClock: DefineComponent<
  typeof clockProps & { onOver: PropType<() => void> },
  {}, {}, {}, {}, ComponentOptionsMixin, ComponentOptionsMixin, typeof clockEmits
> = clock;
export default TurnClock;
