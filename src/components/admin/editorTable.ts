/*
 * Tables for the article editor, built on the table engine that ships inside @tiptap/pm. Without
 * these, opening an article that has a table and saving it would flatten the table into loose text.
 */
import { Node, type Editor } from '@tiptap/core';
import {
  addColumnAfter,
  addRowAfter,
  deleteColumn,
  deleteRow,
  deleteTable,
  goToNextCell,
  isInTable,
  tableEditing,
} from '@tiptap/pm/tables';
import { TextSelection, type Command } from '@tiptap/pm/state';

const ROLES: Record<string, string> = { table: 'table', tableRow: 'row', tableCell: 'cell', tableHeader: 'header_cell' };

const span = (name: 'colspan' | 'rowspan') => ({
  default: 1,
  parseHTML: (element: HTMLElement) => Number(element.getAttribute(name)) || 1,
  renderHTML: (attributes: Record<string, number>) => (attributes[name] > 1 ? { [name]: attributes[name] } : {}),
});

const cellAttributes = () => ({
  colspan: span('colspan'),
  rowspan: span('rowspan'),
  colwidth: { default: null, rendered: false },
});

const Table = Node.create({
  name: 'table',
  group: 'block',
  content: 'tableRow+',
  isolating: true,
  parseHTML: () => [{ tag: 'table' }],
  renderHTML: () => ['table', ['tbody', 0]],
  // Tells the table engine which node is which (asked once for every node in the editor).
  extendNodeSchema(extension) {
    const role = ROLES[extension.name];
    return role ? { tableRole: role } : {};
  },
  addProseMirrorPlugins: () => [tableEditing()],
  addKeyboardShortcuts() {
    // The editor's state is read again after each step: adding a row changes it.
    const move = (direction: 1 | -1) => goToNextCell(direction)(this.editor.state, this.editor.view.dispatch);
    return {
      Tab: () => {
        if (!isInTable(this.editor.state)) return false;
        // Tab in the last cell starts a new row instead of jumping out of the editor.
        if (!move(1) && addRowAfter(this.editor.state, this.editor.view.dispatch)) move(1);
        return true;
      },
      'Shift-Tab': () => move(-1),
    };
  },
});

const TableRow = Node.create({
  name: 'tableRow',
  content: '(tableCell | tableHeader)*',
  parseHTML: () => [{ tag: 'tr' }],
  renderHTML: () => ['tr', 0],
});

const TableCell = Node.create({
  name: 'tableCell',
  content: 'block+',
  isolating: true,
  addAttributes: cellAttributes,
  parseHTML: () => [{ tag: 'td' }],
  renderHTML: ({ HTMLAttributes }) => ['td', HTMLAttributes, 0],
});

const TableHeader = Node.create({
  name: 'tableHeader',
  content: 'block+',
  isolating: true,
  addAttributes: cellAttributes,
  parseHTML: () => [{ tag: 'th' }],
  renderHTML: ({ HTMLAttributes }) => ['th', HTMLAttributes, 0],
});

export const TABLE_EXTENSIONS = [Table, TableRow, TableCell, TableHeader];

/** A new table with a header row, placed at the cursor, ready to type in its first cell. */
export function insertTable(editor: Editor, rows = 3, columns = 3) {
  const { nodes } = editor.schema;
  const row = (cellType: 'tableHeader' | 'tableCell') =>
    nodes.tableRow.create(null, Array.from({ length: columns }, () => nodes[cellType].createAndFill()!));
  const table = nodes.table.create(null, [row('tableHeader'), ...Array.from({ length: rows - 1 }, () => row('tableCell'))]);

  const tr = editor.state.tr.replaceSelectionWith(table);
  let start = -1;
  tr.doc.descendants((node, position) => {
    if (node === table) start = position;
    return start < 0;
  });
  if (start >= 0) {
    // Leave a line below a table at the very end, so writing can continue after it.
    const end = start + table.nodeSize;
    if (end >= tr.doc.content.size) tr.insert(tr.doc.content.size, nodes.paragraph.create());
    tr.setSelection(TextSelection.near(tr.doc.resolve(start + 1)));
  }
  editor.view.dispatch(tr.scrollIntoView());
  editor.view.focus();
}

const run = (command: Command) => (editor: Editor) => {
  editor.view.focus();
  command(editor.state, editor.view.dispatch);
};

export const tableActions = {
  addRow: run(addRowAfter),
  addColumn: run(addColumnAfter),
  removeRow: run(deleteRow),
  removeColumn: run(deleteColumn),
  remove: run(deleteTable),
};
