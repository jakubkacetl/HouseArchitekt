// Neaktivní prezentační modul T29. Volající předá jediný výsledek material_report().
// Data ani množství zde znovu nepočítáme; ovládání a stažení přibudou při integraci.
function node(tag, text, className) {
  const element = document.createElement(tag);
  if (text !== undefined) element.textContent = text;
  if (className) element.className = className;
  return element;
}

export function renderMaterialReport(host, result) {
  const { summary } = typeof result === 'string' ? JSON.parse(result) : result;
  if (!summary || !Array.isArray(summary.rows) || !summary.routes) {
    throw new TypeError('Chybí soupis z material_report.');
  }
  const section = node('section', undefined, 'material-report');
  section.setAttribute('aria-label', 'Orientační soupis materiálu');
  const status = node('p', summary.complete
    ? 'Úplný soupis materiálu'
    : 'NEÚPLNÝ SOUPIS — množství jsou pouze známý dílčí součet',
  'material-report__status');
  status.dataset.complete = String(summary.complete);
  status.setAttribute('role', 'status');
  section.append(status);

  if (!summary.complete) {
    const reasons = node('div', undefined, 'material-report__reasons');
    reasons.append(node('h3', 'Důvody neúplnosti'));
    const list = node('ul');
    const issues = summary.routes.issues ?? [];
    if (!issues.length) list.append(node('li', 'Důvod nebyl určen.'));
    for (const issue of issues) {
      const target = issue.targetId ? ` → ${issue.targetId}` : '';
      list.append(node('li', `${issue.floorId} / ${issue.routeId}${target}: ${issue.reason}`));
    }
    reasons.append(list);
    section.append(reasons);
  }

  const table = node('table', undefined, 'material-report__table');
  const head = node('thead');
  const header = node('tr');
  for (const title of ['Síť', 'Položka', 'Jednotka', 'Množství']) {
    header.append(node('th', title));
  }
  head.append(header);
  table.append(head);
  const body = node('tbody');
  for (const row of summary.rows) {
    const tr = node('tr');
    tr.append(node('td', row.system));
    tr.append(node('td', row.item));
    tr.append(node('td', row.unit));
    tr.append(node('td', String(row.quantity).replace('.', ',')));
    body.append(tr);
  }
  table.append(body);
  section.append(table);
  host.replaceChildren(section);
}
