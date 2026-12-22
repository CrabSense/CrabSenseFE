// 2026-11-30 00:22 (+07): các mảnh giao diện dùng chung của màn khung ray (giao diện sáng và tối).
// 2026-11-30 23:52 (+07): hộp thoại lấy màu theo trang.
import { useContext } from "react";
import PropTypes from "prop-types";
import { Dialog } from "radix-ui";
import { X } from "lucide-react";
import { gridLayout } from "./railModel";
import RailTheme from "./railTheme";
import "./rails.css";

export function Pill({ tone = "neutral", children }) {
  return <span className={"rail-pill rail-pill-" + tone}>{children}</span>;
}
Pill.propTypes = { tone: PropTypes.string, children: PropTypes.node };

export function ActionMessage({ error, notice }) {
  return (
    <>
      {error && <p role="alert" className="rail-alert">{error}</p>}
      {notice && <p role="status" className="rail-notice">{notice}</p>}
    </>
  );
}
ActionMessage.propTypes = { error: PropTypes.string, notice: PropTypes.string };

export function Field({ label, hint, children }) {
  return (
    <label className="rail-field">
      <span>{label}</span>
      {children}
      {hint && <small>{hint}</small>}
    </label>
  );
}
Field.propTypes = { label: PropTypes.string.isRequired, hint: PropTypes.node, children: PropTypes.node.isRequired };

/** Hộp thoại. Không truyền theme thì theo trang đang mở. */
export function RailModal({ title, theme, busy = false, onClose, children }) {
  const pageTheme = useContext(RailTheme);
  return (
    <Dialog.Root open onOpenChange={open => { if (!open && !busy) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="rail-overlay" />
        <Dialog.Content className={"rail-modal rail-" + (theme || pageTheme)} aria-describedby={undefined}>
          <div className="rail-modal-head">
            <Dialog.Title>{title}</Dialog.Title>
            <button type="button" className="rail-icon-button" aria-label="Đóng" onClick={onClose} disabled={busy}>
              <X size={18} aria-hidden="true" />
            </button>
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
RailModal.propTypes = {
  title: PropTypes.string.isRequired,
  theme: PropTypes.oneOf(["light", "dark"]),
  busy: PropTypes.bool,
  onClose: PropTypes.func.isRequired,
  children: PropTypes.node,
};

export function ConfirmModal({ title, theme, busy, error, confirmLabel, danger, onConfirm, onClose, children }) {
  return (
    <RailModal title={title} theme={theme} busy={busy} onClose={onClose}>
      <div className="rail-modal-text">{children}</div>
      <ActionMessage error={error} />
      <div className="rail-actions rail-actions-end">
        <button type="button" className="rail-button" onClick={onClose} disabled={busy}>Không</button>
        <button type="button" className={"rail-button " + (danger ? "rail-button-danger" : "rail-button-primary")} onClick={onConfirm} disabled={busy}>
          {busy ? "Đang gửi..." : confirmLabel}
        </button>
      </div>
    </RailModal>
  );
}
ConfirmModal.propTypes = {
  title: PropTypes.string.isRequired,
  theme: PropTypes.oneOf(["light", "dark"]),
  busy: PropTypes.bool,
  error: PropTypes.string,
  confirmLabel: PropTypes.string.isRequired,
  danger: PropTypes.bool,
  onConfirm: PropTypes.func.isRequired,
  onClose: PropTypes.func.isRequired,
  children: PropTypes.node,
};

/** Lưới ô theo tầng và cột. renderCell trả { tone, title, lines, selected, disabled, label }. */
export function SlotGrid({ tiers, columns, slots, renderCell, onSelect, linkedToRow = false }) {
  const { rows, bottomUp } = gridLayout(tiers, columns, slots, linkedToRow);
  return (
    <div className="rail-grid-scroll" role="region" aria-label="Lưới ô của khung ray" tabIndex={0}>
      <div className="rail-grid" style={{ gridTemplateColumns: "64px repeat(" + columns + ", minmax(104px, 1fr))" }}>
        <span aria-hidden="true" />
        {Array.from({ length: columns }, (_, column) => <span key={column} className="rail-grid-head">Cột {column + 1}</span>)}
        {rows.map((row, tier) => [
          <span key={"tier" + tier} className="rail-grid-head rail-grid-tier">Tầng {bottomUp ? tiers - tier : tier + 1}</span>,
          ...row.map(cell => {
            const view = renderCell(cell);
            return (
              <button type="button" key={cell.key} data-cell={cell.key} aria-label={view.label} aria-pressed={view.selected || false}
                disabled={view.disabled} onClick={() => onSelect(cell)}
                className={"rail-cell rail-cell-" + (view.tone || "neutral") + (view.selected ? " is-selected" : "") + (cell.slot ? "" : " is-empty")}>
                <strong>{view.title}</strong>
                {(view.lines || []).filter(Boolean).map(line => <span key={line}>{line}</span>)}
              </button>
            );
          }),
        ])}
      </div>
    </div>
  );
}
SlotGrid.propTypes = {
  linkedToRow: PropTypes.bool,
  tiers: PropTypes.number.isRequired,
  columns: PropTypes.number.isRequired,
  slots: PropTypes.array.isRequired,
  renderCell: PropTypes.func.isRequired,
  onSelect: PropTypes.func.isRequired,
};
