import { Icon } from '@damascus/ui/icons';
import { useNavigate } from '@tanstack/react-router';
import type { ChangeEvent, ReactElement } from 'react';
import type { Site } from '../api/schemas';
import type { StatusFilter } from '../experiments/filters';
import { platformLabel } from '../platforms';
import { avatarColor, initials } from './site-avatar';

const CHEVRON_SIZE = 13;

interface SiteSwitcherProps {
  readonly sites: readonly Site[];
  /** Undefined when the address names no site in the list. */
  readonly siteId: string | undefined;
  readonly status: StatusFilter;
}

/**
 * The sidebar's site card, as the canvas draws it. A native select covers the
 * card, so choosing a site works by keyboard and screen reader like any other.
 */
export function SiteSwitcher({ sites, siteId, status }: SiteSwitcherProps): ReactElement {
  const navigate = useNavigate();
  const site = sites.find((candidate) => candidate.id === siteId);

  function handleChange(event: ChangeEvent<HTMLSelectElement>): void {
    void navigate({
      to: '/sites/$siteId',
      params: { siteId: event.target.value },
      search: { status },
    });
  }

  return (
    <div className="app-site">
      <span
        className="app-site__avatar"
        aria-hidden="true"
        style={site ? { backgroundColor: avatarColor(site.id) } : undefined}
      >
        {site ? initials(site.name) : '?'}
      </span>
      <span className="app-site__text">
        <span className="app-site__name">{site?.name ?? 'Choose a site'}</span>
        {site && (
          <span className="app-site__detail">{`${site.domain} · ${platformLabel(site.platform)}`}</span>
        )}
      </span>
      <Icon name="updown" size={CHEVRON_SIZE} className="app-site__chevron" />
      <select
        className="app-site__select"
        aria-label="Site"
        value={siteId ?? ''}
        onChange={handleChange}
      >
        {siteId === undefined && (
          <option value="" disabled>
            Choose a site
          </option>
        )}
        {sites.map((candidate) => (
          <option key={candidate.id} value={candidate.id}>
            {`${candidate.name} · ${candidate.domain}`}
          </option>
        ))}
      </select>
    </div>
  );
}
