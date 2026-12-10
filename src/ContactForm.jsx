import { useState } from 'react';

// Public endpoint on the CRM's Firebase project (functions/portfolioContact.js)
// — a plain fetch POST rather than the Firebase SDK, since this site has no
// Firebase config of its own and doesn't need one just for this.
export const CONTACT_FORM_ENDPOINT = 'https://us-central1-coding-leads-38d68.cloudfunctions.net/submitPortfolioContact';

const EMPTY_FORM = { name: '', email: '', phone: '', message: '', honeypot: '' };

export function ContactForm({ onSent, initialMessage = '', title = 'Get an honest scope estimate', copy = "Tell me what you want to build. I'll reply personally with the most sensible next step—usually within one working day." }) {
  const [form, setForm] = useState({ ...EMPTY_FORM, message: initialMessage });
  const [status, setStatus] = useState('idle'); // idle | sending | sent | error
  const [error, setError] = useState(null);

  function set(key) {
    return (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setStatus('sending');
    setError(null);
    try {
      const res = await fetch(CONTACT_FORM_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Something went wrong — please try again.');
      setStatus('sent');
      onSent?.();
    } catch (err) {
      setStatus('error');
      setError(err.message);
    }
  }

  if (status === 'sent') {
    return (
      <div className="contact-form-success">
        <h2>Message sent</h2>
        <p>Thanks — I'll get back to you shortly. If it's urgent, you can also book a call directly.</p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="contact-form">
      <h2>{title}</h2>
      <p>{copy}</p>
      <div className="form-grid">
        <label className="field">
          Name
          <input required value={form.name} onChange={set('name')} autoComplete="name" />
        </label>
        <label className="field">
          Email
          <input required type="email" value={form.email} onChange={set('email')} autoComplete="email" />
        </label>
        <label className="field">
          Phone (optional)
          <input value={form.phone} onChange={set('phone')} autoComplete="tel" />
        </label>
      </div>
      <label className="field" style={{ marginTop: 14 }}>
        What would you like to build?
        <textarea required value={form.message} onChange={set('message')} placeholder="Briefly describe your idea, who it is for, and the main thing it needs to do." />
      </label>
      {/* Honeypot — hidden from real visitors via CSS, bots that fill every input still fill this one */}
      <input
        type="text" tabIndex={-1} autoComplete="off" aria-hidden="true"
        aria-label="Leave this field blank"
        className="contact-modal-honeypot"
        value={form.honeypot} onChange={set('honeypot')}
      />
      {error && <p className="contact-modal-error">{error}</p>}
      <div className="button-row" style={{ marginTop: 16 }}>
        <button type="submit" className="button button-primary" disabled={status === 'sending'}>
          {status === 'sending' ? 'Sending…' : 'Send my project idea'}
        </button>
      </div>
    </form>
  );
}
