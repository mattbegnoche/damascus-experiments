import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Goal } from '../src/api/schemas';
import { SIGNED_IN, type StubRoutes, sentBodies, stubApi } from './support/api';
import {
  DEMO_FORM,
  FINDING_EXPERIMENTS,
  fakeFindings,
  finishedResults,
  HERO,
  HERO_ANALYSIS,
  HERO_FINDING,
  HERO_RESULTS,
  LOGOS,
  NAV,
  NAV_FINDING,
  SITE_FINDINGS,
} from './support/findings';
import { EXPERIMENTS, NOW, RUNNING, SITE } from './support/fixtures';
import { CLICK_GOAL } from './support/goals';
import { renderApp } from './support/render';
import { goalResult } from './support/results';
import { fakeWorker } from './support/worker';

const NOW_ISO = new Date(NOW).toISOString();
/** The goal the hero test counted, still on the site. */
const DEMO_FORM_GOAL: Goal = {
  ...CLICK_GOAL,
  id: 'goal_demo_form',
  key: 'demo-form',
  name: 'Demo Form Submission',
};
const SAVE_KEY = `PUT /api/experiments/${HERO.id}/finding`;

/** The page beside the sidebar. */
function page() {
  return within(screen.getByRole('main'));
}

function experimentPath(experimentId: string): string {
  return `/sites/${SITE.id}/experiments/${experimentId}`;
}

function texts(elements: readonly HTMLElement[]): (string | null)[] {
  return elements.map((element) => element.textContent);
}

/** The text of each item listed in one of the page's sections. */
function items(section: string): (string | null)[] {
  return texts(within(page().getByRole('region', { name: section })).getAllByRole('listitem'));
}

/** Signed in to a Worker with the site's finished tests and what was written about them. */
function stubFindings(routes: StubRoutes = {}, findings = SITE_FINDINGS) {
  return stubApi({
    ...SIGNED_IN,
    [`GET /api/sites/${SITE.id}/experiments`]: { data: [...EXPERIMENTS, ...FINDING_EXPERIMENTS] },
    [`GET /api/experiments/${HERO.id}/results`]: { data: HERO_RESULTS },
    [`GET /api/experiments/${NAV.id}/results`]: { data: finishedResults(NAV) },
    [`GET /api/experiments/${LOGOS.id}/results`]: { data: finishedResults(LOGOS) },
    ...fakeFindings(FINDING_EXPERIMENTS, findings, NOW_ISO),
    ...routes,
  });
}

async function openHero(search = '') {
  const app = renderApp(`${experimentPath(HERO.id)}${search}`);
  await screen.findByRole('main');
  return app;
}

async function editFinding(user: ReturnType<typeof renderApp>['user']): Promise<HTMLElement> {
  await user.click(await page().findByRole('button', { name: 'Edit Finding' }));
  return screen.getByRole('dialog', { name: 'Edit the Finding' });
}

describe('findings', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('drafts the next test from an idea, starting from what this one taught', async () => {
    stubFindings({ [`GET /api/sites/${SITE.id}/goals`]: { data: [CLICK_GOAL, DEMO_FORM_GOAL] } });
    const { user } = await openHero();
    const [idea = ''] = HERO_FINDING.next;

    await user.click(await page().findByRole('button', { name: 'Draft Test', description: idea }));
    const sheet = within(await screen.findByRole('dialog', { name: /^New Experiment/ }));

    expect(sheet.getByRole('textbox', { name: 'Name' })).toHaveProperty('value', idea);
    expect(sheet.getByRole('textbox', { name: 'Key' })).toHaveProperty(
      'value',
      'use-outcome-first-wording-in-the-pricing-page-heading',
    );
    expect(sheet.getByRole('textbox', { name: 'Hypothesis' })).toHaveProperty(
      'value',
      'Builds on “Homepage hero headline”: Naming the outcome beat naming the product.',
    );
    await user.click(sheet.getByRole('button', { name: 'Continue to Variants' }));
    await user.click(await sheet.findByRole('button', { name: 'Continue to Goal' }));
    expect(await sheet.findByRole('combobox', { name: 'Goal' })).toHaveProperty(
      'value',
      'demo-form',
    );
  });

  it('opens a finished test on what it taught', async () => {
    stubFindings();
    await openHero();

    const finding = await page().findByRole('region', { name: 'The Finding' });
    expect(within(finding).getByText(HERO_FINDING.headline)).toBeTruthy();
    expect(
      within(finding).getByText(
        '“Ship pages without a developer” converted 19.4% more often than “Build sites your team can edit” on Demo Form Submission, with a 98.7% chance it’s better.',
      ),
    ).toBeTruthy();
    const numbers = within(finding).getByRole('list', { name: 'Key Numbers' });
    expect(texts(within(numbers).getAllByRole('listitem'))).toEqual([
      '+19.4%Demo Form Submission',
      '98.7%chance to beat control',
      '18,402visitors',
      '14 daysDec 3 to Dec 17',
    ]);
    expect(items('What We Tested')).toEqual([
      'ControlBuild sites your team can edit',
      'Variant BWinnerShip pages without a developer',
    ]);
    const why = page().getByRole('region', { name: 'Why We Ran It' });
    expect(within(why).getByText(HERO.hypothesis ?? '')).toBeTruthy();
    expect(items('What We Learned')).toEqual(HERO_FINDING.learned);
    expect(items('Test Next')).toEqual(HERO_FINDING.next.map((idea) => `${idea}Draft Test`));
    expect(items('Outcome')).toEqual([
      'Variant B wonDeclared Dec 17',
      'Declared at 98.7%chance to beat control, short of the 99% to be sure',
    ]);
    expect(items('Tags')).toEqual(['Headlines', 'Homepage']);

    const sections = page().getByRole('navigation', { name: 'Sections' });
    expect(
      within(sections).getByRole('link', { name: 'Findings' }).getAttribute('aria-current'),
    ).toBe('page');
    expect(
      within(sections).getByRole('link', { name: 'Results' }).getAttribute('aria-current'),
    ).toBeNull();
    // The verdict is on the results.
    expect(screen.queryByRole('region', { name: 'Variant B won' })).toBeNull();
  });

  it('switches to the results and back', async () => {
    stubFindings();
    const { router, user } = await openHero();

    await user.click(await page().findByRole('link', { name: 'Results' }));

    expect(await screen.findByRole('region', { name: 'Variant B won' })).toBeTruthy();
    expect(router.state.location.search).toEqual({ tab: 'results' });
    expect(page().getByRole('link', { name: 'Results' }).getAttribute('aria-current')).toBe('page');
    expect(page().getByRole('link', { name: 'Findings' }).getAttribute('aria-current')).toBeNull();
    expect(page().queryByRole('region', { name: 'The Finding' })).toBeNull();

    await user.click(page().getByRole('link', { name: 'Findings' }));

    expect(await page().findByRole('region', { name: 'The Finding' })).toBeTruthy();
    expect(router.state.location.search).toEqual({ tab: 'findings' });
  });

  it('keeps the results open while choosing another goal', async () => {
    stubFindings({
      [`GET /api/experiments/${HERO.id}/results`]: {
        data: finishedResults(HERO, [
          goalResult({ ...DEMO_FORM, analysis: HERO_ANALYSIS }),
          goalResult({ key: 'signup', name: 'Signup Click' }),
        ]),
      },
    });
    const { router, user } = await openHero('?tab=results');
    await screen.findByRole('region', { name: 'Variant B won' });

    await user.click(screen.getByRole('radio', { name: 'Signup Click' }));

    await waitFor(() =>
      expect(router.state.location.search).toEqual({ tab: 'results', goal: 'signup' }),
    );
    expect(screen.getByRole('region', { name: 'Variant B won' })).toBeTruthy();
  });

  it('gives a running test no sections', async () => {
    stubFindings();
    renderApp(experimentPath(RUNNING.id));

    expect(await screen.findByRole('region', { name: 'No clear winner yet' })).toBeTruthy();
    expect(screen.queryByRole('navigation', { name: 'Sections' })).toBeNull();
  });

  it('stays on the results after declaring a winner', async () => {
    stubFindings(fakeWorker([...EXPERIMENTS, ...FINDING_EXPERIMENTS], NOW_ISO));
    const { user } = renderApp(experimentPath(RUNNING.id));

    await user.click(await screen.findByRole('button', { name: 'Declare Winner…' }));
    const dialog = screen.getByRole('dialog', { name: 'Declare Variant B the Winner' });
    await user.click(within(dialog).getByRole('button', { name: 'Declare Winner' }));

    expect(await screen.findByRole('region', { name: 'Variant B won' })).toBeTruthy();
    const sections = page().getByRole('navigation', { name: 'Sections' });
    expect(
      within(sections).getByRole('link', { name: 'Results' }).getAttribute('aria-current'),
    ).toBe('page');
  });

  it('writes the finding for a test without one', async () => {
    const fetchMock = stubFindings({}, []);
    const { user } = await openHero();
    const finding = await page().findByRole('region', { name: 'The Finding' });
    expect(
      within(finding).getByText('Sum up what this test taught you in one sentence.'),
    ).toBeTruthy();
    const learned = page().getByRole('region', { name: 'What We Learned' });
    expect(within(learned).getByText('Nothing written yet.')).toBeTruthy();
    const related = page().getByRole('region', { name: 'Related Findings' });
    expect(
      within(related).getByText('Add tags to see other tests about the same idea.'),
    ).toBeTruthy();

    await user.click(within(finding).getByRole('button', { name: 'Write the Finding' }));
    const dialog = screen.getByRole('dialog', { name: 'Write the Finding' });
    await user.type(
      within(dialog).getByRole('textbox', { name: 'Headline' }),
      'Naming the outcome beat naming the product.',
    );
    await user.type(
      within(dialog).getByRole('textbox', { name: 'What We Learned' }),
      'Outcome-first wording works.{Enter}{Enter}Phone visitors responded more.',
    );
    await user.type(
      within(dialog).getByRole('textbox', { name: 'Test Next' }),
      'Try it on the pricing page',
    );
    await user.type(
      within(dialog).getByRole('textbox', { name: 'Tags' }),
      'Headlines, homepage, Headlines',
    );
    await user.click(within(dialog).getByRole('button', { name: 'Save Finding' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(sentBodies(fetchMock, SAVE_KEY)).toEqual([
      {
        headline: 'Naming the outcome beat naming the product.',
        learned: ['Outcome-first wording works.', 'Phone visitors responded more.'],
        next: ['Try it on the pricing page'],
        tags: ['Headlines', 'homepage'],
      },
    ]);
    expect(page().getByText('Naming the outcome beat naming the product.')).toBeTruthy();
    expect(items('What We Learned')).toEqual([
      'Outcome-first wording works.',
      'Phone visitors responded more.',
    ]);
    expect(items('Tags')).toEqual(['Headlines', 'homepage']);
    expect(page().getByRole('button', { name: 'Edit Finding' })).toBeTruthy();
  });

  it('says what is too long, and sends nothing', async () => {
    const fetchMock = stubFindings();
    const { user } = await openHero();
    const dialog = await editFinding(user);
    const headline = within(dialog).getByRole('textbox', { name: 'Headline' });

    await user.clear(headline);
    await user.click(headline);
    await user.paste('h'.repeat(201));
    await user.click(within(dialog).getByRole('button', { name: 'Save Finding' }));

    expect(within(dialog).getByText('Use at most 200 characters.')).toBeTruthy();
    expect(headline.getAttribute('aria-invalid')).toBe('true');
    expect(sentBodies(fetchMock, SAVE_KEY)).toEqual([]);
  });

  it('says why the Worker refused, and keeps the sheet open', async () => {
    stubFindings({
      [SAVE_KEY]: { status: 400, error: { code: 'invalid_input', message: 'Use at most 12 tags' } },
    });
    const { user } = await openHero();
    const dialog = await editFinding(user);

    await user.click(within(dialog).getByRole('button', { name: 'Save Finding' }));

    expect((await within(dialog).findByRole('alert')).textContent).toBe('Use at most 12 tags');
    expect(screen.getByRole('dialog', { name: 'Edit the Finding' })).toBeTruthy();
  });

  it('forgets what was typed on Cancel', async () => {
    const fetchMock = stubFindings();
    const { user } = await openHero();
    const dialog = await editFinding(user);

    await user.type(within(dialog).getByRole('textbox', { name: 'Headline' }), ' Or did it?');
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await editFinding(user);

    expect(screen.getByRole('textbox', { name: 'Headline' })).toHaveProperty(
      'value',
      HERO_FINDING.headline,
    );
    expect(sentBodies(fetchMock, SAVE_KEY)).toEqual([]);
  });

  it('opens on the tags to edit them', async () => {
    stubFindings();
    const { user } = await openHero();

    await user.click(await page().findByRole('button', { name: 'Edit Tags' }));

    const dialog = screen.getByRole('dialog', { name: 'Edit the Finding' });
    expect(document.activeElement).toBe(within(dialog).getByRole('textbox', { name: 'Tags' }));
  });

  it('copies the finding as Markdown', async () => {
    stubFindings();
    const { user } = await openHero();

    await user.click(await page().findByRole('button', { name: 'Copy as Markdown' }));

    await waitFor(() => expect(page().getByRole('status').textContent).toBe('Copied'));
    const copied = await navigator.clipboard.readText();
    expect(copied.startsWith(`# ${HERO.name}\n\n**${HERO_FINDING.headline}**\n\n`)).toBe(true);
    expect(copied).toContain('\nTags: Headlines, Homepage\n');
  });

  it('says when the browser won’t copy', async () => {
    stubFindings();
    const { user } = await openHero();
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValueOnce(new Error('Not allowed'));

    await user.click(await page().findByRole('button', { name: 'Copy as Markdown' }));

    await waitFor(() =>
      expect(page().getByRole('status').textContent).toBe(
        "Couldn't copy. Your browser didn't allow it.",
      ),
    );
  });

  it('links the tests whose findings share a tag', async () => {
    stubFindings();
    const { user } = await openHero();
    const related = await page().findByRole('region', { name: 'Related Findings' });

    expect(texts(within(related).getAllByRole('link'))).toEqual([
      'Customer logos under the heroControl won · Oct 14',
      'Nav “Get a demo” buttonVariant B won · Nov 18',
    ]);

    await user.click(within(related).getByRole('link', { name: /^Nav “Get a demo” button/ }));

    expect(await screen.findByRole('heading', { level: 1, name: NAV.name })).toBeTruthy();
    expect(await page().findByText(NAV_FINDING.headline)).toBeTruthy();
  });

  it('says when the finding can’t load, and tries again', async () => {
    let isDown = true;
    stubFindings({
      [`GET /api/experiments/${HERO.id}/finding`]: () =>
        isDown
          ? { status: 500, error: { code: 'internal', message: 'Something went wrong' } }
          : { data: HERO_FINDING },
    });
    const { user } = await openHero();

    expect((await page().findByRole('alert')).textContent).toBe("Couldn't load the finding.");

    isDown = false;
    await user.click(page().getByRole('button', { name: 'Try Again' }));

    expect(await page().findByText(HERO_FINDING.headline)).toBeTruthy();
  });
});
