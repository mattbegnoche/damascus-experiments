import { Select } from '@damascus/ui';
import { useNavigate } from '@tanstack/react-router';
import type { ChangeEvent, ReactElement } from 'react';
import type { Site } from '../api/schemas';
import type { StatusFilter } from '../experiments/filters';

interface SitePickerProps {
  readonly sites: readonly Site[];
  /** Undefined when the address names no site in the list. */
  readonly siteId: string | undefined;
  readonly status: StatusFilter;
}

/** Switches to another site's experiments, keeping the status filter. */
export function SitePicker({ sites, siteId, status }: SitePickerProps): ReactElement {
  const navigate = useNavigate();

  function handleChange(event: ChangeEvent<HTMLSelectElement>): void {
    void navigate({
      to: '/sites/$siteId',
      params: { siteId: event.target.value },
      search: { status },
    });
  }

  return (
    <Select label="Site" value={siteId ?? ''} onChange={handleChange}>
      {siteId === undefined && (
        <option value="" disabled>
          Choose a site
        </option>
      )}
      {sites.map((site) => (
        <option key={site.id} value={site.id}>
          {site.domain}
        </option>
      ))}
    </Select>
  );
}
