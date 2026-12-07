import { Share2 } from 'lucide-react';

export async function shareUrl(url: string, title: string, onResult: (msg: string) => void) {
  try {
    if (navigator.share) {
      await navigator.share({ title: `${title} - neobaraka`, text: title, url });
      return;
    }
  } catch (err: unknown) {
    const name = err && typeof err === 'object' && 'name' in err ? String((err as { name?: string }).name) : '';
    if (name === 'AbortError') return;
  }
  try {
    await navigator.clipboard.writeText(url);
    onResult('bağlantı kopyalandı');
  } catch {
    onResult(url);
  }
}

export function ShareButton({
  onClick,
  label = 'paylaş',
  className = '',
  iconOnly = false,
}: {
  onClick: () => void;
  label?: string;
  className?: string;
  iconOnly?: boolean;
}) {
  if (iconOnly) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={`nb-key nb-tip ${className}`}
        data-tip={label}
        aria-label={label}
      >
        <Share2 size={15} aria-hidden />
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-1 hover:text-metu-red ${className}`}
      title={label}
    >
      <Share2 size={14} aria-hidden />
      {label}
    </button>
  );
}
