export type ReportCell = string | number | boolean | null | undefined;

function escapeCsvCell(value: ReportCell): string {
  if (value === null || value === undefined) return '';
  const text = String(value);
  if (/[",\n\r]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

function escapeXml(value: ReportCell): string {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Exports rows to UTF-8 BOM CSV compatible with Excel, Google Sheets, and accounting software.
 */
export function downloadCsvReport(
  filenameBase: string,
  headers: string[],
  rows: ReportCell[][]
): void {
  const csvLines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ];
  const bom = '\uFEFF';
  const blob = new Blob([bom + csvLines.join('\r\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  triggerDownload(blob, `${filenameBase}.csv`);
}

/**
 * Exports rows as Excel-compatible SpreadsheetML (.xls) preserving numeric types cleanly.
 */
export function downloadExcelReport(
  filenameBase: string,
  sheetName: string,
  headers: string[],
  rows: ReportCell[][]
): void {
  const cleanSheetName = sheetName.replace(/[\\/?*[\]:]/g, '').slice(0, 31) || 'Report';
  const renderCell = (cell: ReportCell) => {
    if (typeof cell === 'number' && Number.isFinite(cell)) {
      return `<Cell><Data ss:Type="Number">${cell}</Data></Cell>`;
    }
    return `<Cell><Data ss:Type="String">${escapeXml(cell)}</Data></Cell>`;
  };

  const headerXml = `<Row>${headers
    .map((h) => `<Cell><Data ss:Type="String">${escapeXml(h)}</Data></Cell>`)
    .join('')}</Row>`;
  const rowsXml = rows.map((row) => `<Row>${row.map(renderCell).join('')}</Row>`).join('');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
  xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
  <Worksheet ss:Name="${escapeXml(cleanSheetName)}">
    <Table>
      ${headerXml}
      ${rowsXml}
    </Table>
  </Worksheet>
</Workbook>`;

  const blob = new Blob([xml], {
    type: 'application/vnd.ms-excel;charset=utf-8;',
  });
  triggerDownload(blob, `${filenameBase}.xls`);
}
