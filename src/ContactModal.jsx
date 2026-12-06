import { useState } from 'react';
import { ContactModalContext } from './contactModalContext';
import { ContactForm } from './ContactForm';

function ContactModal({ onClose, initialMessage }) {
  return (
    <div className="contact-modal-overlay" role="dialog" aria-modal="true" aria-label="Request a quote" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="contact-modal">
        <button type="button" className="contact-modal-close" aria-label="Close" onClick={onClose}>×</button>
        <ContactForm onSent={() => {}} initialMessage={initialMessage} />
      </div>
    </div>
  );
}

export function ContactModalProvider({ children }) {
  const [open, setOpen] = useState(false);
  const [initialMessage, setInitialMessage] = useState('');
  // Existing callers pass the click event straight in (onClick={openContactModal}),
  // so only a string is treated as a prefilled message.
  const openModal = (prefill) => {
    setInitialMessage(typeof prefill === 'string' ? prefill : '');
    setOpen(true);
  };
  return (
    <ContactModalContext.Provider value={openModal}>
      {children}
      {open && <ContactModal onClose={() => setOpen(false)} initialMessage={initialMessage} />}
    </ContactModalContext.Provider>
  );
}
