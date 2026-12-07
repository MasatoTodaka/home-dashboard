import { fetchCalendarEvents, fetchGarbage, fetchWeather } from '../api';
import { usePolling } from '../usePolling';
import { garbageStyle, upcomingGarbageDays } from '../garbage';
import { MORNING_SETTINGS, formatPrecipitation, formatRainSpans, isRainHour, judgeBike, rainSpans } from '../morning';
import Clock from './Clock';
import { BikeIcon, WeatherIcon, WindIcon } from './icons';

// バイク判定は文字で主張せず、アイコンの色だけで伝える (読み上げ用に aria-label は付ける)
const BIKE_LABELS = {
  ok: 'バイクで行ける',
  caution: 'バイクは注意',
  ng: 'バイクはやめておこう',
};

// 出かける・帰る時間帯の気温を並べる (服装を決める目安)
const TIME_SLOTS = [7, 12, 18];

function BikeCard({ weather, now }) {
  const today = weather?.daily?.[0];
  const hourly = weather?.hourly ?? [];
  const judgement = hourly.length ? judgeBike(hourly, now) : null;
  const { outingStartHour, outingEndHour } = MORNING_SETTINGS;
  const outingHours = hourly.filter((h) => h.hour >= outingStartHour && h.hour <= outingEndHour);
  const maxWind = outingHours.length ? Math.max(...outingHours.map((h) => h.windSpeed)) : null;

  return (
    <div className="panel morning-bike">
      <h2>今日の天気</h2>
      {!today && <p className="muted">読み込み中...</p>}
      {today && (
        <>
          <div className="morning-bike-body">
            <WeatherIcon code={today.weatherCode} className="morning-weather-icon" />
            <div className="morning-weather">
              <div className="morning-weather-text">{today.weatherText}</div>
              <div className="morning-weather-temp">
                <span className="temp-max">{Math.round(today.tempMax)}°</span>
                <span className="morning-weather-sep"> / </span>
                <span className="temp-min">{Math.round(today.tempMin)}°</span>
              </div>
            </div>
            {judgement && (
              <BikeIcon className={`bike-icon ${judgement.level}`} label={BIKE_LABELS[judgement.level]} />
            )}
          </div>
          <div className="morning-slots">
            {TIME_SLOTS.map((hour) => {
              const h = hourly.find((x) => x.hour === hour);
              if (!h) return null;
              return (
                <div key={hour} className="morning-slot">
                  <span className="morning-slot-label">{hour}時</span>
                  <WeatherIcon code={h.weatherCode} className="morning-slot-icon" />
                  <span className="morning-slot-value">{Math.round(h.temperature)}°</span>
                </div>
              );
            })}
            {maxWind !== null && (
              <div className="morning-slot">
                <span className="morning-slot-label">風</span>
                <WindIcon className="morning-slot-icon" />
                <span className="morning-slot-value">
                  {Math.round(maxWind)}
                  <small>m/s</small>
                </span>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

// 降水量 (mm/h) の目盛りの上限。小雨が大げさに見えないよう、最低でもこの値を満タンにする
const RAIN_CHART_MIN_SCALE = 2;

function RainChart({ weather, now }) {
  const { chartStartHour, chartEndHour } = MORNING_SETTINGS;
  const hours = (weather?.hourly ?? []).filter((h) => h.hour >= chartStartHour && h.hour <= chartEndHour);
  const currentHour = now.getHours();
  const upcoming = hours.filter((h) => h.hour >= currentHour);
  const spans = rainSpans(upcoming, chartStartHour, chartEndHour);
  const scale = Math.max(RAIN_CHART_MIN_SCALE, ...hours.map((h) => h.precipitation));
  const heightOf = (h) => `${(h.precipitation / scale) * 100}%`;
  // 数値ラベルは「これからの時間で最も降水量が多い1本」にだけ付ける
  const peak = upcoming.reduce((best, h) => (h.precipitation > (best?.precipitation ?? 0) ? h : best), null);

  return (
    <div className="panel morning-rain">
      <div className="morning-rain-header">
        <h2>今日の雨</h2>
        <span className="morning-rain-summary">
          {weather ? (spans.length ? `${formatRainSpans(spans)} に雨の予報` : '雨の心配はなさそう') : ''}
        </span>
      </div>
      {hours.length > 0 && (
        <div className="rain-chart" role="img" aria-label="1時間ごとの降水量">
          {hours.map((h) => (
            <div key={h.time} className={`rain-col${h.hour < currentHour ? ' past' : ''}`}>
              <div className="rain-bar-area">
                {h === peak && (
                  <span className="rain-peak-label" style={{ bottom: `calc(${heightOf(h)} + 4px)` }}>
                    {formatPrecipitation(h.precipitation)}
                  </span>
                )}
                <div
                  className={`rain-bar${isRainHour(h) ? ' rainy' : ''}`}
                  style={{ height: heightOf(h) }}
                />
              </div>
              <span className={`rain-hour${h.hour === currentHour ? ' now' : ''}`}>
                {h.hour === currentHour ? '今' : h.hour}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function GarbageCard({ now }) {
  const { data, error } = usePolling(fetchGarbage, 5 * 60 * 1000);
  const next = upcomingGarbageDays(data, now)[0];
  const isToday = next && next.start.getDate() === now.getDate();

  return (
    <div className="panel morning-garbage">
      <h2>ごみ出し</h2>
      {error && <p className="muted">収集日を取得できませんでした</p>}
      {data && !next && <p className="morning-big-text muted">今日・明日はなし</p>}
      {next && (
        <>
          <div className="morning-garbage-when">
            {isToday ? '今日' : '明日'}
            {data.deadline && <span className="muted"> {data.deadline}まで</span>}
          </div>
          <div className="morning-garbage-items">
            {next.items.map((name) => {
              const { label, className } = garbageStyle(name);
              return (
                <span key={name} className={`garbage-chip ${className}`}>
                  {label}
                </span>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

function formatTime(d) {
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function TodayEvents({ now }) {
  const { data, error } = usePolling(fetchCalendarEvents, 5 * 60 * 1000);
  const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const events = (data ?? []).filter((e) => new Date(e.start) < endOfToday);

  return (
    <div className="panel morning-events">
      <h2>今日の予定</h2>
      {error && <p className="error">取得エラー: {error}</p>}
      {data && events.length === 0 && <p className="muted">予定はありません</p>}
      <ul className="morning-event-list">
        {events.map((e) => (
          <li key={e.id}>
            <span className="morning-event-time">{e.allDay ? '終日' : formatTime(new Date(e.start))}</span>
            <span>{e.title}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function MorningView({ now, onDismiss }) {
  const { data: weather } = usePolling(fetchWeather, 10 * 60 * 1000);

  return (
    <div className="dashboard morning">
      <button type="button" className="morning-dismiss" onClick={onDismiss}>
        通常表示へ
      </button>
      <div className="dashboard-top">
        <Clock />
        <BikeCard weather={weather} now={now} />
      </div>
      <RainChart weather={weather} now={now} />
      <div className="dashboard-bottom">
        <GarbageCard now={now} />
        <TodayEvents now={now} />
      </div>
    </div>
  );
}
