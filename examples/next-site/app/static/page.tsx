import { Experiment, Variant } from '@damascus/next';
import Link from 'next/link';

// Built ahead of time: there is no request to read, so every visitor sees control.
export const dynamic = 'force-static';

export default function StaticPage() {
  return (
    <>
      <Experiment id="homepage-hero">
        <Variant name="a">
          <h1 data-testid="headline">Furniture built to outlast trends</h1>
        </Variant>
        <Variant name="b">
          <h1 data-testid="headline">Solid wood, delivered in two weeks</h1>
        </Variant>
      </Experiment>
      <p>This page is built ahead of time, so every visitor sees the control.</p>
      <p>
        <Link href="/">Back home</Link>
      </p>
    </>
  );
}
