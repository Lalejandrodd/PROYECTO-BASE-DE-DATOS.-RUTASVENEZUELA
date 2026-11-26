import { useMemo, useState } from 'react';

// Quita tildes y mayúsculas para que "Mérida" coincida con "merida".
const norm = (v) => String(v ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

const cmp = (a, b) => {
  if (a == null && b == null) return 0;
  if (a == null) return 1;
  if (b == null) return -1;
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  return String(a).localeCompare(String(b), 'es', { numeric: true, sensitivity: 'base' });
};

const getValue = (row, col) => (col.value ? col.value(row) : row[col.key]);

/**
 * Tabla genérica con búsqueda, orden por columna y paginado.
 *
 * columns: [{ key, label, sortable = true, searchable = true, value?(row), render?(row), align? }]
 *   value  -> valor usado para ordenar y buscar cuando difiere de row[key]
 *   render -> contenido de la celda (botones, badges, enlaces)
 * rows: arreglo de objetos. rowKey: nombre de campo o función(row) con un identificador único.
 */
export default function DataTable({
  columns,
  rows = [],
  rowKey = 'id',
  pageSizes = [5, 10, 25],
  defaultPageSize = pageSizes[0],
  initialSort = null, // { key, dir: 'asc' | 'desc' }
  searchable = true,
  searchPlaceholder = 'Buscar en la tabla',
  toolbar = null, // controles extra a la derecha de la búsqueda
  emptyText = 'No hay resultados para mostrar.',
  loading = false,
  onRowClick,
  ariaLabel = 'Tabla de datos',
}) {
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState(initialSort || { key: null, dir: 'asc' });
  const [size, setSize] = useState(defaultPageSize);
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const q = norm(query.trim());
    if (!q) return rows;
    const cols = columns.filter((c) => c.searchable !== false);
    return rows.filter((r) => cols.some((c) => norm(getValue(r, c)).includes(q)));
  }, [rows, columns, query]);

  const sorted = useMemo(() => {
    const col = columns.find((c) => c.key === sort.key);
    if (!col) return filtered;
    const m = sort.dir === 'asc' ? 1 : -1;
    return [...filtered].sort((a, b) => m * cmp(getValue(a, col), getValue(b, col)));
  }, [filtered, columns, sort]);

  const total = sorted.length;
  const pages = Math.max(1, Math.ceil(total / size));
  const current = Math.min(page, pages);
  const from = total === 0 ? 0 : (current - 1) * size + 1;
  const to = Math.min(current * size, total);
  const visible = sorted.slice((current - 1) * size, current * size);

  const first = Math.max(1, Math.min(current - 2, pages - 4));
  const numbers = Array.from({ length: Math.min(5, pages) }, (_, i) => first + i);

  const toggleSort = (col) => {
    if (col.sortable === false) return;
    setSort((s) => (s.key === col.key ? { key: col.key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key: col.key, dir: 'asc' }));
    setPage(1);
  };
  const keyOf = (r) => (typeof rowKey === 'function' ? rowKey(r) : r[rowKey]);

  return (
    <div className="datatable">
      {(searchable || toolbar) && (
        <div className="toolbar">
          {searchable && (
            <label className="toolbar__search">
              <span className="icon" aria-hidden="true">search</span>
              <input type="search" value={query} placeholder={searchPlaceholder} aria-label={searchPlaceholder}
                onChange={(e) => { setQuery(e.target.value); setPage(1); }} />
            </label>
          )}
          {toolbar && <div className="toolbar__controls">{toolbar}</div>}
        </div>
      )}

      <div className="table-card">
        <div className="table-scroll">
          <table className="data-table" aria-label={ariaLabel} aria-busy={loading}>
            <thead>
              <tr>
                {columns.map((c) => {
                  const sortable = c.sortable !== false;
                  const active = sort.key === c.key;
                  return (
                    <th key={c.key} scope="col" style={{ textAlign: c.align }}
                      className={sortable ? 'is-sortable' : undefined}
                      aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined}
                      tabIndex={sortable ? 0 : undefined}
                      onClick={() => toggleSort(c)}
                      onKeyDown={(e) => { if (sortable && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); toggleSort(c); } }}>
                      {c.label}
                      {sortable && (
                        <span className="icon" aria-hidden="true" style={{ fontSize: 16, verticalAlign: 'middle', marginLeft: 4, opacity: active ? 1 : 0.4 }}>
                          {active ? (sort.dir === 'asc' ? 'arrow_upward' : 'arrow_downward') : 'unfold_more'}
                        </span>
                      )}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {visible.length === 0 ? (
                <tr><td colSpan={columns.length}>{loading ? 'Cargando datos' : emptyText}</td></tr>
              ) : (
                visible.map((r) => (
                  <tr key={keyOf(r)} onClick={onRowClick ? () => onRowClick(r) : undefined}
                    style={onRowClick ? { cursor: 'pointer' } : undefined}>
                    {columns.map((c) => (
                      <td key={c.key} style={{ textAlign: c.align }}>{c.render ? c.render(r) : getValue(r, c)}</td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="pagination">
          <span aria-live="polite">Mostrando {from}-{to} de {total}</span>
          <label>
            Filas{' '}
            <select className="select-pill" value={size} onChange={(e) => { setSize(Number(e.target.value)); setPage(1); }}>
              {pageSizes.map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </label>
          <nav className="pagination__btns" aria-label="Paginación">
            <button type="button" className="page-btn" disabled={current === 1} onClick={() => setPage(current - 1)} aria-label="Página anterior">
              <span className="icon" style={{ fontSize: 18 }}>chevron_left</span>
            </button>
            {numbers.map((n) => (
              <button key={n} type="button" className={`page-btn${n === current ? ' is-active' : ''}`}
                aria-current={n === current ? 'page' : undefined} onClick={() => setPage(n)}>{n}</button>
            ))}
            <button type="button" className="page-btn" disabled={current === pages} onClick={() => setPage(current + 1)} aria-label="Página siguiente">
              <span className="icon" style={{ fontSize: 18 }}>chevron_right</span>
            </button>
          </nav>
        </div>
      </div>
    </div>
  );
}
