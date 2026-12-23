import type { ReactElement } from 'react';
import { ICON_NAMES, Icon } from '../../src/icons';
import { Section } from './Section';

export function IconsSection(): ReactElement {
  return (
    <Section title={`Icons (${ICON_NAMES.length})`}>
      <ul className="preview__icons">
        {ICON_NAMES.map((name) => (
          <li key={name} className="preview__icon">
            <Icon name={name} />
            <span>{name}</span>
          </li>
        ))}
      </ul>
    </Section>
  );
}
