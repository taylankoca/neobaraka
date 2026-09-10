import { ReactNode } from 'react';
import { createPortal } from 'react-dom';

export default function Modal({
  title,
  onClose,
  children,
  wide,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  return createPortal(
    <div className="nb-modal-backdrop" onClick={onClose} role="presentation">
      <div
        className={`nb-modal ${wide ? 'nb-modal-wide' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="nb-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="nb-modal-head">
          <h3 id="nb-modal-title">{title}</h3>
          <button type="button" className="nb-modal-close" onClick={onClose}>
            kapat
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}
