import { Experiment, Variant } from '@damascus/next';
import Link from 'next/link';
import { VariantNote } from './variant-note';

export default function Home() {
  return (
    <>
      <Experiment id="homepage-hero">
        <Variant name="a">
          <h1 data-testid="headline">Furniture built to outlast trends</h1>
          <VariantNote />
        </Variant>
        <Variant name="b">
          <h1 data-testid="headline">Solid wood, delivered in two weeks</h1>
          <VariantNote />
        </Variant>
      </Experiment>
      <p>Tables, chairs and shelves made to order from North American hardwoods.</p>
      <button type="button" data-dx-goal="hero-cta">
        Shop the collection
      </button>
      <p>
        <Link href="/static">A prerendered page</Link>
      </p>
    </>
  );
}
