import type { ReactElement } from 'react';
import { ActionsSection } from './sections/ActionsSection';
import { DataSection } from './sections/DataSection';
import { FormsSection } from './sections/FormsSection';
import { IconsSection } from './sections/IconsSection';
import { MessagesSection } from './sections/MessagesSection';

type Theme = 'light' | 'dark';

const THEMES: readonly Theme[] = ['light', 'dark'];
const THEME_NAMES: Readonly<Record<Theme, string>> = { light: 'Light', dark: 'Dark' };

interface PaneProps {
  theme: Theme;
}

function Pane({ theme }: PaneProps): ReactElement {
  return (
    <section className="dx-root preview__pane" data-theme={theme} aria-label={THEME_NAMES[theme]}>
      <h2 className="preview__pane-title">{THEME_NAMES[theme]}</h2>
      <ActionsSection />
      <FormsSection />
      <DataSection />
      <MessagesSection />
      <IconsSection />
    </section>
  );
}

/** Every component, in the light and dark themes side by side. */
export function Preview(): ReactElement {
  return (
    <div className="preview">
      <h1 className="dx-visually-hidden">@damascus/ui components</h1>
      {THEMES.map((theme) => (
        <Pane key={theme} theme={theme} />
      ))}
    </div>
  );
}
