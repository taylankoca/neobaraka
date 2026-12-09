import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ComponentType,
  type ReactNode,
} from 'react';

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
    children?: ReactNode;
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

const JaxCtx = createContext<JaxModule | null>(null);

export function MathProvider({ children }: { children: ReactNode }) {
  const existing = useContext(JaxCtx);
  const [jax, setJax] = useState<JaxModule | null>(existing);

  useEffect(() => {
    if (existing) return;
    let live = true;
    loadJax().then((mod) => {
      if (live) setJax(mod);
    }).catch(() => undefined);
    return () => {
      live = false;
    };
  }, [existing]);

  if (existing) return <>{children}</>;
  if (!jax) return <>{children}</>;

  const { MathJaxContext } = jax;
  return (
    <JaxCtx.Provider value={jax}>
      <MathJaxContext version={3} config={mathJaxConfig}>
        {children}
      </MathJaxContext>
    </JaxCtx.Provider>
  );
}

function hasDelimiters(tex: string) {
  return /\\\(|\\\[|\$\$|\$/.test(tex);
}

export default function MathView({
  tex,
  display = false,
  wrap,
}: {
  tex: string;
  display?: boolean;
  /** When false, tex is already delimited (\(…\) / \[…\] / $…$). */
  wrap?: boolean;
}) {
  const shared = useContext(JaxCtx);
  const [local, setLocal] = useState<JaxModule | null>(null);
  const shouldWrap = wrap ?? !hasDelimiters(tex);
  const body = shouldWrap
    ? (display ? `\\[${tex}\\]` : `\\(${tex}\\)`)
    : tex;

  useEffect(() => {
    if (shared) return;
    let live = true;
    loadJax().then((mod) => {
      if (live) setLocal(mod);
    }).catch(() => undefined);
    return () => {
      live = false;
    };
  }, [shared]);

  const jax = shared || local;
  const className = display ? 'nb-math-block' : 'nb-math-inline';

  if (!jax) {
    return <span className={className}>{tex}</span>;
  }

  const { MathJax, MathJaxContext } = jax;
  const node = (
    <MathJax
      key={body}
      dynamic
      // Only force inline when we wrapped pure TeX; mixed delimited strings keep their own \(…\) / \[…\].
      inline={shouldWrap ? !display : false}
      hideUntilTypeset="every"
      className={className}
    >
      {body}
    </MathJax>
  );

  if (shared) return node;

  return (
    <MathJaxContext version={3} config={mathJaxConfig}>
      {node}
    </MathJaxContext>
  );
}

/** Renders plain text with embedded \\(…\\) / \\[…\\] / $…$ math, or bare TeX. */
export function MathText({ text, className }: { text: string; className?: string }) {
  if (!text.includes('\\') && !text.includes('$')) {
    return <span className={className}>{text}</span>;
  }
  return (
    <span className={className}>
      <MathView tex={text} display={false} wrap={!hasDelimiters(text)} />
    </span>
  );
}
