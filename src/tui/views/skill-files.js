import { Tree, text, truncate } from '../../../vendor/tui/index.js';
import { underPointer } from './draw.js';

/** Up to this many files every folder starts open. */
const OPEN_ALL = 24;

/** The files as tui's tree wants them: folders with what is in them, each named by its whole path. */
function toTree(files) {
  const root = { children: [] };
  const folders = new Map([['', root]]);
  const folderAt = (path) => {
    if (folders.has(path)) return folders.get(path);
    const cut = path.lastIndexOf('/');
    const folder = { value: `${path}/`, label: `${path.slice(cut + 1)}/`, children: [] };
    folders.set(path, folder);
    folderAt(cut === -1 ? '' : path.slice(0, cut)).children.push(folder);
    return folder;
  };
  for (const file of files) {
    const cut = file.lastIndexOf('/');
    folderAt(cut === -1 ? '' : file.slice(0, cut)).children.push({ value: file, label: file.slice(cut + 1) });
  }
  return { items: root.children, folders: [...folders.values()].slice(1).map(({ value }) => value) };
}

/** On top of what the tree draws: which file is shown, and which row is under the pointer. */
function markFile({ frame, api }, line, row, { path, isFocused, hovered, theme: { raised }, hits }) {
  const hover = `file:${row.value}`;
  hits.push({ ...line, hover });
  const isShown = row.value === path;
  if (!isShown && hover !== hovered) return;
  const isOn = isFocused && api.current() === row.value;
  const style = isOn ? raised.pillOn : isShown ? raised.accent : raised.text;
  const indent = row.depth * 2;
  if (isShown) text(frame, line.x + indent, line.y, '●', style, line);
  const label = truncate(row.label, line.columns - indent - 2);
  text(frame, line.x + indent + 2, line.y, label, hover === hovered ? underPointer(style) : style, line);
}

/**
 * The files of a skill, in tui's own tree. `path` is the one that is shown, and `open` shows one, which can be the
 * same again. It takes the keys only while `isFocused`; the mouse works at any time.
 */
export function drawFiles(frame, rect, options) {
  const { id, files, path, isFocused, isBlocked, theme, open } = options;
  const { raised } = theme;
  const { items, folders } = toTree(files);
  let tree;
  Tree.Root(
    frame,
    {
      id,
      items,
      // Without a chosen one, so that choosing the file that is shown counts as a choice too.
      value: '',
      onValueChange: (value) => (value.endsWith('/') ? tree.toggle(value) : open(value)),
      defaultHighlighted: path,
      defaultExpanded: files.length <= OPEN_ALL ? folders : [],
      loop: false,
      // Letters are shortcuts here.
      typeahead: false,
      focusable: isFocused,
      autoFocus: isFocused,
      disabled: isBlocked,
      style: raised.text,
      theme: {
        highlight: raised.pillOn,
        disabled: {},
        muted: raised.muted,
      },
    },
    (root) => {
      tree = root.api;
      Tree.Content(root, rect, (content) => {
        const top = content.api.settle(rect.rows);
        content.api
          .rows()
          .slice(top, top + rect.rows)
          .forEach((row, index) => {
            Tree.Item(content, { ...rect, y: rect.y + index, rows: 1 }, null, row);
            markFile(content, { ...rect, y: rect.y + index, rows: 1 }, row, options);
          });
      });
    },
  );
}
