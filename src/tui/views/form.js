import {
  Button,
  Form,
  Input,
  RadioGroup,
  Select,
  Switch,
  Textarea,
  paint,
  text,
  truncate,
  widthOf,
} from '../../../vendor/tui/index.js';
import { formParts } from '../dialog-control.js';
import { drawScrollbar } from './draw.js';

const LABEL_COLUMNS = 16;
const WIDE = 50;
const LIST_ROWS = 9;

/** The name of the part of each component that takes the keys. */
const FOCUS_PART = { text: 'field', textarea: 'field' };
const idOf = (dialog, name) => `form-${dialog.id}:${name}`;
const focusIdOf = (dialog, { name, type }) => `${idOf(dialog, name)}/${FOCUS_PART[type] || 'content'}`;

/** Where every field goes. A label stands before its field, or above it when there is little room. */
export function planForm({ fields }, columns) {
  const isWide = columns >= WIDE;
  let y = 0;
  const places = fields.map((field) => {
    const rows = (field.rows || 1) + (isWide ? 0 : 1);
    const place = { field, y, rows };
    y += rows;
    return place;
  });
  return { isWide, places, rows: y };
}

const isText = ({ type }) => type === 'text' || type === 'textarea';

/** The field that has the focus, which a click can have moved. */
function findFocus(frame, dialog) {
  const parts = formParts(dialog);
  if (dialog.mustFocus) {
    dialog.mustFocus = false;
    frame.focused = focusIdOf(
      dialog,
      parts.find(({ name }) => name === dialog.focus),
    );
  }
  const part = parts.find((candidate) => focusIdOf(dialog, candidate) === frame.focused);
  if (part) dialog.focus = part.name;
  dialog.focus ??= parts[0].name;
  if (!part)
    frame.focused = focusIdOf(
      dialog,
      parts.find(({ name }) => name === dialog.focus),
    );
}

/** Scroll to the field with the focus when that has moved, and otherwise leave the wheel's place alone. */
function scrollForm(dialog, { places, rows: total }, rows) {
  const last = Math.max(0, total - rows);
  const place = places.find(({ field }) => field.name === dialog.focus);
  if (place && dialog.shown !== dialog.focus) {
    dialog.scroll = Math.max(place.y + place.rows - rows, Math.min(dialog.scroll ?? 0, place.y));
  }
  dialog.shown = dialog.focus;
  dialog.scroll = Math.max(0, Math.min(dialog.scroll ?? 0, last));
}

const DRAW = {
  text(frame, rect, { props, field, app, submit }) {
    const { name } = field;
    const { values } = app.state.dialog;
    Input.Root(
      frame,
      {
        ...props,
        value: values[name],
        placeholder: 'empty',
        onValueChange: (value) => props.change(value),
        onSubmit: submit,
        onKey: moveByArrow(app),
      },
      (root) => Input.Field(root, rect),
    );
  },
  textarea(frame, rect, { props, field, app, submit }) {
    const { name } = field;
    const { values } = app.state.dialog;
    Textarea.Root(
      frame,
      {
        ...props,
        value: values[name],
        placeholder: 'empty',
        onValueChange: (value) => props.change(value),
        onSubmit: submit,
        onKey: moveByArrow(app),
      },
      (root) => Textarea.Field(root, rect),
    );
  },
  select(frame, rect, { props, field, app, theme, bottom }) {
    const { dialog } = app.state;
    const isOpen = dialog.openSelect === field.name;
    const rows = isOpen ? Math.min(field.options.length + 1, LIST_ROWS, bottom - rect.y) : 1;
    // The open list lies on other fields. Its own color and an empty row keep it apart from them.
    const style = isOpen ? theme.raised.surface : props.style;
    if (isOpen) paint(frame, { ...rect, rows: Math.min(rows + 1, bottom - rect.y) }, style);
    Select.Root(
      frame,
      {
        ...props,
        style,
        label: undefined,
        items: field.options,
        value: dialog.values[field.name],
        placeholder: 'Choose',
        loop: false,
        open: isOpen,
        onOpenChange: (open) => {
          dialog.openSelect = open ? field.name : null;
        },
        onValueChange: (value) => props.change(value),
      },
      (root) => Select.Content(root, { ...rect, rows }),
    );
  },
  choice(frame, rect, { props, field, app }) {
    RadioGroup.Root(
      frame,
      {
        ...props,
        items: field.options,
        value: app.state.dialog.values[field.name],
        loop: false,
        onValueChange: (value) => props.change(value),
      },
      (root) =>
        RadioGroup.Content(root, rect, (content) => {
          let { x } = rect;
          for (const option of field.options) {
            const columns = widthOf(option.label) + 2;
            RadioGroup.Item(content, { ...rect, x, columns }, null, option);
            x += columns + 2;
          }
        }),
    );
  },
  switch(frame, rect, { props, field, app }) {
    Switch.Root(
      frame,
      {
        ...props,
        label: app.state.dialog.values[field.name] ? 'yes' : 'no',
        checked: app.state.dialog.values[field.name],
        onCheckedChange: (value) => props.change(value),
      },
      (root) => Switch.Content(root, rect),
    );
  },
};

const moveByArrow = (app) => (key) => {
  const step = { up: -1, down: 1 }[key.name];
  if (step) app.moveFocus(step);
  return Boolean(step);
};

const withoutBackground = (style) => ({ ...style, bg: undefined });

/** Colors for the native parts, on the surface of a dialog. Its background is the `style` of each. */
function stylesFor({ overlay, buttonOn }) {
  return {
    surface: overlay.button,
    primary: withoutBackground(overlay.accent),
    selected: withoutBackground(overlay.strong),
    muted: withoutBackground(overlay.muted),
    destructive: withoutBackground(overlay.bad),
    // The default highlight swaps the colors, which these already are.
    highlight: { ...buttonOn, inverse: Boolean(buttonOn.inverse) },
  };
}

function drawFields(frame, area, plan, { app, theme, submit, form }) {
  const { dialog } = app.state;
  const { overlay } = theme;
  const bottom = area.y + area.rows;
  const drawField = ({ field, y, rows }) => {
    const top = area.y + y - dialog.scroll;
    if (top < area.y || top + rows > bottom) return;
    const isOn = field.name === dialog.focus;
    const error = form.api.error(field.name);
    const label = `${field.label}${error ? ' !' : ''}`;
    text(frame, area.x - 1, top, isOn ? '▌' : ' ', overlay.accent);
    text(frame, area.x + 1, top, label, error ? overlay.bad : isOn ? overlay.strong : overlay.muted, area);
    const used = plan.isWide ? LABEL_COLUMNS : 1;
    const rect = {
      x: area.x + used,
      y: plan.isWide ? top : top + 1,
      columns: area.columns - used,
      rows: field.rows || 1,
    };
    const props = {
      id: idOf(dialog, field.name),
      label: field.label,
      theme: stylesFor(theme),
      style: { bg: (['choice', 'switch'].includes(field.type) ? overlay.surface : overlay.button).bg },
      change(value) {
        if (isText(field)) form.api.setValue(field.name, value);
        else dialog.values = { ...dialog.values, [field.name]: value };
      },
    };
    if (isText(field)) paint(frame, rect, overlay.button);
    DRAW[field.type](frame, rect, { props, field, app, theme, submit, bottom: bottom + 2 });
  };

  // The open list lies over the fields below it.
  const isOpen = ({ field }) => field.name === dialog.openSelect;
  plan.places.filter((place) => !isOpen(place)).forEach(drawField);
  const track = { ...area, columns: area.columns + 2 };
  drawScrollbar(frame, track, { offset: dialog.scroll, total: plan.rows }, overlay.muted);
  return () => plan.places.filter(isOpen).forEach(drawField);
}

/** The buttons at the bottom, which are always in view. */
function drawButtons(frame, rect, { app, theme, submit }) {
  const { dialog } = app.state;
  let { x } = rect;
  for (const { name, label, run } of dialog.buttons) {
    const columns = widthOf(label) + 4;
    Button.Root(
      frame,
      {
        id: idOf(dialog, name),
        label,
        theme: { primary: theme.overlay.button, highlight: stylesFor(theme).highlight },
        onPress: run ? () => app.leaveForm(run) : submit,
      },
      (root) => Button.Content(root, { ...rect, x, columns }),
    );
    x += columns + 1;
  }
}

/** Several fields at once: text, lists, choices and switches, with one button to save them all. */
export function drawForm(frame, area, app, theme) {
  const { dialog } = app.state;
  const { overlay } = theme;
  findFocus(frame, dialog);
  const plan = planForm(dialog, area.columns);
  const fieldArea = { ...area, rows: area.rows - 3 };
  scrollForm(dialog, plan, fieldArea.rows);
  app.hits.push({
    ...area,
    run: () => {},
    wheel: (step) => {
      dialog.scroll = Math.max(0, Math.min(dialog.scroll + step, plan.rows - fieldArea.rows));
    },
  });

  Form.Root(
    frame,
    {
      id: `form-${dialog.id}`,
      label: dialog.title,
      fields: dialog.fields.filter(isText).map(({ name, label, required, validate }) => ({
        name,
        label,
        required,
        validate,
      })),
      values: dialog.values,
      onValuesChange: (values) => {
        dialog.values = { ...dialog.values, ...values };
      },
      onSubmit: app.submitDialog,
    },
    (form) => {
      const submit = () => {
        form.api.submit(null);
        const [first] = Object.keys(form.api.errors());
        if (first && app.state.dialog === dialog) app.focusField(first);
      };
      app.sendForm = submit;
      const options = { app, theme, submit, form };
      const drawOpenList = drawFields(frame, fieldArea, plan, options);
      const field = dialog.fields.find(({ name }) => name === dialog.focus);
      const error = field && form.api.error(field.name);
      const choice = field?.options?.find(({ value }) => value === dialog.values[field.name]);
      const note = error || choice?.note || field?.note || '';
      const line = { ...area, x: area.x + 1, y: area.y + area.rows - 2, rows: 1 };
      text(frame, line.x, line.y, truncate(note, area.columns - 1), error ? overlay.bad : overlay.muted);
      drawButtons(frame, { ...area, x: area.x + 1, y: line.y + 1, rows: 1 }, options);
      drawOpenList();
    },
  );
}
