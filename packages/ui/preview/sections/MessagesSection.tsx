import type { ReactElement } from 'react';
import { Button, EmptyState, VerdictBanner } from '../../src';
import { Section } from './Section';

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
