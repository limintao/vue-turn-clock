export type DateParams = Date | string | number;
export type TimeStackDesc = {
  day: string;
  hour: string;
  min: string;
  second: string;
  diff: number;
};

const pad = (value: number, width = 2) => String(value).padStart(width, '0');

const getLocalDateParts = (date: Date) => ({
  YYYY: pad(date.getFullYear(), 4),
  MM: pad(date.getMonth() + 1),
  DD: pad(date.getDate()),
  HH: pad(date.getHours()),
  mm: pad(date.getMinutes()),
  ss: pad(date.getSeconds()),
});

/**
 ** 将传入的时间计算出距离当前时间转化为几天几时几分几秒
 * @param target DateParams 要计算的目标时间
 * @param current DateParams 要计算的当前时间
 * @returns TimeStackDesc 转换后的对象
 */
export const getTimeCountDown = (target?: DateParams, current?: DateParams) => {
  const timeStack = {} as TimeStackDesc;
  const currentTime = new Date(current ?? Date.now());
  if (target == null) {
    const parts = getLocalDateParts(currentTime);
    timeStack.day = parts.DD;
    timeStack.hour = parts.HH;
    timeStack.min = parts.mm;
    timeStack.second = parts.ss;
    timeStack.diff = currentTime.getTime();
    return timeStack;
  }
  const targetTime = +new Date(target);
  timeStack.diff = (targetTime - currentTime.getTime()) / 1000;
  const seconds = Math.max(0, Math.ceil(timeStack.diff));
  timeStack.day = String(Math.floor(seconds / 86400)).padStart(2, '0');
  timeStack.hour = String(Math.floor(seconds / 3600) % 24).padStart(2, '0');
  timeStack.min = String(Math.floor(seconds / 60) % 60).padStart(2, '0');
  timeStack.second = String(seconds % 60).padStart(2, '0');
  return timeStack;
};

/**
 ** 格式化日期
 * @param template String // 格式
 * @param date DateParams // 要转化的时间
 * @returns String  // 格式化后的字符串
 */
export const formatDate = (
  template: string = 'YYYY-MM-DD HH:mm:ss',
  date: DateParams = Date.now()
) => {
  const localDate = new Date(date);
  if (!Number.isFinite(localDate.getTime())) return '';
  const parts = getLocalDateParts(localDate);
  return Object.entries(parts).reduce(
    (text, [token, value]) => text.split(token).join(value),
    template
  );
};
