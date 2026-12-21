import { Box, Text } from 'ink';
import TextInput from 'ink-text-input';

import { html } from '../html.js';
import { getDistributionLabel, getTierLabel } from '../items.js';
import { clamp, getWindowStart } from '../layout.js';
import { compactText } from '../text.js';
import { COLORS } from '../theme.js';
import { ModalOption, ModalShell } from './modal.js';

const TextField = ({ prompt, value, onChange, placeholder }) => html`
  <${Box} marginTop=${1}>
    <${Text} color=${COLORS.muted}>${`${prompt} `}<//>
    <${TextInput} value=${value} onChange=${onChange} placeholder=${placeholder} />
  <//>
`;

/** Options as `{ id, label, meta, description }`, scrolled to keep the selected one in view. */
function OptionList({ options, selectedIndex, visibleCount = options.length, emptyText }) {
  const start = getWindowStart(selectedIndex, visibleCount, options.length);
  return html`
    <${Box} marginTop=${1} flexDirection="column">
      ${options.length === 0 ? html`<${Text} color=${COLORS.muted}>${emptyText}<//>` : null}
      ${options.slice(start, start + visibleCount).map(
        ({ id, label, meta, description }, index) => html`
          <${ModalOption}
            key=${id}
            selected=${start + index === selectedIndex}
            label=${label}
            meta=${meta}
            description=${description}
          />
        `,
      )}
    <//>
  `;
}

export function SearchOverlay({ query, setQuery, results, selectedIndex, columns, viewport }) {
  const textWidth = viewport.micro ? 72 : 94;
  const options = results.map((skill) => ({
    id: skill.name,
    label: skill.title,
    meta: compactText(
      `${skill.workAreaTitle} shelf · ${skill.branchTitle} · ${skill.sourceTitle} · ${getTierLabel(skill)} / ${getDistributionLabel(skill)}`,
      textWidth,
    ),
    description: compactText(skill.whyHere || skill.description, textWidth),
  }));

  return html`
    <${ModalShell}
      width=${clamp(columns - 6, 56, 110)}
      title="Search the library"
      subtitle="Find skills by name, source, work area, or shelf."
      footerLines=${['Enter opens a skill · Esc closes search']}
    >
      <${TextField} prompt="/" value=${query} onChange=${setQuery} placeholder="skills, work areas, branches, repos" />
      <${OptionList}
        options=${options}
        selectedIndex=${selectedIndex}
        visibleCount=${viewport.micro ? 4 : 8}
        emptyText="No matches yet."
      />
    <//>
  `;
}

export function HelpOverlay({ viewport }) {
  return html`
    <${ModalShell}
      width=${viewport.micro ? 64 : 88}
      title="Atlas help"
      subtitle="Keyboard and navigation for the library view."
      footerLines=${['? or Esc closes help']}
    >
      <${Text} color=${COLORS.text}>Arrow keys move between shelves, sources, installed picks, lanes, and skills.<//>
      <${Text} color=${COLORS.text}>Enter opens the focused shelf, source, lane, or pick.<//>
      <${Text} color=${COLORS.text}>/ opens library search, : opens the command palette, ? closes this help.<//>
      <${Text} color=${COLORS.text}>b or Esc goes back, c opens curator actions, i opens install choices, o opens upstream, q quits.<//>
      <${Text} color=${COLORS.text}>t cycles the house themes.<//>
      <${Text} color=${COLORS.muted}>Shelves are the default view. Sources keep provenance visible. Installed shows what lives in the standard scopes right now.<//>
    <//>
  `;
}

export function PaletteOverlay({ query, setQuery, items, selectedIndex, viewport }) {
  const options = items.map(({ id, label, detail }) => ({ id, label, description: detail }));

  return html`
    <${ModalShell}
      width=${viewport.micro ? 66 : 86}
      title="Command palette"
      subtitle="Jump across shelves, sources, and curator actions."
      footerLines=${['Enter runs the command · Esc closes the palette']}
    >
      <${TextField} prompt=":" value=${query} onChange=${setQuery} placeholder="search actions" />
      <${OptionList}
        options=${options}
        selectedIndex=${selectedIndex}
        visibleCount=${viewport.micro ? 6 : options.length}
        emptyText="No commands match."
      />
    <//>
  `;
}

export function TextEntryOverlay({ title, subtitle, value, setValue, viewport, footerLines }) {
  return html`
    <${ModalShell}
      width=${viewport.micro ? 64 : 86}
      title=${title}
      subtitle=${subtitle}
      footerLines=${footerLines}
    >
      <${TextField} prompt="›" value=${value} onChange=${setValue} />
    <//>
  `;
}

export function MenuOverlay({ title, subtitle, items, selectedIndex, viewport, footerLines }) {
  return html`
    <${ModalShell}
      width=${viewport.micro ? 66 : 88}
      title=${title}
      subtitle=${subtitle}
      footerLines=${footerLines}
    >
      <${OptionList} options=${items} selectedIndex=${selectedIndex} />
    <//>
  `;
}

export function ReviewOverlay({ entries, selectedIndex, viewport }) {
  const options = entries.map(({ skill, reasons }) => ({
    id: skill.name,
    label: skill.title,
    meta: `${skill.workAreaTitle} / ${skill.branchTitle}`,
    description: reasons.join(' · '),
  }));

  return html`
    <${ModalShell}
      width=${viewport.micro ? 68 : 92}
      title="Needs Review"
      subtitle="A derived queue of picks that likely need curator attention."
      footerLines=${['Enter opens the skill · Esc closes review']}
    >
      <${OptionList}
        options=${options}
        selectedIndex=${selectedIndex}
        visibleCount=${viewport.micro ? 5 : 9}
        emptyText="Everything looks recently curated."
      />
    <//>
  `;
}
