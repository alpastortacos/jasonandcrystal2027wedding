import { useEffect, useState } from 'react';
import { useContent } from '../ContentContext.jsx';
import RichText from './RichText.jsx';

/** The "Message from the Couple" popup. It shows once per browser session and only when the Sheet has a message. */
export default function CoupleMessage() {
  const { settings } = useContent();
  const message = settings.popup_message;
  const [open, setOpen] = useState(() => Boolean(message) && !sessionStorage.getItem('popup-seen'));

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === 'Escape' && close();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  function close() {
    sessionStorage.setItem('popup-seen', '1');
    setOpen(false);
  }

  if (!open || !message) return null;
  return (
    <div className="modal-backdrop" onClick={close}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="popup-title" onClick={(e) => e.stopPropagation()}>
        <button className="modal-x" aria-label="Close" onClick={close}>×</button>
        <h2 id="popup-title" className="modal-title">{settings.popup_title || 'Message from the Couple'}</h2>
        <div onClick={(e) => e.target.tagName === 'A' && close()}>
          <RichText text={message} />
        </div>
        <button className="btn" onClick={close} autoFocus>Continue</button>
      </div>
    </div>
  );
}
