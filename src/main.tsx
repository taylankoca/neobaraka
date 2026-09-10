import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { MathJaxContext } from 'better-react-mathjax';
import App from './App.tsx';
import './index.css';

const mathJaxConfig = {
  tex: {
    inlineMath: [['\\(', '\\)'], ['$', '$']],
    displayMath: [['\\[', '\\]'], ['$$', '$$']],
  },
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MathJaxContext version={3} config={mathJaxConfig}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </MathJaxContext>
  </StrictMode>,
);
