export type MemorySearchTimeRange = {
  from: number;
  to: number;
  label: string;
};

export type MemorySearchQuery = {
  text: string;
  timeRange?: MemorySearchTimeRange;
};

const DAY_MS = 24 * 60 * 60 * 1_000;

function startOfDay(value: Date) {
  return new Date(value.getFullYear(), value.getMonth(), value.getDate()).getTime();
}

function startOfWeek(value: Date) {
  const day = value.getDay() || 7;
  return new Date(value.getFullYear(), value.getMonth(), value.getDate() - day + 1).getTime();
}

function cleanSearchText(text: string) {
  return text
    .replace(/[，,。；;：:]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function withoutMatch(text: string, match: RegExpMatchArray) {
  const index = match.index ?? 0;
  return cleanSearchText(`${text.slice(0, index)} ${text.slice(index + match[0].length)}`);
}

function calendarMonthRange(year: number, monthIndex: number, label: string): MemorySearchTimeRange {
  return {
    from: new Date(year, monthIndex, 1).getTime(),
    to: new Date(year, monthIndex + 1, 1).getTime(),
    label
  };
}

function queryWithRange(
  text: string,
  match: RegExpMatchArray,
  timeRange: MemorySearchTimeRange
): MemorySearchQuery {
  return {
    text: withoutMatch(text, match),
    timeRange
  };
}

function resolveExactDateQuery(raw: string, now: Date): MemorySearchQuery | null {
  const exactDay = raw.match(/(20\d{2})\s*(?:年|[-/.])\s*(\d{1,2})\s*(?:月|[-/.])\s*(\d{1,2})\s*日?/);
  if (exactDay) {
    const year = Number(exactDay[1]);
    const month = Number(exactDay[2]);
    const day = Number(exactDay[3]);
    const fromDate = new Date(year, month - 1, day);
    if (
      fromDate.getFullYear() === year
      && fromDate.getMonth() === month - 1
      && fromDate.getDate() === day
    ) {
      return queryWithRange(raw, exactDay, {
        from: fromDate.getTime(),
        to: new Date(year, month - 1, day + 1).getTime(),
        label: `${year}年${month}月${day}日`
      });
    }
  }

  const exactMonth = raw.match(/(?:(20\d{2})\s*(?:年|[-/.])\s*)?(\d{1,2})\s*月/)
    ?? raw.match(/(20\d{2})\s*[-/.]\s*(\d{1,2})(?!\d)(?!\s*[-/.]\s*\d)/);
  if (!exactMonth) return null;
  const month = Number(exactMonth[2]);
  if (month < 1 || month > 12) return null;
  const year = exactMonth[1]
    ? Number(exactMonth[1])
    : month > now.getMonth() + 1
      ? now.getFullYear() - 1
      : now.getFullYear();
  return queryWithRange(
    raw,
    exactMonth,
    calendarMonthRange(year, month - 1, `${year}年${month}月`)
  );
}

export function resolveMemorySearchQuery(query: string, now = Date.now()): MemorySearchQuery {
  const raw = cleanSearchText(query);
  const date = new Date(now);

  const relativeMonth = raw.match(/上个?月|前一个月/);
  if (relativeMonth) {
    const target = new Date(date.getFullYear(), date.getMonth() - 1, 1);
    return queryWithRange(raw, relativeMonth, calendarMonthRange(
      target.getFullYear(),
      target.getMonth(),
      `上个月（${target.getFullYear()}年${target.getMonth() + 1}月）`
    ));
  }

  const currentMonth = raw.match(/这个月|本月/);
  if (currentMonth) {
    return queryWithRange(
      raw,
      currentMonth,
      calendarMonthRange(date.getFullYear(), date.getMonth(), '本月')
    );
  }

  const relativeWeek = raw.match(/上周|上星期|上礼拜/);
  if (relativeWeek) {
    const thisWeek = startOfWeek(date);
    return queryWithRange(raw, relativeWeek, {
      from: thisWeek - 7 * DAY_MS,
      to: thisWeek,
      label: '上周'
    });
  }

  const currentWeek = raw.match(/这周|本周|这个星期|这个礼拜/);
  if (currentWeek) {
    return queryWithRange(raw, currentWeek, {
      from: startOfWeek(date),
      to: startOfDay(date) + DAY_MS,
      label: '本周'
    });
  }

  const recentDays = raw.match(/(?:最近|近|过去)\s*(\d{1,3})\s*天/);
  if (recentDays) {
    const days = Math.max(1, Number(recentDays[1]));
    return queryWithRange(raw, recentDays, {
      from: startOfDay(date) - (days - 1) * DAY_MS,
      to: startOfDay(date) + DAY_MS,
      label: `最近${days}天`
    });
  }

  const recentWeek = raw.match(/最近一周|近一周|过去一周/);
  if (recentWeek) {
    return queryWithRange(raw, recentWeek, {
      from: startOfDay(date) - 6 * DAY_MS,
      to: startOfDay(date) + DAY_MS,
      label: '最近一周'
    });
  }

  return resolveExactDateQuery(raw, date) ?? { text: raw };
}

export function isMemoryTimeInRange(
  createdAt: number,
  updatedAt: number,
  range?: MemorySearchTimeRange
) {
  if (!range) return true;
  return updatedAt >= range.from && createdAt < range.to;
}

function pad(value: number) {
  return String(value).padStart(2, '0');
}

function relativeTimeLabel(timestamp: number, now: number) {
  const dayDelta = Math.round((startOfDay(new Date(now)) - startOfDay(new Date(timestamp))) / DAY_MS);
  if (dayDelta === 0) return '今天';
  if (dayDelta === 1) return '昨天';
  if (dayDelta > 1 && dayDelta < 7) return `${dayDelta}天前`;
  if (dayDelta >= 7 && dayDelta < 31) return `${Math.floor(dayDelta / 7)}周前`;

  const current = new Date(now);
  const source = new Date(timestamp);
  const monthDelta = (current.getFullYear() - source.getFullYear()) * 12
    + current.getMonth() - source.getMonth();
  if (monthDelta > 0 && monthDelta < 12) return `${monthDelta}个月前`;
  if (monthDelta >= 12) return `${Math.floor(monthDelta / 12)}年前`;
  return '未来时间';
}

export function formatMemoryTimestamp(timestamp: number, now = Date.now()) {
  if (!Number.isFinite(timestamp) || timestamp <= 0) return '时间未知';
  const date = new Date(timestamp);
  const exact = [
    date.getFullYear(),
    '-',
    pad(date.getMonth() + 1),
    '-',
    pad(date.getDate()),
    ' ',
    pad(date.getHours()),
    ':',
    pad(date.getMinutes())
  ].join('');
  return `${exact}（${relativeTimeLabel(timestamp, now)}）`;
}

export function formatMemoryTimeRange(range: MemorySearchTimeRange) {
  const formatDay = (timestamp: number) => {
    const date = new Date(timestamp);
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  };
  return `${range.label} · ${formatDay(range.from)} 至 ${formatDay(range.to - 1)}`;
}
