import { useState, useSyncExternalStore } from 'react';
import { CONTACT_FORM_ENDPOINT } from './ContactForm';

// A calendar request form for discovery calls. Nothing is booked automatically:
// the visitor picks a preferred day, the times they are free that day, any other
// days that could work, and leaves a name and phone number. The request goes to
// the CRM as a lead and the owner rings back to confirm a time.

const MAX_DAYS_AHEAD = 90;
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const TIME_SLOTS = ['09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00'];
const ANY_TIME = 'Any time';
const OWNER_EMAIL_ENDPOINT = 'https://formsubmit.co/ajax/deanburt1308@gmail.com';
const CALL_REQUEST_EMAIL = 'call-request@dean-da-dev.co.uk';

const pad = (n) => String(n).padStart(2, '0');
const toIso = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`;
const parseIso = (iso) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
};
const formatLong = (iso) => parseIso(iso).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
const formatShort = (iso) => parseIso(iso).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
const formatTime = (slot) => {
  if (slot === ANY_TIME) return slot;
  const hour = Number(slot.slice(0, 2));
  return `${hour > 12 ? hour - 12 : hour}${hour >= 12 ? 'pm' : 'am'}`;
};

// "Today" is only known in the browser, so the server render and first client
// render both show a placeholder and the calendar appears once it is known.
const noopSubscribe = () => () => {};
function useToday() {
  return useSyncExternalStore(
    noopSubscribe,
    () => { const n = new Date(); return toIso(n.getFullYear(), n.getMonth(), n.getDate()); },
    () => null,
  );
}

function CalendarGrid({ today, month, mode, preferred, others, onPick, onMonth }) {
  const first = new Date(month.year, month.month, 1);
  const leading = (first.getDay() + 6) % 7; // Monday-first
  const daysInMonth = new Date(month.year, month.month + 1, 0).getDate();
  const todayDate = parseIso(today);
  const lastDate = new Date(todayDate.getFullYear(), todayDate.getMonth(), todayDate.getDate() + MAX_DAYS_AHEAD);
  const lastIso = toIso(lastDate.getFullYear(), lastDate.getMonth(), lastDate.getDate());
  const canGoBack = month.year > todayDate.getFullYear() || month.month > todayDate.getMonth();
  const canGoForward = new Date(month.year, month.month + 1, 1) <= lastDate;
  const cells = [];
  for (let i = 0; i < leading; i += 1) cells.push(<span className="call-day-blank" key={`b${i}`} />);
  for (let d = 1; d <= daysInMonth; d += 1) {
    const iso = toIso(month.year, month.month, d);
    const disabled = iso < today || iso > lastIso;
    const isPreferred = iso === preferred;
    const isOther = others.includes(iso);
    cells.push(
      <button
        type="button"
        key={iso}
        className={`call-day${isPreferred ? ' is-preferred' : ''}${isOther ? ' is-other' : ''}${iso === today ? ' is-today' : ''}`}
        disabled={disabled}
        aria-pressed={isPreferred || isOther}
        aria-label={`${formatLong(iso)}${isPreferred ? ', preferred day' : isOther ? ', other possible day' : ''}`}
        onClick={() => onPick(iso)}
      >
        {d}
      </button>,
    );
  }
  const title = first.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });

  return (
    <div className="call-calendar" data-mode={mode}>
      <div className="call-calendar-head">
        <button type="button" className="call-nav" onClick={() => onMonth(-1)} disabled={!canGoBack} aria-label="Previous month">‹</button>
        <strong aria-live="polite">{title}</strong>
        <button type="button" className="call-nav" onClick={() => onMonth(1)} disabled={!canGoForward} aria-label="Next month">›</button>
      </div>
      <div className="call-weekdays" aria-hidden="true">{WEEKDAYS.map((w) => <span key={w}>{w}</span>)}</div>
      <div className="call-days">{cells}</div>
    </div>
  );
}

export function CallRequestForm() {
  const today = useToday();
  const [month, setMonth] = useState(null);
  const [mode, setMode] = useState('preferred');
  const [preferred, setPreferred] = useState(null);
  const [others, setOthers] = useState([]);
  const [times, setTimes] = useState([]);
  const [reason, setReason] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [status, setStatus] = useState('idle'); // idle | sending | sent | error
  const [error, setError] = useState(null);

  if (!today) return <div className="call-form call-form-loading" aria-busy="true">Loading calendar…</div>;

  const shownMonth = month ?? { year: parseIso(today).getFullYear(), month: parseIso(today).getMonth() };

  function shiftMonth(delta) {
    const d = new Date(shownMonth.year, shownMonth.month + delta, 1);
    setMonth({ year: d.getFullYear(), month: d.getMonth() });
  }

  function pickDate(iso) {
    if (mode === 'preferred') {
      setPreferred(iso);
      setOthers((list) => list.filter((d) => d !== iso));
    } else if (iso !== preferred) {
      setOthers((list) => (list.includes(iso) ? list.filter((d) => d !== iso) : [...list, iso].sort()));
    }
  }

  function toggleTime(slot) {
    setTimes((list) => {
      if (slot === ANY_TIME) return list.includes(ANY_TIME) ? [] : [ANY_TIME];
      const without = list.filter((t) => t !== ANY_TIME);
      return without.includes(slot) ? without.filter((t) => t !== slot) : [...without, slot].sort();
    });
  }

  function buildMessage() {
    const lines = [
      'DISCOVERY CALL REQUEST (from the website calendar). Not confirmed - ring or message to arrange a time.',
      `Preferred day: ${formatLong(preferred)}`,
      `Free that day: ${times.map(formatTime).join(', ')}`,
      `Other days that could work: ${others.length ? others.map(formatLong).join('; ') : 'none given'}`,
      `Phone: ${phone.trim()}`,
      `Reason: ${reason.trim()}`,
    ];
    return lines.join('\n');
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    if (!preferred) return setError('Please click the day you would like the call.');
    if (!times.length) return setError('Please choose at least one time you are free that day, or “Any time”.');
    if (!reason.trim()) return setError('Please tell me briefly what the call is about.');
    if (!name.trim()) return setError('Please enter your name.');
    if (!/^\d{7,15}$/.test(phone.replace(/[\s().-]/g, '').replace(/^\+/, ''))) return setError('Please enter a phone number I can reach you on.');

    setStatus('sending');
    try {
      const message = buildMessage();
      // Email Dean directly and also save the request as a CRM lead. Either one succeeding counts.
      const emailSend = fetch(OWNER_EMAIL_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          _subject: `Call request from ${name.trim()} - ${formatShort(preferred)}`,
          _template: 'table',
          _captcha: 'false',
          _honey: honeypot,
          Name: name.trim(),
          Phone: phone.trim(),
          'Preferred day': formatLong(preferred),
          'Free that day': times.map(formatTime).join(', '),
          'Other days that could work': others.length ? others.map(formatLong).join('; ') : 'none given',
          Reason: reason.trim(),
        }),
      }).then(async (r) => { const d = await r.json().catch(() => ({})); if (!r.ok || String(d.success) === 'false') throw new Error('email failed'); });
      const crmSend = fetch(CONTACT_FORM_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim(), email: CALL_REQUEST_EMAIL, phone: phone.trim(), honeypot, message }),
      }).then(async (r) => { const d = await r.json().catch(() => ({})); if (!r.ok || !d.success) throw new Error('crm failed'); });
      const results = await Promise.allSettled([emailSend, crmSend]);
      if (results.every((r) => r.status === 'rejected')) throw new Error('Something went wrong sending your request. Please try again, or call or message me directly.');
      setStatus('sent');
    } catch (err) {
      setStatus('error');
      setError(err.message);
    }
  }

  if (status === 'sent') {
    return (
      <div className="call-form call-form-sent" role="status">
        <h3>Request sent</h3>
        <p>Thanks {name.trim().split(' ')[0]}. I&rsquo;ll get back to you on {phone.trim()} to confirm a time{preferred ? ` for ${formatLong(preferred)}` : ''}.</p>
        <p className="call-hint">Nothing is booked until I confirm it with you.</p>
      </div>
    );
  }

  return (
    <form className="call-form" onSubmit={handleSubmit} noValidate>
      <div className="call-step">
        <h3><span>1</span> Pick your day</h3>
        <div className="call-modes" role="group" aria-label="What are you choosing?">
          <button type="button" className={mode === 'preferred' ? 'is-active' : ''} aria-pressed={mode === 'preferred'} onClick={() => setMode('preferred')}>Preferred day</button>
          <button type="button" className={mode === 'other' ? 'is-active' : ''} aria-pressed={mode === 'other'} onClick={() => setMode('other')}>Other days that could work</button>
        </div>
        <CalendarGrid today={today} month={shownMonth} mode={mode} preferred={preferred} others={others} onPick={pickDate} onMonth={shiftMonth} />
        <p className="call-hint">
          {mode === 'preferred' ? 'Click the day you would most like the call.' : 'Click any other days you could do. Click a day again to remove it.'} Calls are usually Mon–Fri, 9am–5pm UK time.
        </p>
        <div className="call-chosen" aria-live="polite">
          {preferred && <span className="call-chip is-preferred">Preferred: {formatShort(preferred)}</span>}
          {others.map((iso) => (
            <button type="button" className="call-chip is-other" key={iso} onClick={() => setOthers((list) => list.filter((d) => d !== iso))} aria-label={`Remove ${formatLong(iso)}`}>
              {formatShort(iso)} <span aria-hidden="true">×</span>
            </button>
          ))}
        </div>
      </div>

      {preferred && (
        <div className="call-step">
          <h3><span>2</span> Which times are you free on {formatLong(preferred)}?</h3>
          <p className="call-hint">Choose every time that suits you. UK time.</p>
          <div className="call-times" role="group" aria-label="Times you are free">
            {[...TIME_SLOTS, ANY_TIME].map((slot) => (
              <button type="button" key={slot} className={`call-time${times.includes(slot) ? ' is-selected' : ''}`} aria-pressed={times.includes(slot)} onClick={() => toggleTime(slot)}>
                {formatTime(slot)}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="call-step">
        <h3><span>{preferred ? 3 : 2}</span> What is the call about?</h3>
        <label className="call-field">
          <span>Reason for the call</span>
          <textarea value={reason} onChange={(e) => setReason(e.target.value)} maxLength={1500} placeholder="For example: a new website for my café, or an app idea I want to talk through." />
        </label>
      </div>

      <div className="call-step">
        <h3><span>{preferred ? 4 : 3}</span> Where should I reach you?</h3>
        <div className="call-fields">
          <label className="call-field">
            <span>Your name</span>
            <input type="text" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={120} />
          </label>
          <label className="call-field">
            <span>Phone number</span>
            <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" inputMode="tel" maxLength={40} placeholder="07…" />
          </label>
        </div>
        <input type="text" name="website" value={honeypot} onChange={(e) => setHoneypot(e.target.value)} tabIndex={-1} autoComplete="off" aria-hidden="true" className="call-honeypot" />
      </div>

      {error && <p className="call-error" role="alert">{error}</p>}
      <button type="submit" className="button button-primary call-submit" disabled={status === 'sending'}>
        {status === 'sending' ? 'Sending…' : 'Request this call'}
      </button>
      <p className="call-hint">This sends a request. I&rsquo;ll get back to you to confirm a time, and nothing is booked until I do.</p>
    </form>
  );
}
