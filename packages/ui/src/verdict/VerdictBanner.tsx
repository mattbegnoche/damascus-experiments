import { type HTMLAttributes, type ReactElement, type ReactNode, useId } from 'react';
import { cx } from '../internal/cx';

/** `winner`: a red rim and glow. `neutral`: a plain rim. `warning`: an amber rim and glow. */
export type VerdictTone = 'winner' | 'neutral' | 'warning';

export interface VerdictStat {
  /** Short and unique within the banner, such as "Uplift". */
  readonly label: string;
  /** The number, formatted. */
  readonly value: ReactNode;
  /** Shows the value in green. Wins are green; losses stay plain. */
  readonly isPositive?: boolean;
}

export interface VerdictBannerProps
  extends Omit<HTMLAttributes<HTMLElement>, 'title' | 'children'> {
  /** The verdict, said with the confidence the data supports. */
  title: ReactNode;
  message?: ReactNode;
  /** Headline numbers shown at the end, such as chance to beat and uplift. */
  stats?: readonly VerdictStat[];
  /** Buttons for the next step, such as declaring the winner. */
  actions?: ReactNode;
  /** Defaults to `neutral`. */
  tone?: VerdictTone;
  /** The title's heading level, to fit the page outline. Defaults to 2. */
  headingLevel?: 2 | 3 | 4;
}

/**
 * The dark steel panel that carries a screen's one hero moment, such as an
 * experiment's verdict. Set --dx-steel-pattern to the folded-steel image.
 */
export function VerdictBanner({
  title,
  message,
  stats = [],
  actions,
  tone = 'neutral',
  headingLevel = 2,
  className,
  ...rest
}: VerdictBannerProps): ReactElement {
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  return (
    <section
      {...rest}
      aria-labelledby={titleId}
      className={cx('dx-verdict', className)}
      data-tone={tone}
    >
      <div className="dx-verdict__text">
        <Heading id={titleId} className="dx-verdict__title">
          {title}
        </Heading>
        {message !== undefined && <p className="dx-verdict__message">{message}</p>}
      </div>
      {stats.length > 0 && (
        <dl className="dx-verdict__stats">
          {stats.map((stat) => (
            <div key={stat.label} className="dx-verdict__stat">
              <dt>{stat.label}</dt>
              <dd data-positive={stat.isPositive ? 'true' : undefined}>{stat.value}</dd>
            </div>
          ))}
        </dl>
      )}
      {actions !== undefined && <div className="dx-verdict__actions">{actions}</div>}
    </section>
  );
}
