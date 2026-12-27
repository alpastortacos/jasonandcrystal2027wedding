import { useEffect, useState } from 'react';

export default function Countdown({ to }) {
  const target = Date.parse(to);
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  if (!target) return null;
  let s = Math.floor((target - now) / 1000);
  if (s <= 0) return <p className="countdown-done">Just married! 🎉</p>;
  const d = Math.floor(s / 86400); s -= d * 86400;
  const h = Math.floor(s / 3600); s -= h * 3600;
  const m = Math.floor(s / 60); s -= m * 60;
  const units = [[d, 'day', 'days'], [h, 'hr', 'hrs'], [m, 'min', 'mins'], [s, 'sec', 'secs']];
  return (
    <div className="countdown" role="timer" aria-live="off">
      {units.map(([n, one, many]) => (
        <div key={many} className="countdown-unit">
          <span className="countdown-num">{n}</span>
          <span className="countdown-label">{n === 1 ? one : many}</span>
        </div>
      ))}
    </div>
  );
}
