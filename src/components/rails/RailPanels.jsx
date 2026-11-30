// 2026-11-30 23:52 (+07): khung nội dung, bảng và trạng thái tải dùng màu của trang khung ray.
import PropTypes from "prop-types";

export function Panel({ title, children }) {
  return (
    <section className="rail-panel">
      <h2>{title}</h2>
      {children}
    </section>
  );
}
Panel.propTypes = { title: PropTypes.string.isRequired, children: PropTypes.node };

export function DataTable({ columns, rows, empty }) {
  if (!rows.length) return <p role="status" className="rail-empty">{empty || "Không có dữ liệu."}</p>;
  return (
    <div className="rail-grid-scroll" role="region" aria-label="Bảng dữ liệu" tabIndex={0}>
      <table className="rail-table">
        <thead>
          <tr>{columns.map(column => <th scope="col" key={column.key}>{column.label}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map(row => (
            <tr key={row.id}>
              {columns.map(column => <td key={column.key}>{column.render ? column.render(row) : row[column.key]}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
DataTable.propTypes = { columns: PropTypes.array.isRequired, rows: PropTypes.array.isRequired, empty: PropTypes.string };

export function LoadState({ loading, error, onRetry, children }) {
  if (loading) return <p role="status" className="rail-note">Đang tải dữ liệu...</p>;
  if (!error) return children;
  return (
    <div className="rail-stack">
      <p role="alert" className="rail-alert">{error}</p>
      {onRetry && <div><button type="button" className="rail-button" onClick={onRetry}>Thử lại</button></div>}
    </div>
  );
}
LoadState.propTypes = { loading: PropTypes.bool, error: PropTypes.string, onRetry: PropTypes.func, children: PropTypes.node };
