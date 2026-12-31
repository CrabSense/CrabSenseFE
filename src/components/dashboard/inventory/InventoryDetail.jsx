import PropTypes from "prop-types";
import { ArrowRight, Box, CheckCircle2, History, Info, TriangleAlert } from "lucide-react";
import { cardIcons } from "../stats/dashboardCards";
import { conditions, reviewLabels } from "./inventory";
import styles from "./Inventory.module.css";

function Fields({ rows }) {
  return <dl>{rows.map(([key, value]) => <div key={key}><dt>{key}</dt><dd>{value ?? "—"}</dd></div>)}</dl>;
}
Fields.propTypes = { rows: PropTypes.array.isRequired };

export default function InventoryDetail({ data, card, areas, format, open, locked }) {
  const { tr, text, number, date } = format;
  const { item, history } = data;
  const boxes = card === "boxes";
  const crab = item.currentCrab;
  const grams = n => n == null ? "—" : number(n) + " g";
  const moment = value => date(value) + " · " + date(value, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  const location = [areas.find(a => a.id === item.areaId)?.code, item.rowCode || item.rowName].filter(Boolean).join(" · ");
  const position = item.tierNumber == null && item.columnNumber == null
    ? tr("Chưa thiết lập vị trí", "Position not configured")
    : [item.tierNumber ?? "—", item.columnNumber ?? "—"].join(" / ");
  const condition = crab?.status === "Quarantined" ? tr("Cách ly", "Quarantined") :
    Object.hasOwn(conditions, crab?.condition) ? tr(...conditions[crab.condition]) : "—";
  const crabIcon = <img src={import.meta.env.BASE_URL + "icons/" + cardIcons.crabs + ".svg"} alt="" />;
  const detailLink = (card, id, label) => <button type="button" disabled={locked} className={styles.cross}
    onClick={() => open({ card, id })}>{label}<ArrowRight size={17} /></button>;
  return <>
    <section className={styles.hero} data-kind={card}>
      {boxes ? <span className={styles.box}><Box size={26} /></span> : crabIcon}
      <div><h3>{item.code}</h3><p>{location}</p></div>
      <span className={styles.badge} data-state={item.state}>
        {boxes ? text(item.state) : crab.status === "Quarantined" ? tr("Cách ly", "Quarantined") : tr("Đang nuôi", "In culture")}
      </span>
    </section>

    {boxes && <>
      <h3 className={styles.title}><Info />{tr("Thông tin hộp", "Box information")}</h3>
      <Fields rows={[[tr("Tầng / Cột", "Tier / Column"), position], [tr("Sức chứa", "Capacity"), number(item.boxCapacity) + tr(" con", " crab")],
        ...(item.reasonCode ? [[text("reason"), text(item.reasonCode)]] : [])]} />
    </>}

    {crab && <>
      <h3 className={styles.title}>{crabIcon}{boxes ? text("crabs") : tr("Thông tin cá thể", "Crab information")}</h3>
      <section className={styles.resident}>
        {boxes && <div className={styles.identity}>{crabIcon}<strong>{crab.code}</strong>
          <span className={styles.badge} data-state={crab.status === "Quarantined" ? crab.status : crab.condition}>{condition}</span></div>}
        <Fields rows={[
          [tr("Lô cua", "Crab lot"), crab.lotCode],
          ...(!boxes ? [[tr("Ngày thả", "Stocked"), moment(crab.stockedAt)],
            [tr("Khối lượng ban đầu", "Initial weight"), grams(crab.initialWeightGram)],
            [tr("Tình trạng", "Condition"), condition]] : []),
          [tr("Khối lượng", "Weight"), grams(crab.weightGram)],
          [tr("Lột xác", "Molting"), text(crab.molted ? "molted" : "unmolted")],
        ]} />
        {boxes && detailLink("crabs", crab.id, tr("Xem chi tiết cua", "View crab details"))}
      </section>
    </>}

    {!boxes && <>
      <h3 className={styles.title}><Box />{tr("Vị trí hiện tại", "Current location")}</h3>
      <Fields rows={[[text("box"), item.boxCode], [tr("Tầng / Cột", "Tier / Column"), position]]} />
      {detailLink("boxes", item.boxId, tr("Xem hộp nuôi", "View box"))}
    </>}
    {boxes && !crab && item.state !== "occupied" && <p className={styles.vacant}>
      {item.state === "available" ? tr("Hộp trống, sẵn sàng thả cua.", "Empty and ready for stocking.")
        : tr("Hộp chưa sẵn sàng để thả cua.", "Not ready for stocking.")}</p>}

    <h3 className={styles.title}><History />{boxes ? tr("Lịch sử sử dụng", "Box history") : tr("Lịch sử phân bổ", "Allocation history")}</h3>
    {!history.length && <p className={styles.muted}>{tr("Chưa có lịch sử phân bổ.", "No allocation history.")}</p>}
    <ol className={styles.history}>
      {history.map((entry, i) => <li key={i}>
        <time>{moment(entry.startTime)}{entry.endTime && " – " + moment(entry.endTime)}</time>
        <p>{boxes ? tr("Tiếp nhận ", "Received ") + entry.crabCode : tr("Nuôi tại ", "Placed in ") + entry.boxCode}</p>
      </li>)}
    </ol>
    {data.hasMoreHistory && <p className={styles.muted}>{tr("Hiển thị 10 lượt gần nhất.", "Showing 10 most recent assignments.")}</p>}
    {item.reviewReason ? <div className={styles.review} role="status"><TriangleAlert size={18} />
      <span>{tr("Cần đối chiếu. ", "Check records. ")}{tr(...reviewLabels[item.reviewReason])}</span></div>
      : crab && <div className={styles.matched}><CheckCircle2 size={19} />
        {tr("Dữ liệu cua và hộp khớp nhau", "Crab and box records match")}</div>}
  </>;
}
InventoryDetail.propTypes = {
  data: PropTypes.object.isRequired, card: PropTypes.string.isRequired, areas: PropTypes.array.isRequired,
  format: PropTypes.object.isRequired, open: PropTypes.func.isRequired, locked: PropTypes.bool.isRequired,
};
