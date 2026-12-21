import { html } from '../html.js';
import { InstallChooser } from './install-chooser.js';
import { MenuOverlay, ReviewOverlay, TextEntryOverlay } from './overlays.js';

/** Draw a menu or text dialog. Install choices and the review queue have their own layouts. */
export function Dialog({ description, value, setValue, selectedIndex, skill, agent, viewport }) {
  const { type, isMenu, title, subtitle, footerLines, items } = description;

  if (type === 'review') {
    return html`<${ReviewOverlay} entries=${items} selectedIndex=${selectedIndex} viewport=${viewport} />`;
  }

  if (type === 'install') {
    return html`<${InstallChooser}
      skill=${skill}
      agent=${agent}
      options=${items}
      selectedIndex=${selectedIndex}
      columns=${viewport.columns}
      viewport=${viewport}
    />`;
  }

  if (isMenu) {
    return html`<${MenuOverlay}
      title=${title}
      subtitle=${subtitle}
      items=${items}
      selectedIndex=${selectedIndex}
      viewport=${viewport}
      footerLines=${footerLines}
    />`;
  }

  return html`<${TextEntryOverlay}
    title=${title}
    subtitle=${subtitle}
    value=${value}
    setValue=${setValue}
    viewport=${viewport}
    footerLines=${footerLines}
  />`;
}
