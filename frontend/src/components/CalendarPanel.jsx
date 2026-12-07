import { fetchCalendarEvents, fetchGarbage } from '../api';
import { usePolling } from '../usePolling';
import { garbageStyle, garbageWeek } from '../garbage';

// 予定欄に出す件数。下段の高さはこの件数が収まるように決まる
const MAX_EVENTS = 3;

const WEEKDAYS_JA = ['日', '月', '火', '水', '木', '金', '土'];

function formatDate(d) {
  return `${d.getMonth() + 1}/${d.getDate()}(${WEEKDAYS_JA[d.getDay()]})`;
}

function formatTime(d) {
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function isSameDay(a, b) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

function formatEventTime(event) {
  const start = new Date(event.start);
  const rawEnd = event.end ? new Date(event.end) : start;
  // 終日予定のDTENDは翌日00:00を指す(排他的)ため、実際の最終日にするには1日引く
  const end = event.allDay ? new Date(rawEnd.getTime() - 24 * 60 * 60 * 1000) : rawEnd;
  const multiDay = !isSameDay(start, end);

  if (event.allDay) {
    return multiDay ? `${formatDate(start)}〜${formatDate(end)} 終日` : `${formatDate(start)} 終日`;
  }

  return multiDay
    ? `${formatDate(start)} ${formatTime(start)}〜${formatDate(end)} ${formatTime(end)}`
    : `${formatDate(start)} ${formatTime(start)}`;
}

// 今日から1週間のごみ収集日を横一列に並べる。収集のない日は空欄
function GarbageWeek({ week }) {
  return (
    <ol className="garbage-week">
      {week.map((day) => (
        <li
          key={day.date.getTime()}
          className={`garbage-week-day${day.isToday ? ' today' : ''}${day.passed ? ' passed' : ''}`}
        >
          <span className={`garbage-week-label wd-${day.date.getDay()}`}>
            {day.isToday ? '今日' : `${day.date.getDate()}(${WEEKDAYS_JA[day.date.getDay()]})`}
          </span>
          {day.items.map((name) => {
            const { short, className } = garbageStyle(name);
            return (
              <span key={name} className={`garbage-chip ${className}`}>
                {short}
              </span>
            );
          })}
        </li>
      ))}
    </ol>
  );
}

export default function CalendarPanel({ now }) {
  const { data, error } = usePolling(fetchCalendarEvents, 5 * 60 * 1000);
  // ごみ収集日の取得失敗は予定の表示を妨げないよう、エラー表示せず単に出さない
  const { data: garbage } = usePolling(fetchGarbage, 5 * 60 * 1000);
  const week = garbageWeek(garbage, now);

  return (
    <div className="panel calendar-panel">
      <div className="calendar-header">
        <h2>予定</h2>
        {garbage?.deadline && <span className="garbage-deadline">ごみは朝{garbage.deadline}まで</span>}
      </div>
      {week.length > 0 && <GarbageWeek week={week} />}
      <div className="calendar-events">
        {error && <p className="error">取得エラー: {error}</p>}
        {!data && !error && <p>読み込み中...</p>}
        {data && data.length === 0 && <p className="muted">今月の予定はありません</p>}
        {data?.length > 0 && (
          <ul className="event-list">
            {data.slice(0, MAX_EVENTS).map((event) => (
              <li key={event.id} className="event-item">
                <span className="event-date-bar">{formatEventTime(event)}</span>
                <span className="event-title-bar">{event.title}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
