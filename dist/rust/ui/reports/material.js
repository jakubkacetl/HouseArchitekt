// T29: prezentační modul nad jediným výsledkem material_report().
// Data ani množství zde znovu nepočítáme.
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

  const reasonLabels = { missingTarget: "Cíl vazby chybí", ambiguousTarget: "Cíl vazby není jednoznačný",
    invalidEnd: "Neplatný konec cíle", wrongSystem: "Neslučitelná síť", wrongDirection: "Nesprávný směr vazby",
    cycle: "Cyklická vazba", invalidPath: "Neplatná trasa", targetOutsidePhase: "Existující cíl je skrytý filtrem fáze" };
  if (!summary.complete) {
    const reasons = node('div', undefined, 'material-report__reasons');
    reasons.append(node('h3', 'Důvody neúplnosti'));
    const list = node('ul');
    const issues = summary.routes.issues ?? [];
    if (!issues.length) list.append(node('li', 'Důvod nebyl určen.'));
    for (const issue of issues) {
      const target = issue.targetId ? ` → ${issue.targetId}` : '';
      list.append(node('li', `${issue.floorId} / ${issue.routeId}${target}: ${reasonLabels[issue.reason] ?? issue.reason}`));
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

  const network = node('details', undefined, 'material-report__networks');
  network.append(node('summary', `Kontrola tras všech sítí · ${summary.routes.findings.length} nálezů`));
  const routeTable = node('table', undefined, 'material-report__table');
  const routeHead = node('tr');
  for (const title of ['Podlaží', 'Kód', 'Síť', 'Místní délka', 'Úplná délka']) routeHead.append(node('th', title));
  const routeThead = node('thead'); routeThead.append(routeHead); routeTable.append(routeThead);
  const routeBody = node('tbody');
  for (const route of summary.routes.routes) {
    const tr = node('tr');
    for (const value of [route.floorId, route.code, route.system,
      route.localMm == null ? 'neurčeno' : `${String(route.localMm).replace('.', ',')} mm`,
      route.connectedMm == null ? 'neúplná' : `${String(route.connectedMm).replace('.', ',')} mm`]) {
      tr.append(node('td', value));
    }
    routeBody.append(tr);
  }
  routeTable.append(routeBody); network.append(routeTable);
  const findingLabels = { freeEnd: 'Volný konec trasy', possibleRiser: 'Možná nenapojená stoupačka',
    spatialOverlap: 'Prostorový překryv tras' };
  const findings = node('ul');
  for (const finding of summary.routes.findings.slice(0, 300)) {
    const other = finding.otherId ? ` / ${finding.otherId}` : '';
    findings.append(node('li', `${finding.floorId} · ${finding.routeId}${other}: ${findingLabels[finding.kind] ?? finding.kind} ` +
      `(${String(finding.xMm).replace('.', ',')}, ${String(finding.yMm).replace('.', ',')}, ${String(finding.zMm).replace('.', ',')} mm)`));
  }
  if (summary.routes.findings.length > 300) network.append(node('p', `Zobrazeno prvních 300 z ${summary.routes.findings.length} nálezů.`));
  if (summary.routes.findings.length) network.append(findings);
  const connections = node('ul');
  for (const link of summary.routes.connections) {
    connections.append(node('li', `${link.sourceFloorId} / ${link.sourceId} → ${link.targetFloorId} / ${link.targetId}: ` +
      `${String(link.lengthMm).replace('.', ',')} mm`));
  }
  network.append(node('h3', 'Explicitní prostupy započtené jednou'));
  network.append(connections);
  section.append(network);
  host.replaceChildren(section);
}
