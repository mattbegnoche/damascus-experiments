import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '../src/styles.css';
import './preview.css';
import { Preview } from './Preview';

const container = document.getElementById('root');
if (container === null) {
  throw new Error('The preview page has no #root element.');
}

createRoot(container).render(
  <StrictMode>
    <Preview />
  </StrictMode>,
);
