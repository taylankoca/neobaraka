import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ComponentType,
  type ReactNode,
} from 'react';

const mathJaxConfig = {
  tex: {
    inlineMath: [['\\(', '\\)'], ['$', '$']],
    displayMath: [['\\[', '\\]'], ['$$', '$$']],
  },
  options: {
    enableMenu: false,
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

export default function MathView({
  tex,
  display = false,
}: {
  tex: string;
  display?: boolean;
}) {
  const shared = useContext(JaxCtx);
  const [local, setLocal] = useState<JaxModule | null>(null);
  const body = display ? `\\[${tex}\\]` : `\\(${tex}\\)`;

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
      inline={!display}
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

/** Split mixed prose + LaTeX and typeset each math chunk on its own. */
export function MathText({ text, className }: { text: string; className?: string }) {
  const nodes = useMemo(() => {
    if (!text) return [''];
    if (!/[\\$]/.test(text)) return [text];

    const re = /\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\\\([\s\S]+?\\\)|\$[^$\n]+?\$/g;
    const out: ReactNode[] = [];
    let last = 0;
    let match: RegExpExecArray | null;
    while ((match = re.exec(text))) {
      if (match.index > last) out.push(text.slice(last, match.index));
      const chunk = match[0];
      let display = false;
      let inner = chunk;
      if (chunk.startsWith('$$')) {
        display = true;
        inner = chunk.slice(2, -2);
      } else if (chunk.startsWith('\\[')) {
        display = true;
        inner = chunk.slice(2, -2);
      } else if (chunk.startsWith('\\(')) {
        inner = chunk.slice(2, -2);
      } else if (chunk.startsWith('$')) {
        inner = chunk.slice(1, -1);
      }
      out.push(
        <span key={`m-${match.index}-${inner}`} className={display ? 'nb-math-block' : 'nb-math-inline'}>
          <MathView tex={inner} display={display} />
        </span>,
      );
      last = match.index + chunk.length;
    }
    if (last < text.length) out.push(text.slice(last));
    return out;
  }, [text]);

  return <span className={className}>{nodes}</span>;
}
