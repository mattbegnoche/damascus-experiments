import type { ReactElement } from 'react';
import {
  Checkbox,
  SearchField,
  SegmentedControl,
  type SegmentedOption,
  Select,
  Switch,
  TextField,
} from '../../src';
import { Row, Section } from './Section';

const APPEARANCES: readonly SegmentedOption<string>[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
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
