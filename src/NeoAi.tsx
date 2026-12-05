import { FormEvent } from 'react';
import { Plus } from 'lucide-react';

export default function NeoAi() {
  const hold = (event: FormEvent) => {
    event.preventDefault();
  };

  return (
    <section className="nb-ai">
      <aside className="nb-ai-side">
        <button type="button" className="nb-ai-new" disabled>
          <Plus size={15} aria-hidden />
          yeni sohbet
        </button>
        <p className="nb-ai-label">sohbetler</p>
        <p className="nb-ai-empty">pek yakında</p>
      </aside>
      <div className="nb-ai-main">
        <div className="nb-ai-stage">
          <p className="nb-ai-mark">neobaraka ai</p>
        </div>
        <form className="nb-ai-compose" onSubmit={hold}>
          <textarea value="pek yakında" readOnly disabled rows={2} aria-label="neobaraka ai" />
        </form>
      </div>
    </section>
  );
}
