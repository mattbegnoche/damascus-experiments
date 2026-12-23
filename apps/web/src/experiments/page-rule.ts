import type { Experiment } from '../api/schemas';

type PageRule = Experiment['page'];

/** The pages a test runs on, as a short pattern: `/pricing`, `/blog*` or All pages. */
export function describePage(page: PageRule): string {
  switch (page.match) {
    case 'all':
      return 'All pages';
    case 'starts_with':
      return `${page.path}*`;
    case 'ends_with':
      return `*${page.path}`;
    case 'contains':
      return `*${page.path}*`;
    default:
      // `exact`, and any rule a newer Worker adds: the path alone says the most.
      return page.path;
  }
}
