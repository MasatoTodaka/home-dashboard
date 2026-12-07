// ごみの種類ごとの表示名と色。市の表記は長いものがあるので短くする。
// short は1週間表示の狭い枠に入れるための、さらに短い表記
const GARBAGE_STYLES = {
  可燃ごみ: { label: '可燃ごみ', short: '可燃', className: 'burnable' },
  プラスチック製容器包装: { label: 'プラ容器', short: 'プラ', className: 'plastic' },
  不燃ごみ: { label: '不燃ごみ', short: '不燃', className: 'nonburnable' },
  '空き缶・金属類': { label: '缶・金属', short: '缶・金属', className: 'metal' },
  ペットボトル: { label: 'ペットボトル', short: 'ペット', className: 'pet' },
  町内回収資源: { label: '町内回収資源', short: '資源', className: 'resource' },
};

export function garbageStyle(name) {
  return GARBAGE_STYLES[name] ?? { label: name, short: name, className: 'other' };
}

function parseLocalDate(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function todayDeadlineOf(data, today) {
  if (!data?.deadline) return null;
  const [h, m] = data.deadline.split(':').map(Number);
  return new Date(today.getFullYear(), today.getMonth(), today.getDate(), h, m);
}

// 今日から7日分を、収集のない日も含めて1日1件で返す。
// 今日の分は出す締切を過ぎたら passed: true にする (表示を薄くするため)
export function garbageWeek(data, now = new Date()) {
  if (!data?.days) return [];

  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const deadline = todayDeadlineOf(data, today);
  const itemsByTime = new Map(data.days.map((day) => [parseLocalDate(day.date).getTime(), day.items]));

  return Array.from({ length: 7 }, (_, i) => {
    const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i);
    return {
      date,
      isToday: i === 0,
      passed: i === 0 && deadline !== null && now >= deadline,
      items: itemsByTime.get(date.getTime()) ?? [],
    };
  });
}

// 朝モードで出す「今日(出す締切まで)」と「明日」の収集日
export function upcomingGarbageDays(data, now = new Date()) {
  if (!data?.days) return [];

  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const tomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
  const todayDeadline = todayDeadlineOf(data, today);

  return data.days
    .map((day) => ({ ...day, start: parseLocalDate(day.date) }))
    .filter(({ start }) => {
      if (start.getTime() === today.getTime()) return !todayDeadline || now < todayDeadline;
      return start.getTime() === tomorrow.getTime();
    });
}
