function escapeCsv(value) {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function downloadRequestsCsv(rows, filename = 'parish-requests-report.csv') {
  const headers = [
    'ID',
    'Service',
    'Parishioner',
    'Email',
    'Preferred Date',
    'Preferred Time',
    'Status',
    'Assigned Priest',
    'Assigned Server',
    'Address',
    'Coordinates',
    'Notes',
    'Submitted At',
  ];

  const lines = [
    headers.map(escapeCsv).join(','),
    ...rows.map((r) =>
      [
        r.id,
        r.serviceName,
        r.parishionerName,
        r.parishionerEmail,
        r.preferredDate,
        r.preferredTime,
        r.status,
        r.priestName,
        r.serverName,
        r.address,
        r.coordinates,
        r.notes,
        r.createdAt,
      ]
        .map(escapeCsv)
        .join(',')
    ),
  ];

  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
