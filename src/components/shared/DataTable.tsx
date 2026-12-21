import React, { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight } from 'lucide-react';

export interface ColumnDef<T> {
  key: string;
  header: string;
  align?: 'left' | 'right';
  sortValue?: (row: T) => string | number;
  render: (row: T) => React.ReactNode;
}

interface DataTableProps<T> {
  data: T[];
  columns: ColumnDef<T>[];
  rowKey: (row: T, index: number) => string;
  pageSize?: number;
  emptyMessage?: string;
  onRowClick?: (row: T) => void;
  selectedRowKey?: string;
}

export function DataTable<T>({
  data,
  columns,
  rowKey,
  pageSize = 15,
  emptyMessage = 'No matching records found.',
  onRowClick,
  selectedRowKey,
}: DataTableProps<T>) {
  const [sortKey, setSortKey] = useState<string>('');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState<number>(1);

  const sortedData = useMemo(() => {
    if (!sortKey) return data;
    const col = columns.find((c) => c.key === sortKey);
    if (!col?.sortValue) return data;
    const extractor = col.sortValue;
    return [...data].sort((a, b) => {
      const va = extractor(a);
      const vb = extractor(b);
      if (typeof va === 'number' && typeof vb === 'number') {
        return sortDir === 'asc' ? va - vb : vb - va;
      }
      return sortDir === 'asc'
        ? String(va).localeCompare(String(vb))
        : String(vb).localeCompare(String(va));
    });
  }, [data, columns, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(sortedData.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageData = sortedData.slice((safePage - 1) * pageSize, safePage * pageSize);

  const handleSort = (key: string, sortable: boolean) => {
    if (!sortable) return;
    setPage(1);
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('desc');
    }
  };

  if (data.length === 0) {
    return <div className="table-empty">{emptyMessage}</div>;
  }

  return (
    <div className="table-container">
      <div className="table-scroll">
        <table className="data-table">
          <thead>
            <tr>
              {columns.map((col) => {
                const sortable = Boolean(col.sortValue);
                const isSorted = sortKey === col.key;
                return (
                  <th
                    key={col.key}
                    className={`${col.align === 'right' ? 'text-right' : 'text-left'} ${
                      sortable ? 'sortable-th' : ''
                    }`}
                    onClick={() => handleSort(col.key, sortable)}
                  >
                    <span className="th-inner">
                      <span>{col.header}</span>
                      {sortable &&
                        (isSorted ? (
                          sortDir === 'asc' ? (
                            <ArrowUp size={13} />
                          ) : (
                            <ArrowDown size={13} />
                          )
                        ) : (
                          <ArrowUpDown size={13} className="muted-icon" />
                        ))}
                    </span>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {pageData.map((row, idx) => {
              const key = rowKey(row, (safePage - 1) * pageSize + idx);
              const isSelected = selectedRowKey && key === selectedRowKey;
              return (
                <tr
                  key={key}
                  className={`${onRowClick ? 'clickable-row' : ''} ${
                    isSelected ? 'selected-row' : ''
                  }`}
                  onClick={() => onRowClick?.(row)}
                >
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      className={col.align === 'right' ? 'text-right' : 'text-left'}
                    >
                      {col.render(row)}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="table-pagination">
          <span className="pagination-info">
            Showing {(safePage - 1) * pageSize + 1}–
            {Math.min(safePage * pageSize, sortedData.length)} of {sortedData.length}
          </span>
          <div className="pagination-controls">
            <button
              type="button"
              className="btn btn-sm btn-secondary"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              <ChevronLeft size={14} />
              <span>Prev</span>
            </button>
            <span className="pagination-page">
              Page {safePage} / {totalPages}
            </span>
            <button
              type="button"
              className="btn btn-sm btn-secondary"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              <span>Next</span>
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
