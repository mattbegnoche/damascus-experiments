import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { SIGNED_IN, type StubRoutes, sentBodies, stubApi } from './support/api';
import { CREATED_ID, fakeCreation } from './support/creation';
import { EXPERIMENTS, OTHER_SITE, SITE } from './support/fixtures';
import { GOALS } from './support/goals';
import { renderApp } from './support/render';

type User = ReturnType<typeof renderApp>['user'];

const PATH = `/sites/${SITE.id}`;
const NOW = '2026-12-24T12:00:00.000Z';
const CREATE = `POST /api/sites/${SITE.id}/experiments`;
const LAUNCH = `POST /api/experiments/${CREATED_ID}/launch`;
const CREATED_PATH = `/sites/${SITE.id}/experiments/${CREATED_ID}`;

/** Signed in to a Worker that remembers the tests the app creates. */
function stubWorker(routes: StubRoutes = {}) {
  return stubApi({
    ...SIGNED_IN,
    ...fakeCreation(EXPERIMENTS, NOW),
    [`GET /api/sites/${SITE.id}/goals`]: { data: GOALS },
    ...routes,
  });
}

function page() {
  return within(screen.getByRole('main'));
}

function sheet() {
  return within(screen.getByRole('dialog', { name: /^New Experiment/ }));
}

async function openSheet(user: User) {
  await user.click(await page().findByRole('button', { name: 'New Experiment' }));
  return within(await screen.findByRole('dialog', { name: /^New Experiment/ }));
}

/** Fills in the first step: a name, and a page starting with /book. */
async function fillDetails(user: User, name = 'Booking button copy') {
  await user.type(sheet().getByRole('textbox', { name: 'Name' }), name);
  await user.selectOptions(sheet().getByRole('combobox', { name: 'Page' }), 'starts_with');
  const path = sheet().getByRole('textbox', { name: 'Path' });
  await user.clear(path);
  await user.type(path, '/book');
}

/** The steps' titles, by the word their Continue button uses. */
const STEP_TITLES = {
  Variants: 'Variants & Install',
  Goal: 'Goal',
  Audience: 'Audience & Launch',
} as const;

async function next(user: User, step: keyof typeof STEP_TITLES) {
  await user.click(sheet().getByRole('button', { name: `Continue to ${step}` }));
  await sheet().findByText(new RegExp(`· ${STEP_TITLES[step]}`));
}

/** Walks from the first step to the last, choosing the click goal. */
async function walkToLaunch(user: User) {
  await fillDetails(user);
  await next(user, 'Variants');
  await next(user, 'Goal');
  await user.selectOptions(sheet().getByRole('combobox', { name: 'Goal' }), 'view-all-works');
  await next(user, 'Audience');
}

const BASE_BODY = {
  key: 'booking-button-copy',
  name: 'Booking button copy',
  type: 'ab',
  page: { match: 'starts_with', path: '/book', ignoreQuery: true },
  variants: [
    { key: 'a', name: 'Control', weight: 50 },
    { key: 'b', name: 'Variant B', weight: 50 },
  ],
  primaryGoal: 'view-all-works',
  secondaryGoals: [],
  audience: null,
  traffic: 100,
};

describe('the New Experiment sheet', () => {
  it('walks through four steps and saves a draft', async () => {
    const fetchMock = stubWorker();
    const { user, router } = renderApp(PATH);
    await screen.findByRole('main');

    const steps = await openSheet(user);
    expect(steps.getByText('Step 1 of 4 · Details')).toBeTruthy();
    await fillDetails(user);
    expect(steps.getByRole('textbox', { name: 'Key' })).toHaveProperty(
      'value',
      'booking-button-copy',
    );
    await user.type(steps.getByRole('textbox', { name: 'Hypothesis' }), 'Times beat a promise.');

    await next(user, 'Variants');
    expect(steps.getByText('Step 2 of 4 · Variants & Install · Astro')).toBeTruthy();
    expect(steps.getByText(/<Experiment id="booking-button-copy">/)).toBeTruthy();
    expect(
      steps.getByText(/import Experiment from '@damascus\/astro\/Experiment.astro';/),
    ).toBeTruthy();
    await user.type(steps.getByRole('textbox', { name: 'Variant B Name' }), 'See open times');
    expect(steps.getByText(/<!-- Variant B: See open times -->/)).toBeTruthy();

    await next(user, 'Goal');
    await user.selectOptions(steps.getByRole('combobox', { name: 'Goal' }), 'view-all-works');
    await user.click(steps.getByRole('checkbox', { name: 'Trial started' }));

    await next(user, 'Audience');
    await user.click(steps.getByRole('button', { name: 'Save Draft' }));

    await waitFor(() => expect(router.state.location.pathname).toBe(CREATED_PATH));
    expect(sentBodies(fetchMock, CREATE)).toEqual([
      {
        ...BASE_BODY,
        hypothesis: 'Times beat a promise.',
        variants: [
          { key: 'a', name: 'Control', weight: 50 },
          { key: 'b', name: 'See open times', weight: 50 },
        ],
        secondaryGoals: ['trial-started'],
      },
    ]);
    expect(sentBodies(fetchMock, LAUNCH)).toEqual([]);
    expect(
      await page().findByRole('heading', { level: 1, name: 'Booking button copy' }),
    ).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('launches the test from the last step', async () => {
    const fetchMock = stubWorker();
    const { user, router } = renderApp(PATH);
    await screen.findByRole('main');

    await openSheet(user);
    await walkToLaunch(user);
    expect(
      sheet().getByText('A launched test starts right away. You can pause it at any time.'),
    ).toBeTruthy();
    await user.click(sheet().getByRole('button', { name: 'Launch Experiment' }));

    await waitFor(() => expect(router.state.location.pathname).toBe(CREATED_PATH));
    expect(sentBodies(fetchMock, CREATE)).toEqual([BASE_BODY]);
    expect(sentBodies(fetchMock, LAUNCH)).toHaveLength(1);
    expect(await page().findByRole('button', { name: 'Pause' })).toBeTruthy();
  });

  it('asks for a name before going on, and keeps a key someone typed', async () => {
    stubWorker();
    const { user } = renderApp(PATH);
    await screen.findByRole('main');

    const steps = await openSheet(user);
    await user.click(steps.getByRole('button', { name: 'Continue to Variants' }));
    expect(await steps.findByText('Give the test a name.')).toBeTruthy();
    expect(steps.getByText('Give the test a key.')).toBeTruthy();
    expect(steps.getByText('Step 1 of 4 · Details')).toBeTruthy();

    await user.type(steps.getByRole('textbox', { name: 'Key' }), 'my-key');
    expect(steps.queryByText('Give the test a key.')).toBeNull();
    expect(steps.getByText('Give the test a name.')).toBeTruthy();
    await user.type(steps.getByRole('textbox', { name: 'Name' }), 'Hero');
    expect(steps.queryByText('Give the test a name.')).toBeNull();
    expect(steps.getByRole('textbox', { name: 'Key' })).toHaveProperty('value', 'my-key');
  });

  it('goes back to the key when the Worker says another test has it', async () => {
    stubWorker({
      [CREATE]: {
        status: 409,
        error: { code: 'conflict', message: 'This site already has an experiment with that key' },
      },
    });
    const { user } = renderApp(PATH);
    await screen.findByRole('main');

    const steps = await openSheet(user);
    await walkToLaunch(user);
    await user.click(steps.getByRole('button', { name: 'Save Draft' }));

    expect(await steps.findByText('Step 1 of 4 · Details')).toBeTruthy();
    expect(steps.getByText('This site already has an experiment with that key.')).toBeTruthy();
  });

  it('adds and removes variants, and checks the split adds up', async () => {
    const fetchMock = stubWorker();
    const { user } = renderApp(PATH);
    await screen.findByRole('main');

    const steps = await openSheet(user);
    await fillDetails(user);
    await next(user, 'Variants');
    await user.click(steps.getByRole('button', { name: 'Add Variant' }));
    await user.click(steps.getByRole('button', { name: 'Add Variant' }));
    expect(steps.getByRole('textbox', { name: 'Variant D Name' })).toBeTruthy();
    await user.click(steps.getByRole('button', { name: 'Remove Variant C' }));
    expect(steps.queryByRole('textbox', { name: 'Variant C Name' })).toBeNull();
    expect(steps.queryByRole('button', { name: 'Remove Control' })).toBeNull();

    await next(user, 'Goal');
    await user.selectOptions(steps.getByRole('combobox', { name: 'Goal' }), 'view-all-works');
    await next(user, 'Audience');
    const split = within(steps.getByRole('group', { name: 'Split' }));
    expect(
      split.getAllByRole('spinbutton').map((input) => (input as HTMLInputElement).value),
    ).toEqual(['34', '33', '33']);

    await user.clear(split.getByRole('spinbutton', { name: 'Variant D' }));
    await user.type(split.getByRole('spinbutton', { name: 'Variant D' }), '23');
    await user.click(steps.getByRole('button', { name: 'Save Draft' }));
    expect(
      await steps.findByText('The split adds up to 90%. Make it add up to 100%.'),
    ).toBeTruthy();
    expect(sentBodies(fetchMock, CREATE)).toEqual([]);

    await user.click(split.getByRole('button', { name: 'Split Evenly' }));
    await user.click(steps.getByRole('button', { name: 'Save Draft' }));
    await waitFor(() => expect(sentBodies(fetchMock, CREATE)).toHaveLength(1));
    expect(sentBodies(fetchMock, CREATE)[0]).toMatchObject({
      variants: [
        { key: 'a', name: 'Control', weight: 34 },
        { key: 'b', name: 'Variant B', weight: 33 },
        { key: 'd', name: 'Variant D', weight: 33 },
      ],
    });
  });

  it('runs the test for an audience and a share of its visitors', async () => {
    const fetchMock = stubWorker();
    const { user } = renderApp(PATH);
    await screen.findByRole('main');

    const steps = await openSheet(user);
    await walkToLaunch(user);
    await user.click(steps.getByRole('button', { name: 'Add Rule' }));
    const first = within(steps.getByRole('group', { name: 'Rule 1' }));
    await user.selectOptions(first.getByRole('combobox', { name: 'Field' }), 'device');
    await user.selectOptions(first.getByRole('combobox', { name: 'Operator' }), 'any_of');
    await user.click(first.getByRole('checkbox', { name: 'Desktop' }));
    await user.click(first.getByRole('checkbox', { name: 'Tablet' }));

    await user.click(steps.getByRole('button', { name: 'Add Rule' }));
    const second = within(steps.getByRole('group', { name: 'Rule 2' }));
    await user.selectOptions(second.getByRole('combobox', { name: 'Field' }), 'utm_campaign');
    await user.selectOptions(second.getByRole('combobox', { name: 'Operator' }), 'contains');
    await user.type(second.getByRole('textbox', { name: 'Value' }), 'spring');
    await user.selectOptions(steps.getByRole('combobox', { name: 'Conditions to Match' }), 'any');

    fireEvent.change(steps.getByRole('slider', { name: 'Visitors in the Test' }), {
      target: { value: '40' },
    });
    expect(steps.getByText('40%')).toBeTruthy();
    await user.click(steps.getByRole('button', { name: 'Save Draft' }));

    await waitFor(() => expect(sentBodies(fetchMock, CREATE)).toHaveLength(1));
    expect(sentBodies(fetchMock, CREATE)[0]).toMatchObject({
      audience: {
        match: 'any',
        rules: [
          { field: 'device', op: 'any_of', value: ['desktop', 'tablet'] },
          { field: 'utm_campaign', op: 'contains', value: 'spring' },
        ],
      },
      traffic: 40,
    });
  });

  it('says what a rule still needs, and drops a rule someone removes', async () => {
    const fetchMock = stubWorker();
    const { user } = renderApp(PATH);
    await screen.findByRole('main');

    const steps = await openSheet(user);
    await walkToLaunch(user);
    await user.click(steps.getByRole('button', { name: 'Add Rule' }));
    const rule = within(steps.getByRole('group', { name: 'Rule 1' }));
    await user.selectOptions(rule.getByRole('combobox', { name: 'Field' }), 'query');
    await user.click(steps.getByRole('button', { name: 'Save Draft' }));

    expect(await rule.findByText('Name the query parameter.')).toBeTruthy();
    expect(rule.getByText('Enter a value.')).toBeTruthy();
    await user.click(rule.getByRole('button', { name: 'Remove Rule' }));
    await user.click(steps.getByRole('button', { name: 'Save Draft' }));

    await waitFor(() => expect(sentBodies(fetchMock, CREATE)).toEqual([BASE_BODY]));
  });

  it('asks for a conversion first when the site has none', async () => {
    stubWorker({ [`GET /api/sites/${SITE.id}/goals`]: { data: [] } });
    const { user } = renderApp(PATH);
    await screen.findByRole('main');

    const steps = await openSheet(user);
    await fillDetails(user);
    await next(user, 'Variants');
    await next(user, 'Goal');

    expect(steps.getByText(/Tests need something to count/)).toBeTruthy();
    const link = steps.getByRole('link', { name: 'Add Conversion' });
    expect(link.getAttribute('href')).toBe(`/sites/${SITE.id}/conversions?goal=new`);
    expect(link.getAttribute('target')).toBe('_blank');
    await user.click(steps.getByRole('button', { name: 'Continue to Audience' }));
    expect(await steps.findByText('Choose the goal that decides the winner.')).toBeTruthy();
  });

  it('says when the goals didn’t load, and asks for them again', async () => {
    let isWorkerUp = false;
    stubWorker({
      [`GET /api/sites/${SITE.id}/goals`]: () =>
        isWorkerUp
          ? { data: GOALS }
          : { status: 500, error: { code: 'internal_error', message: 'Something broke' } },
    });
    const { user } = renderApp(PATH);
    await screen.findByRole('main');

    const steps = await openSheet(user);
    await fillDetails(user);
    await next(user, 'Variants');
    await next(user, 'Goal');

    expect(await steps.findByText('Couldn’t load the site’s goals.')).toBeTruthy();
    await user.click(steps.getByRole('button', { name: 'Continue to Audience' }));
    expect(await steps.findByText('Choose the goal that decides the winner.')).toBeTruthy();
    isWorkerUp = true;
    await user.click(steps.getByRole('button', { name: 'Try Again' }));
    expect(await steps.findByRole('combobox', { name: 'Goal' })).toBeTruthy();
  });

  it('closes without saving on Cancel', async () => {
    const fetchMock = stubWorker();
    const { user } = renderApp(PATH);
    await screen.findByRole('main');

    const steps = await openSheet(user);
    await fillDetails(user);
    await user.click(steps.getByRole('button', { name: 'Cancel' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(sentBodies(fetchMock, CREATE)).toEqual([]);
    const reopened = await openSheet(user);
    expect(reopened.getByRole('textbox', { name: 'Name' })).toHaveProperty('value', '');
  });

  it('keeps the draft when it saved but didn’t launch', async () => {
    const fetchMock = stubWorker({
      [LAUNCH]: {
        status: 409,
        error: {
          code: 'limit_reached',
          message: 'A site can serve 100 tests at once.',
        },
      },
    });
    const { user, router } = renderApp(PATH);
    await screen.findByRole('main');

    const steps = await openSheet(user);
    await walkToLaunch(user);
    await user.click(steps.getByRole('button', { name: 'Launch Experiment' }));

    const alert = await steps.findByRole('alert');
    expect(alert.textContent).toBe(
      'Saved “Booking button copy” as a draft, but it didn’t launch. A site can serve 100 tests at once.',
    );
    await user.click(steps.getByRole('button', { name: 'Try Again' }));
    await waitFor(() => expect(sentBodies(fetchMock, LAUNCH)).toHaveLength(2));
    expect(sentBodies(fetchMock, CREATE)).toHaveLength(1);

    await user.click(steps.getByRole('button', { name: 'Open Draft' }));
    await waitFor(() => expect(router.state.location.pathname).toBe(CREATED_PATH));
    expect(await page().findByRole('button', { name: 'Launch' })).toBeTruthy();
  });

  it('opens from the empty list of a site without tests', async () => {
    stubWorker({ [`GET /api/sites/${OTHER_SITE.id}/goals`]: { data: [] } });
    const { user } = renderApp(`/sites/${OTHER_SITE.id}`);
    await screen.findByRole('main');

    expect(await page().findByRole('heading', { name: 'No experiments yet' })).toBeTruthy();
    const buttons = page().getAllByRole('button', { name: 'New Experiment' });
    expect(buttons).toHaveLength(2);
    await user.click(buttons[1] as HTMLElement);
    const steps = within(await screen.findByRole('dialog', { name: /^New Experiment/ }));
    await user.type(steps.getByRole('textbox', { name: 'Name' }), 'Pricing order');
    await next(user, 'Variants');
    expect(
      steps.getByText(/import \{ Experiment, Variant \} from '@damascus\/next';/),
    ).toBeTruthy();
  });
});
