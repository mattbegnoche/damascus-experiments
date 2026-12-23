import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { Experiment } from '../src/api/schemas';
import { SIGNED_IN, type StubRoutes, sentBodies, stubApi } from './support/api';
import { COMPLETED, DRAFT, EXPERIMENTS, NOW, RUNNING, SITE } from './support/fixtures';
import { GOALS } from './support/goals';
import { renderApp } from './support/render';
import { goalResult, results } from './support/results';
import { fakeWorker } from './support/worker';

type User = ReturnType<typeof renderApp>['user'];
type Scope = ReturnType<typeof within>;

const NOW_ISO = new Date(NOW).toISOString();
const PRIMARY = { key: 'view-all-works', name: 'View All Click', isPrimary: true } as const;
const SHEET_NAME = /^Edit Experiment/;
const REFUSAL = 'This experiment changed while you were updating it. Load it again and retry.';

/** Signed in to a Worker that remembers the edits the app sends. */
function stubWorker(routes: StubRoutes = {}) {
  return stubApi({
    ...SIGNED_IN,
    ...fakeWorker(EXPERIMENTS, NOW_ISO),
    [`GET /api/sites/${SITE.id}/goals`]: { data: GOALS },
    [`GET /api/experiments/${COMPLETED.id}/results`]: {
      data: results(COMPLETED.id, [goalResult(PRIMARY)]),
    },
    ...routes,
  });
}

function page() {
  return within(screen.getByRole('main'));
}

function experimentPath(experimentId: string): string {
  return `/sites/${SITE.id}/experiments/${experimentId}`;
}

function edits(experimentId: string): string {
  return `PATCH /api/experiments/${experimentId}`;
}

/** Opens a test's page, then the sheet or dialog its Edit Test button opens. */
async function openEditor(experimentId: string, name: RegExp | string = SHEET_NAME) {
  const { user } = renderApp(experimentPath(experimentId));
  await screen.findByRole('main');
  await user.click(await page().findByRole('button', { name: 'Edit Test' }));
  return { user, editor: within(await screen.findByRole('dialog', { name })) };
}

async function show(user: User, editor: Scope, section: string) {
  await user.click(editor.getByRole('radio', { name: section }));
}

async function retype(user: User, field: HTMLElement, text: string) {
  await user.clear(field);
  await user.type(field, text);
}

async function closed() {
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
}

describe('editing a test', () => {
  it('saves only what changed in a draft, then shows it on the page', async () => {
    const fetchMock = stubWorker();
    const { user, editor } = await openEditor(DRAFT.id);

    const name = editor.getByRole('textbox', { name: 'Name' });
    expect(name).toHaveProperty('value', 'Hero copy');
    expect(editor.getByRole('textbox', { name: 'Key' })).toHaveProperty('readOnly', true);
    await retype(user, name, 'Hero headline');
    await show(user, editor, 'Audience');
    fireEvent.change(editor.getByRole('slider', { name: 'Visitors in the Test' }), {
      target: { value: '50' },
    });
    await user.click(editor.getByRole('button', { name: 'Save Changes' }));

    await closed();
    expect(sentBodies(fetchMock, edits(DRAFT.id))).toEqual([
      { name: 'Hero headline', traffic: 50 },
    ]);
    expect(page().getByRole('heading', { level: 1, name: 'Hero headline' })).toBeTruthy();
  });

  it('warns that a new split starts a running test’s results over', async () => {
    const fetchMock = stubWorker();
    const { user, editor } = await openEditor(RUNNING.id);

    await show(user, editor, 'Variants');
    expect(
      editor.getByText(
        'The test is live, so deploy a new variant’s code before saving. Until then, visitors put in it see control and aren’t counted.',
      ),
    ).toBeTruthy();
    await user.type(editor.getByRole('textbox', { name: 'Variant B Name' }), 'Show open times');
    expect(editor.queryByText(/starts the results over/)).toBeNull();
    await show(user, editor, 'Audience');
    await retype(user, editor.getByRole('spinbutton', { name: 'Control' }), '60');
    await retype(user, editor.getByRole('spinbutton', { name: 'Variant B' }), '40');
    expect(editor.getByText('The new split starts the results over from now.')).toBeTruthy();
    await user.click(editor.getByRole('button', { name: 'Save Changes' }));

    await closed();
    expect(sentBodies(fetchMock, edits(RUNNING.id))).toEqual([
      {
        variants: [
          { key: 'a', name: 'Control', weight: 60 },
          { key: 'b', name: 'Show open times', weight: 40 },
        ],
      },
    ]);
  });

  it('closes without sending anything when nothing changed', async () => {
    const fetchMock = stubWorker();
    const { user, editor } = await openEditor(RUNNING.id);

    await user.click(editor.getByRole('button', { name: 'Save Changes' }));

    await closed();
    expect(sentBodies(fetchMock, edits(RUNNING.id))).toEqual([]);
  });

  it('shows what to fix in the section that has it', async () => {
    const fetchMock = stubWorker();
    const { user, editor } = await openEditor(DRAFT.id);

    await user.clear(editor.getByRole('textbox', { name: 'Name' }));
    await show(user, editor, 'Goal');
    await user.click(editor.getByRole('button', { name: 'Save Changes' }));

    expect(await editor.findByText('Give the test a name.')).toBeTruthy();
    expect(editor.getByRole('radio', { name: 'Details' })).toHaveProperty('checked', true);
    expect(sentBodies(fetchMock, edits(DRAFT.id))).toEqual([]);
  });

  it('keeps the sheet open with the Worker’s refusal', async () => {
    stubWorker({
      [edits(RUNNING.id)]: { status: 409, error: { code: 'conflict', message: REFUSAL } },
    });
    const { user, editor } = await openEditor(RUNNING.id);

    await retype(user, editor.getByRole('textbox', { name: 'Name' }), 'Homepage check');
    await user.click(editor.getByRole('button', { name: 'Save Changes' }));

    expect((await editor.findByRole('alert')).textContent).toBe(REFUSAL);
    expect(screen.getByRole('dialog', { name: SHEET_NAME })).toBeTruthy();
  });

  it('says when a test has settings this version of the app doesn’t know', async () => {
    const newer: Experiment = { ...DRAFT, page: { match: 'regex', path: '^/hero' } };
    stubWorker({ [`GET /api/sites/${SITE.id}/experiments`]: { data: [newer] } });
    const { user, editor: dialog } = await openEditor(DRAFT.id, 'Edit Experiment');

    expect(
      screen.getByRole('dialog', {
        description:
          'This test uses settings this version of the app doesn’t know. Reload the page to get the newest version.',
      }),
    ).toBeTruthy();
    await user.click(dialog.getByRole('button', { name: 'Close' }));

    await closed();
  });
});

describe('editing a finished test', () => {
  it('changes only its name and hypothesis', async () => {
    const fetchMock = stubWorker();
    const { user, editor: dialog } = await openEditor(COMPLETED.id, 'Edit Test');

    expect(
      screen.getByRole('dialog', {
        description:
          'A completed test keeps its page, variants and goals. You can still change its name and hypothesis.',
      }),
    ).toBeTruthy();
    expect(dialog.getByRole('textbox', { name: 'Name' })).toHaveProperty('value', 'CTA color');
    expect(dialog.queryByRole('textbox', { name: 'Key' })).toBeNull();
    await user.type(dialog.getByRole('textbox', { name: 'Hypothesis' }), 'Red reads as a warning.');
    await user.click(dialog.getByRole('button', { name: 'Save Changes' }));

    await closed();
    expect(sentBodies(fetchMock, edits(COMPLETED.id))).toEqual([
      { hypothesis: 'Red reads as a warning.' },
    ]);
  });

  it('asks for a name before saving', async () => {
    const fetchMock = stubWorker();
    const { user, editor: dialog } = await openEditor(COMPLETED.id, 'Edit Test');

    await user.clear(dialog.getByRole('textbox', { name: 'Name' }));
    await user.click(dialog.getByRole('button', { name: 'Save Changes' }));

    expect(await dialog.findByText('Give the test a name.')).toBeTruthy();
    expect(sentBodies(fetchMock, edits(COMPLETED.id))).toEqual([]);
  });
});
