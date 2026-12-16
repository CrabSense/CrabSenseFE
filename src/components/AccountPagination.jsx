import PropTypes from "prop-types";

export function AccountPagination({ page, english = false, kind = "accounts" }) {
  const { first, last, total, index, pages, size, go } = page;
  const button = "rounded-lg border border-slate-200 px-3 py-2 hover:bg-teal-50 disabled:opacity-40";
  return (
    <nav aria-label={kind === "boxes" ? (english ? "Box pages" : "Phân trang hộp") : (english ? "Account pages" : "Phân trang tài khoản")}
      className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-100 py-3 text-xs text-slate-700">
      <span className="mr-auto" aria-live="polite">{first}–{last} / {total} {kind === "boxes" ? (english ? "boxes" : "hộp") : (english ? "accounts" : "tài khoản")}</span>
      <label>{english ? "Rows" : "Số dòng"}{" "}
        <select className={button} value={size} onChange={e => go(1, Number(e.target.value))}>
          {[10, 20, 50].map(n => <option key={n}>{n}</option>)}
        </select>
      </label>
      <button type="button" className={button} disabled={index <= 1} onClick={() => go(index - 1)}>{english ? "Previous" : "Trước"}</button>
      <span>{index} / {pages}</span>
      <button type="button" className={button} disabled={index >= pages} onClick={() => go(index + 1)}>{english ? "Next" : "Sau"}</button>
    </nav>
  );
}

AccountPagination.propTypes = {
  kind: PropTypes.oneOf(["accounts", "boxes"]),
  english: PropTypes.bool,
  page: PropTypes.shape({
    first: PropTypes.number.isRequired,
    last: PropTypes.number.isRequired,
    total: PropTypes.number.isRequired,
    index: PropTypes.number.isRequired,
    pages: PropTypes.number.isRequired,
    size: PropTypes.number.isRequired,
    go: PropTypes.func.isRequired,
  }).isRequired,
};
