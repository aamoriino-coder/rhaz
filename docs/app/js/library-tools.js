// Small desktop dialogs and preferences shared by the library and reader.
export function showDialog(title, content, actions = [{ label: 'Close', value: false }]) {
  const dialog = document.createElement('dialog');
  dialog.className = 'rhaz-dialog';
  const heading = document.createElement('h2');
  heading.textContent = title;
  const body = document.createElement('div');
  if (typeof content === 'string') body.textContent = content;
  else body.append(content);
  const footer = document.createElement('footer');
  dialog.append(heading, body, footer);
  document.body.append(dialog);
  return new Promise((resolve) => {
    let result = false;
    for (const action of actions) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = action.label;
      button.addEventListener('click', () => { result = action.value; dialog.close(); });
      footer.append(button);
    }
    dialog.addEventListener('close', () => { dialog.remove(); resolve(result); }, { once: true });
    dialog.showModal();
  });
}

export function restoreSummary(lib) {
  const box = document.createElement('div');
  const info = document.createElement('p');
  const marks = Object.values(lib.marks || {}).reduce((n, pages) => n + pages.length, 0);
  info.textContent = `${lib.books.length} books, ${marks} marked pages. Existing books will be kept and matching records merged.`;
  const list = document.createElement('ul');
  for (const book of lib.books.slice(0, 12)) {
    const li = document.createElement('li');
    li.textContent = [book.title, book.author].filter(Boolean).join(' · ') || 'Untitled';
    list.append(li);
  }
  if (lib.books.length > 12) {
    const li = document.createElement('li');
    li.textContent = `And ${lib.books.length - 12} more`;
    list.append(li);
  }
  box.append(info, list);
  return box;
}

export const SHORTCUTS = [
  ['Left / right', 'Browse books or turn pages'], ['Enter', 'Open selected book'],
  ['Ctrl + O', 'Add books'], ['Ctrl + F or /', 'Search'], ['I', 'Open My Books'],
  ['D', 'Book details'], ['L', 'Light and room'], ['B', 'Bookmark a page'],
  ['H / P / G / E', 'Highlight, pen, pencil, eraser'], ['+ / − / 0', 'Zoom in, out, reset'],
  ['Ctrl + Z / Ctrl + Y', 'Undo or redo marks'], ['Escape', 'Close the current panel'],
];

export function shortcutList() {
  const list = document.createElement('dl');
  for (const [key, description] of SHORTCUTS) {
    const term = document.createElement('dt');
    const detail = document.createElement('dd');
    term.textContent = key;
    detail.textContent = description;
    list.append(term, detail);
  }
  return list;
}

export function saveText(name, text) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name.replace(/[\\/:*?"<>|]/g, '_');
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

export function artworkSettings(key, changes) {
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem('folio.artworkView') || '{}'); } catch {}
  const view = { x: 50, y: 50, brightness: 100, ...(saved[key] || {}), ...changes };
  if (changes && key) {
    saved[key] = view;
    try { localStorage.setItem('folio.artworkView', JSON.stringify(saved)); } catch {}
  }
  if (key) {
    const art = document.getElementById('room-art');
    art.style.setProperty('--art-position', `${view.x}% ${view.y}%`);
    art.style.setProperty('--art-brightness', String(view.brightness / 100));
  }
  return view;
}
