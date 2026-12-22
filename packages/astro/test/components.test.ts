import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, it } from 'vitest';
import Echo from './fixtures/Echo.astro';
import Hero from './fixtures/Hero.astro';
import { VID } from './helpers';

describe('<Experiment> and <Variant>', () => {
  it("render only the visitor's variant, inside the marker", async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(Hero, {
      locals: {
        damascus: {
          assignments: {
            'homepage-hero': { variant: 'b', period: 2, counted: true, forced: false },
          },
          vid: VID,
        },
      },
    });
    expect(html).toContain(
      '<div data-dx-exp="homepage-hero" data-dx-variant="b" data-dx-period="2" data-dx-count style="display:contents"><h1>Bold headline</h1></div>',
    );
    expect(html).not.toContain('Control headline');
    expect(html).not.toContain('@dx-variant');
  });

  it('render bare control when no middleware ran', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(Hero);
    expect(html).toContain('<h1>Control headline</h1>');
    expect(html).not.toContain('Bold headline');
    expect(html).not.toContain('data-dx-exp');
  });

  it('ignore variant markers forged in an echoed attribute', async () => {
    const container = await AstroContainer.create();
    const payload = '<img src=x onerror=alert(1)>';
    const html = await container.renderToString(Echo, {
      props: {
        campaign: `<!--/@dx-variant:a--><!--@dx-variant:b-->${payload}<!--/@dx-variant:b-->`,
      },
      locals: {
        damascus: {
          assignments: {
            'homepage-hero': { variant: 'b', period: 2, counted: false, forced: true },
          },
          vid: VID,
        },
      },
    });
    expect(html).toContain('<h1>Bold headline</h1>');
    expect(html).not.toContain(payload);
  });
});
