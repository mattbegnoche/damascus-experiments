import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { SIGNED_IN, type StubRoutes, sentBodies, stubApi } from './support/api';
import { EXPERIMENTS, OTHER_SITE, SITE } from './support/fixtures';
import {
  CLICK_GOAL,
  CODE_GOAL,
  CREATED_GOAL_ID,
  fakeGoals,
  GOALS,
  SCROLL_GOAL,
} from './support/goals';
import { renderApp } from './support/render';

const PATH = `/sites/${SITE.id}/conversions`;
const ALL_PAGES = { match: 'all', path: '/', ignoreQuery: true } as const;

/** Signed in to a Worker that remembers the goals the app changes. */
function stubWorker(routes: StubRoutes = {}) {
  return stubApi({ ...SIGNED_IN, ...fakeGoals(), ...routes });
}

/** The page beside the sidebar. */
function page() {
  return within(screen.getByRole('main'));
}

async function list() {
  return within(await page().findByRole('list', { name: 'Conversions' }));
}

function textbox(name: string): HTMLInputElement {
  const input = page().getByRole('textbox', { name });
  if (!(input instanceof HTMLInputElement)) {
    throw new Error(`${name} is not an input`);
  }
  return input;
}

describe('the conversions page', () => {
  it('opens from the sidebar, which says how many there are', async () => {
    stubWorker();
    const { user, router } = renderApp(`/sites/${SITE.id}`);
    await screen.findByRole('main');

    const nav = await screen.findByRole('navigation', { name: 'Main' });
    const link = await within(nav).findByRole('link', { name: /Conversions/ });
    await waitFor(() => expect(link.textContent).toContain(String(GOALS.length)));
    await user.click(link);

    await waitFor(() => expect(router.state.location.pathname).toBe(PATH));
    expect(await page().findByRole('heading', { level: 1, name: 'Conversions' })).toBeTruthy();
    expect(page().getByText('Portfolio · mattbegnoche.com on Astro · last 30 days')).toBeTruthy();
    expect(link.getAttribute('aria-current')).toBe('page');
  });

  it('lists each conversion with its type, the tests using it and its last 30 days', async () => {
    stubWorker();
    renderApp(PATH);
    await screen.findByRole('main');

    const rows = (await list()).getAllByRole('listitem').map((row) => row.textContent);
    expect(rows).toEqual([
      `View All ClickClick · used in ${EXPERIMENTS.length} tests1,284 in the last 30 days`,
      'Trial startedProgrammatic · used in 0 tests0 in the last 30 days',
      'Read 75% of a blog postScroll depth · used in 0 tests3,402 in the last 30 days',
    ]);
    expect(
      page().getByText('Browsers count a conversion while a running test measures it.'),
    ).toBeTruthy();
  });

  it('shows the counts as unknown when they fail to load', async () => {
    stubWorker({
      [`GET /api/sites/${SITE.id}/conversion-counts`]: {
        status: 500,
        error: { code: 'internal', message: 'Something went wrong' },
      },
    });
    renderApp(PATH);
    await screen.findByRole('main');

    const rows = (await list()).getAllByRole('listitem');
    expect(rows[0]?.textContent).toMatch(/tests— in the last 30 days$/);
    expect(page().getByText("Couldn't load the last 30 days.")).toBeTruthy();
  });

  it('finds conversions by name', async () => {
    stubWorker();
    const { user } = renderApp(PATH);
    await screen.findByRole('main');
    await list();

    await user.type(page().getByRole('searchbox', { name: 'Search conversions' }), 'blog');
    expect((await list()).getAllByRole('listitem').map((row) => row.textContent)).toEqual([
      'Read 75% of a blog postScroll depth · used in 0 tests3,402 in the last 30 days',
    ]);

    await user.clear(page().getByRole('searchbox', { name: 'Search conversions' }));
    await user.type(page().getByRole('searchbox', { name: 'Search conversions' }), 'nothing');
    expect(await page().findByText('No conversions match “nothing”.')).toBeTruthy();
  });

  it('opens the first conversion, and the one picked from the list', async () => {
    stubWorker();
    const { user, router } = renderApp(PATH);
    await screen.findByRole('main');

    expect(await page().findByRole('heading', { name: CLICK_GOAL.name })).toBeTruthy();
    expect(textbox('Name').value).toBe(CLICK_GOAL.name);
    expect(page().getByRole('combobox', { name: 'Type' })).toHaveProperty('value', 'click');
    expect(page().getByText('Or add data-dx-goal="view-all-works" to the element.')).toBeTruthy();

    await user.click((await list()).getByRole('link', { name: /Trial started/ }));

    await waitFor(() => expect(router.state.location.search).toEqual({ goal: CODE_GOAL.id }));
    expect(await page().findByRole('heading', { name: CODE_GOAL.name })).toBeTruthy();
    expect(textbox('Event Name').value).toBe('trial_started');
    expect(page().getByText(/convert\('trial_started', \{ value: 49 \}\);/)).toBeTruthy();
    expect(page().getByText(/from '@damascus\/astro\/client'/)).toBeTruthy();
  });

  it('saves changes to a conversion', async () => {
    const fetchMock = stubWorker();
    const { user } = renderApp(`${PATH}?goal=${SCROLL_GOAL.id}`);
    await screen.findByRole('main');
    await page().findByRole('heading', { name: SCROLL_GOAL.name });

    await user.clear(textbox('Name'));
    await user.type(textbox('Name'), 'Read half a blog post');
    await user.click(page().getByRole('radio', { name: '50%' }));
    await user.click(page().getByRole('button', { name: 'Save' }));

    expect(await page().findByText('Saved')).toBeTruthy();
    expect(sentBodies(fetchMock, `PUT /api/goals/${SCROLL_GOAL.id}`)).toEqual([
      {
        key: SCROLL_GOAL.key,
        name: 'Read half a blog post',
        type: 'scroll',
        settings: { depth: 50, page: { match: 'starts_with', path: '/blog', ignoreQuery: true } },
        count: 'once',
      },
    ]);
    expect((await list()).getByRole('link', { name: /Read half a blog post/ })).toBeTruthy();
  });

  it('creates a conversion with a key made from its name', async () => {
    const fetchMock = stubWorker();
    const { user, router } = renderApp(PATH);
    await screen.findByRole('main');
    await list();

    await user.click(page().getByRole('link', { name: 'New Conversion' }));
    await waitFor(() => expect(router.state.location.search).toEqual({ goal: 'new' }));
    expect(await page().findByRole('heading', { name: 'New Conversion' })).toBeTruthy();
    await user.type(textbox('Name'), 'Signup click');
    expect(textbox('Key').value).toBe('signup-click');
    await user.click(page().getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(router.state.location.search).toEqual({ goal: CREATED_GOAL_ID }));
    expect(sentBodies(fetchMock, `POST /api/sites/${SITE.id}/goals`)).toEqual([
      {
        key: 'signup-click',
        name: 'Signup click',
        type: 'click',
        settings: { page: ALL_PAGES },
        count: 'once',
      },
    ]);
    expect((await list()).getByRole('link', { name: /Signup click/ })).toBeTruthy();
    expect(page().queryByRole('textbox', { name: 'Key' })).toBeNull();
  });

  it('says what is wrong before sending anything', async () => {
    const fetchMock = stubWorker();
    const { user } = renderApp(`${PATH}?goal=new`);
    await screen.findByRole('main');
    await page().findByRole('heading', { name: 'New Conversion' });

    await user.selectOptions(page().getByRole('combobox', { name: 'Type' }), 'time');
    await user.clear(page().getByRole('spinbutton', { name: 'Time on Page' }));
    await user.type(page().getByRole('spinbutton', { name: 'Time on Page' }), '0');
    await user.click(page().getByRole('button', { name: 'Save' }));

    expect(await page().findByText('Give it a name')).toBeTruthy();
    expect(page().getByText('Use a whole number of seconds from 1 to 3,600.')).toBeTruthy();
    expect(sentBodies(fetchMock, `POST /api/sites/${SITE.id}/goals`)).toEqual([]);
  });

  it('shows why the Worker refused a conversion', async () => {
    stubWorker();
    const { user } = renderApp(`${PATH}?goal=new`);
    await screen.findByRole('main');
    await page().findByRole('heading', { name: 'New Conversion' });

    await user.type(textbox('Name'), 'View All Works');
    await user.click(page().getByRole('button', { name: 'Save' }));

    expect((await page().findByRole('alert')).textContent).toBe(
      'This site already has a goal with that key',
    );
  });

  it("won't delete a conversion that tests measure", async () => {
    stubWorker();
    renderApp(`${PATH}?goal=${CLICK_GOAL.id}`);
    await screen.findByRole('main');
    await page().findByRole('heading', { name: CLICK_GOAL.name });

    expect(page().getByRole('button', { name: 'Delete' })).toHaveProperty('disabled', true);
    expect(
      page().getByText(`${EXPERIMENTS.length} tests measure it, so it can't be deleted.`),
    ).toBeTruthy();
  });

  it('deletes a conversion after asking', async () => {
    const fetchMock = stubWorker();
    const { user, router } = renderApp(`${PATH}?goal=${CODE_GOAL.id}`);
    await screen.findByRole('main');
    await page().findByRole('heading', { name: CODE_GOAL.name });

    await user.click(page().getByRole('button', { name: 'Delete' }));
    const dialog = within(await screen.findByRole('alertdialog'));
    expect(dialog.getByRole('heading', { name: 'Delete “Trial started”?' })).toBeTruthy();
    await user.click(dialog.getByRole('button', { name: 'Delete Conversion' }));

    await waitFor(() => expect(router.state.location.search).toEqual({}));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(sentBodies(fetchMock, `DELETE /api/goals/${CODE_GOAL.id}`)).toEqual([undefined]);
    expect((await list()).queryByRole('link', { name: /Trial started/ })).toBeNull();
    expect(await page().findByRole('heading', { name: CLICK_GOAL.name })).toBeTruthy();
  });

  it('shows why the Worker refused to delete a conversion', async () => {
    stubApi({ ...SIGNED_IN, ...fakeGoals(GOALS, [CLICK_GOAL.id, CODE_GOAL.id]) });
    const { user } = renderApp(`${PATH}?goal=${CODE_GOAL.id}`);
    await screen.findByRole('main');
    await page().findByRole('heading', { name: CODE_GOAL.name });

    await user.click(page().getByRole('button', { name: 'Delete' }));
    const dialog = within(await screen.findByRole('alertdialog'));
    await user.click(dialog.getByRole('button', { name: 'Delete Conversion' }));

    expect((await dialog.findByRole('alert')).textContent).toBe(
      'An experiment measures this goal; change that experiment first',
    );
  });

  it('starts with a way to add the first conversion', async () => {
    stubApi({ ...SIGNED_IN, ...fakeGoals([]) });
    const { user } = renderApp(PATH);
    await screen.findByRole('main');

    expect(await page().findByRole('heading', { name: 'No conversions yet' })).toBeTruthy();
    await user.click(page().getByRole('link', { name: 'New Conversion' }));
    expect(await page().findByRole('heading', { name: 'New Conversion' })).toBeTruthy();
  });

  it('fits its help to a Webflow site', async () => {
    const fetchMock = stubWorker({
      'GET /api/sites': { data: [{ ...SITE, platform: 'webflow' }, OTHER_SITE] },
    });
    const { user } = renderApp(PATH);
    await screen.findByRole('main');
    await page().findByRole('heading', { name: CLICK_GOAL.name });

    expect(
      page().getByText('Or give the element dx-goal="view-all-works" in the Webflow Designer.'),
    ).toBeTruthy();
    await user.selectOptions(page().getByRole('combobox', { name: 'Type' }), 'submit');
    await user.type(textbox('Form'), '#demo-form');
    await user.click(page().getByRole('switch', { name: 'Only Successful Submissions' }));
    await user.click(page().getByRole('button', { name: 'Save' }));

    expect(await page().findByText('Saved')).toBeTruthy();
    expect(sentBodies(fetchMock, `PUT /api/goals/${CLICK_GOAL.id}`)).toEqual([
      {
        key: CLICK_GOAL.key,
        name: CLICK_GOAL.name,
        type: 'submit',
        settings: { selector: '#demo-form', successOnly: false, page: ALL_PAGES },
        count: 'once',
      },
    ]);
  });

  it('saves a page view from its URL rule', async () => {
    const fetchMock = stubWorker();
    const { user } = renderApp(`${PATH}?goal=new`);
    await screen.findByRole('main');
    await page().findByRole('heading', { name: 'New Conversion' });

    await user.type(textbox('Name'), 'Thank-you page');
    await user.selectOptions(page().getByRole('combobox', { name: 'Type' }), 'pageview');
    await user.selectOptions(page().getByRole('combobox', { name: 'URL' }), 'contains');
    await user.clear(textbox('Path'));
    await user.click(page().getByRole('button', { name: 'Save' }));
    expect(await page().findByText('Enter a path, such as /thank-you.')).toBeTruthy();

    await user.type(textbox('Path'), '/thanks');
    expect(page().getByText('Counts /thanks?plan=pro as /thanks.')).toBeTruthy();
    await user.click(page().getByRole('switch', { name: 'Ignore Query Strings' }));
    await user.click(page().getByRole('button', { name: 'Save' }));

    await waitFor(() =>
      expect(sentBodies(fetchMock, `POST /api/sites/${SITE.id}/goals`)).toEqual([
        {
          key: 'thank-you-page',
          name: 'Thank-you page',
          type: 'pageview',
          settings: { page: { match: 'contains', path: '/thanks', ignoreQuery: false } },
          count: 'once',
        },
      ]),
    );
  });

  it('saves time on page, counted every time with a value, under a key of its own', async () => {
    const fetchMock = stubWorker();
    const { user } = renderApp(`${PATH}?goal=new`);
    await screen.findByRole('main');
    await page().findByRole('heading', { name: 'New Conversion' });

    await user.type(textbox('Key'), 'engaged');
    await user.type(textbox('Name'), 'Engaged 90 seconds');
    expect(textbox('Key').value).toBe('engaged');
    await user.selectOptions(page().getByRole('combobox', { name: 'Type' }), 'time');
    await user.clear(page().getByRole('spinbutton', { name: 'Time on Page' }));
    await user.type(page().getByRole('spinbutton', { name: 'Time on Page' }), '90');
    await user.click(page().getByRole('switch', { name: 'Count Active Time Only' }));
    await user.click(page().getByRole('radio', { name: 'Every Time' }));
    await user.type(page().getByRole('spinbutton', { name: 'Value' }), '5');
    await user.click(page().getByRole('button', { name: 'Save' }));

    await waitFor(() =>
      expect(sentBodies(fetchMock, `POST /api/sites/${SITE.id}/goals`)).toEqual([
        {
          key: 'engaged',
          name: 'Engaged 90 seconds',
          type: 'time',
          settings: { seconds: 90, activeOnly: false, page: ALL_PAGES },
          count: 'every',
          value: 5,
        },
      ]),
    );
  });

  it('keeps a conversion when deleting it is cancelled', async () => {
    const fetchMock = stubWorker();
    const { user } = renderApp(`${PATH}?goal=${CODE_GOAL.id}`);
    await screen.findByRole('main');
    await page().findByRole('heading', { name: CODE_GOAL.name });

    await user.click(page().getByRole('button', { name: 'Delete' }));
    const dialog = within(await screen.findByRole('alertdialog'));
    await user.click(dialog.getByRole('button', { name: 'Cancel' }));

    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(sentBodies(fetchMock, `DELETE /api/goals/${CODE_GOAL.id}`)).toEqual([]);
    expect((await list()).getByRole('link', { name: /Trial started/ })).toBeTruthy();
  });

  it('asks only Webflow sites about successful submissions', async () => {
    stubWorker();
    const { user } = renderApp(PATH);
    await screen.findByRole('main');
    await page().findByRole('heading', { name: CLICK_GOAL.name });

    await user.selectOptions(page().getByRole('combobox', { name: 'Type' }), 'submit');
    expect(page().queryByRole('switch', { name: 'Only Successful Submissions' })).toBeNull();
  });
});
