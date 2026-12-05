import { useEffect, useState, type ComponentType, type ReactNode } from 'react';

const mathJaxConfig = {
  tex: {
    inlineMath: [['\\(', '\\)'], ['$', '$']],
    displayMath: [['\\[', '\\]'], ['$$', '$$']],
  },
};

type JaxModule = {
  MathJax: ComponentType<{
    dynamic?: boolean;
    inline?: boolean;
    hideUntilTypeset?: 'first' | 'every';
    className?: string;
    children?: string;
  }>;
  MathJaxContext: ComponentType<{
    version?: number;
    config?: typeof mathJaxConfig;
    children?: ReactNode;
  }>;
};

let loading: Promise<JaxModule> | null = null;

function loadJax() {
  if (!loading) {
    loading = import('better-react-mathjax').then((mod) => ({
      MathJax: mod.MathJax,
      MathJaxContext: mod.MathJaxContext,
    }));
  }
  return loading;
}

export default function MathView({ tex, display }: { tex: string; display: boolean }) {
  const [jax, setJax] = useState<JaxModule | null>(null);

  useEffect(() => {
    let live = true;
    loadJax().then((mod) => {
      if (live) setJax(mod);
    }).catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);

  if (!jax) {
    return <span className={display ? 'nb-math-block' : 'nb-math-inline'}>{tex}</span>;
  }

  const { MathJax, MathJaxContext } = jax;
  return (
    <MathJaxContext version={3} config={mathJaxConfig}>
      <MathJax
        dynamic
        inline={!display}
        hideUntilTypeset="first"
        className={display ? 'nb-math-block' : 'nb-math-inline'}
      >
        {display ? `\\[${tex}\\]` : `\\(${tex}\\)`}
      </MathJax>
    </MathJaxContext>
  );
}
