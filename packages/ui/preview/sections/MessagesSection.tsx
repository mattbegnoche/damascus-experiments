import { type ReactElement, useState } from 'react';
import { Button, CodeBlock, Dialog, EmptyState, VerdictBanner } from '../../src';
import { Row, Section } from './Section';

const SNIPPET = `<Experiment id="booking-copy">
  <Variant name="a">Book an appointment</Variant>
  <Variant name="b">See open times this week</Variant>
</Experiment>`;

type OpenDialog = 'alert' | 'sheet' | null;

function DialogsDemo(): ReactElement {
  const [open, setOpen] = useState<OpenDialog>(null);
  const close = (): void => setOpen(null);
  return (
    <Row>
      <Button onClick={() => setOpen('alert')}>Delete Draft…</Button>
      <Button onClick={() => setOpen('sheet')}>Declare Winner…</Button>
      <Dialog
        isOpen={open === 'alert'}
        onClose={close}
        title="Delete the draft “Footer newsletter offer”?"
        description="It was never launched, so no results are lost. This can’t be undone."
        actions={
          <>
            <Button variant="primary" onClick={close}>
              Delete Draft
            </Button>
            <Button data-autofocus onClick={close}>
              Cancel
            </Button>
          </>
        }
      />
      <Dialog
        isOpen={open === 'sheet'}
        layout="sheet"
        onClose={close}
        title="Declare Variant B the Winner"
        description="98.7% chance to beat control · +19.4% demo form submits · 18,402 visitors over 14 days"
        actions={
          <>
            <Button onClick={close}>Cancel</Button>
            <Button variant="primary" onClick={close}>
              Declare Winner
            </Button>
          </>
        }
      />
    </Row>
  );
}

export function MessagesSection(): ReactElement {
  return (
    <>
      <Section title="Verdict">
        <VerdictBanner
          tone="winner"
          headingLevel={4}
          title="Variant B is very likely better"
          message="It passed 95% chance to beat control on day 13. Declare it now, or auto-stop ends the test at 99%."
          stats={[
            { label: 'Chance to Beat', value: '98.7%' },
            { label: 'Uplift', value: '+19.4%', isPositive: true },
          ]}
        />
        <VerdictBanner
          tone="warning"
          headingLevel={4}
          title="Variant B is missing on 2 pages"
          message="Visitors bucketed into B see control there. Republish the site to fix it."
        />
      </Section>
      <Section title="Dialogs">
        <DialogsDemo />
      </Section>
      <Section title="Code">
        <CodeBlock label="src/pages/index.astro" code={SNIPPET} />
      </Section>
      <Section title="Empty states">
        <div className="preview__stats">
          <EmptyState
            headingLevel={4}
            icon="sparkle"
            title="Ask your agent"
            description="Describe the test in plain words; the agent drafts it, tags the page and asks before launching."
            actions={<Button icon="copy">Copy Prompt</Button>}
          />
          <EmptyState
            headingLevel={4}
            icon="code"
            title="Tag elements in Webflow"
            description="Give both versions dx-exp and dx-variant. Damascus finds them when you publish."
          />
        </div>
        <EmptyState
          headingLevel={4}
          layout="inline"
          icon="goals"
          title="Add a goal first"
          description="Tests need something to count: a form submit, a click or a thank-you page."
          actions={<Button icon="plus">Add Conversion</Button>}
        />
      </Section>
    </>
  );
}
