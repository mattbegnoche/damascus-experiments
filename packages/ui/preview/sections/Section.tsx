import type { ReactElement, ReactNode } from 'react';

interface SectionProps {
  title: string;
  children: ReactNode;
}

export function Section({ title, children }: SectionProps): ReactElement {
  return (
    <section className="preview__section">
      <h3 className="preview__section-title">{title}</h3>
      {children}
    </section>
  );
}

interface RowProps {
  children: ReactNode;
}

export function Row({ children }: RowProps): ReactElement {
  return <div className="preview__row">{children}</div>;
}
