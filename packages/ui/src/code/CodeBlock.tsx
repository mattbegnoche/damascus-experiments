import { type ReactElement, type ReactNode, useEffect, useId, useState } from 'react';
import { Button } from '../button/Button';
import { cx } from '../internal/cx';

/** How long "Copied" stays up. */
const COPIED_MS = 2_000;

type CopyState = 'idle' | 'copied' | 'failed';

const COPY_MESSAGES: Readonly<Record<CopyState, string>> = {
  idle: '',
  copied: 'Copied',
  failed: "Couldn't copy. Select the code and copy it instead.",
};

export interface CodeBlockProps {
  /** The code, shown as written. */
  code: string;
  /** Where the code goes, such as a file name. It also names the block. */
  label?: ReactNode;
  className?: string;
}

/** A block of code to paste somewhere else, with a Copy button. */
export function CodeBlock({ code, label, className }: CodeBlockProps): ReactElement {
  const labelId = useId();
  const [copyState, setCopyState] = useState<CopyState>('idle');
  const hasLabel = label !== undefined && label !== null;

  useEffect(() => {
    if (copyState !== 'copied') {
      return;
    }
    const timer = setTimeout(() => setCopyState('idle'), COPIED_MS);
    return () => clearTimeout(timer);
  }, [copyState]);

  async function copy(): Promise<void> {
    try {
      await navigator.clipboard.writeText(code);
      setCopyState('copied');
    } catch {
      // Clipboard access needs a secure page and the browser's permission.
      setCopyState('failed');
    }
  }

  return (
    <figure className={cx('dx-code', className)} aria-labelledby={hasLabel ? labelId : undefined}>
      <div className="dx-code__bar">
        {hasLabel && (
          <figcaption id={labelId} className="dx-code__label">
            {label}
          </figcaption>
        )}
        <span role="status" className="dx-code__status">
          {COPY_MESSAGES[copyState]}
        </span>
        <Button variant="plain" icon="copy" onClick={copy}>
          Copy
        </Button>
      </div>
      <pre className="dx-code__body">
        <code>{code}</code>
      </pre>
    </figure>
  );
}
