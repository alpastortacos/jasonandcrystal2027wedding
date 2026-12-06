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
  if (s <= 0) return <p className="countdown">Just married! 🎉</p>;
  const d = Math.floor(s / 86400); s -= d * 86400;
  const h = Math.floor(s / 3600); s -= h * 3600;
  const m = Math.floor(s / 60); s -= m * 60;
  const unit = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  return (
    <p className="countdown" aria-live="off">
      {unit(d, 'day', 'days')} {unit(h, 'hr', 'hrs')} {unit(m, 'min', 'mins')} {unit(s, 'sec', 'secs')}
    </p>
  );
}
