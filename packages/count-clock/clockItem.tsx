import { defineComponent, ref, toRefs } from 'vue';
import './style.less';

export default defineComponent({
  props: {
    current: {
      type: [Number, String],
      default: 0,
    },
    single: {
      type: Boolean,
      default: false,
    },
    bgColor: String,
  },
  setup(props) {
    const { current, single } = toRefs(props);
    const prevNumber = ref<number | string>(current.value);

    // 翻页期间可多次重设，动画结束时直接同步到最新数字。
    const onAnimateEnd = () => {
      prevNumber.value = current.value;
    };

    return () => (
      <div
        class={{
          animation: prevNumber.value !== current.value,
          single: single.value,
          'count-item-view': true,
        }}
      >
        <div class="count-clock-current" style={props.bgColor && { 'background-color': props.bgColor }}>
          <div
            class="count-clock-up"
            onAnimationend={onAnimateEnd}
          >
            { prevNumber.value }
          </div>
          <div class="count-clock-down">{ prevNumber.value }</div>
        </div>
        <div class="count-clock-halving-line"></div>
        <div class="count-clock-next" style={props.bgColor && { 'background-color': props.bgColor }}>
          <div class="count-clock-up">{ current.value }</div>
          <div class="count-clock-down">{ current.value }</div>
        </div>
      </div>
    );
  },
});
