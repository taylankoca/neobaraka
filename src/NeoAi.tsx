import { FormEvent } from 'react';

export default function NeoAi() {
  const hold = (event: FormEvent) => {
    event.preventDefault();
  };

  return (
    <section className="nb-stage">
      <div className="nb-stage-body">
        <aside className="nb-ai-side">
          <p className="nb-rail-label">neobaraka ai</p>
          <button type="button" className="nb-rail-item" disabled>
            yeni sohbet
          </button>
          <p className="nb-rail-label">sohbetler</p>
          <p className="nb-rail-empty">pek yakında</p>
        </aside>
        <div className="nb-stage-main">
          <div className="nb-topic">
            <strong>neobaraka ai</strong>
            <span>· pek yakında</span>
          </div>
          <div className="nb-ai-stage">
            <p className="nb-ai-mark">neobaraka ai</p>
            <p className="nb-ai-lead">soru buradan sorulacak. şimdilik kapalı.</p>
          </div>
          <form className="nb-dock" onSubmit={hold}>
            <div className="nb-dock-field">
              <textarea value="pek yakında" readOnly disabled rows={2} aria-label="neobaraka ai" />
              <button type="submit" className="nb-dock-send" disabled>gönder</button>
            </div>
          </form>
        </div>
      </div>
    </section>
  );
}
