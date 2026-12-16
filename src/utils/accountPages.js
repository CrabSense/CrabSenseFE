export function accountPage(rows, requested, size) {
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const index = Math.max(1, Math.min(requested, pages));
  const offset = (index - 1) * size;
  return {
    rows: rows.slice(offset, offset + size),
    first: rows.length ? offset + 1 : 0,
    last: Math.min(offset + size, rows.length),
    total: rows.length, pages, index, size,
  };
}
