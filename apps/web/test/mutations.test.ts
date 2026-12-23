import { QueryClient } from '@tanstack/react-query';
import { describe, expect, it } from 'vitest';
import { addExperiment } from '../src/api/mutations';
import { experimentsQuery } from '../src/api/queries';
import type { Experiment } from '../src/api/schemas';
import { DRAFT, EXPERIMENTS, RUNNING, SITE } from './support/fixtures';

const CREATED: Experiment = { ...DRAFT, id: 'exp_created_1', key: 'booking-copy' };

function listOf(queryClient: QueryClient) {
  return queryClient.getQueryData(experimentsQuery(SITE.id).queryKey);
}

describe('addExperiment', () => {
  it('adds a new test at the end of its site’s list, where the Worker lists the newest', () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData(experimentsQuery(SITE.id).queryKey, [...EXPERIMENTS]);

    addExperiment(queryClient, CREATED);

    expect(listOf(queryClient)).toEqual([...EXPERIMENTS, CREATED]);
  });

  it('replaces a test the list already has, such as after a refetch during its launch', () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData(experimentsQuery(SITE.id).queryKey, [RUNNING, CREATED]);
    const launched: Experiment = { ...CREATED, status: 'running' };

    addExperiment(queryClient, launched);

    expect(listOf(queryClient)).toEqual([RUNNING, launched]);
  });

  it('leaves a list that never loaded for its next fetch', () => {
    const queryClient = new QueryClient();

    addExperiment(queryClient, CREATED);

    expect(listOf(queryClient)).toBeUndefined();
  });
});
