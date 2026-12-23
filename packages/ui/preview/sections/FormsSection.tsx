import type { ReactElement } from 'react';
import {
  Checkbox,
  RadioGroup,
  type RadioOption,
  SearchField,
  SegmentedControl,
  type SegmentedOption,
  Select,
  Switch,
  TextArea,
  TextField,
} from '../../src';
import { Row, Section } from './Section';

const APPEARANCES: readonly SegmentedOption<string>[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

const SHIPPERS: readonly RadioOption<string>[] = [
  {
    value: 'me',
    label: 'Me, in the Designer',
    description: 'Damascus gives you a checklist and checks the live site.',
  },
  {
    value: 'agent',
    label: 'My agent, with the Webflow MCP',
    description: 'Claude Code removes the control and the attributes; you still publish.',
  },
];

export function FormsSection(): ReactElement {
  return (
    <>
      <Section title="Fields">
        <div className="preview__fields">
          <TextField label="Name" defaultValue="Homepage hero headline" />
          <TextField
            label="Page"
            defaultValue="larkspur.coffee/subscribe"
            hint="Where the test runs"
            error="Enter a page on acme.com"
            isMonospace
          />
          <Select label="Match" defaultValue="contains">
            <option value="contains">contains</option>
            <option value="is">is</option>
            <option value="starts-with">starts with</option>
          </Select>
          <SearchField aria-label="Search experiments" />
          <TextArea
            label="Note for History"
            defaultValue="Clear win on demo requests; lead quality looked the same in sales review."
          />
        </div>
      </Section>
      <Section title="Choices">
        <div className="preview__fields">
          <RadioGroup label="Who Ships It" options={SHIPPERS} defaultValue="me" />
        </div>
      </Section>
      <Section title="Toggles">
        <Row>
          <Switch aria-label="Open at login" defaultChecked />
          <Switch aria-label="Show in menu bar" />
          <Checkbox label="Winner found" defaultChecked />
          <Checkbox label="Weekly summary" />
          <SegmentedControl aria-label="Appearance" options={APPEARANCES} defaultValue="system" />
        </Row>
      </Section>
    </>
  );
}
