import PropTypes from "prop-types";
import { Link } from "react-router-dom";
import { Dialog } from "radix-ui";
import { ArrowUpRight, ChevronRight, TriangleAlert, X } from "lucide-react";
import SectionState from "../states/SectionState";
import { Indicator, WaterStatus } from "./WaterStatus";
import { Chart, MetricValue } from "./WaterChart";
import { sampleUnit, thresholdText, waterPath } from "./waterQuality";
import styles from "./WaterOverview.module.css";

function Row({ label, children }) {
  return <div><dt>{label}</dt><dd>{children || "—"}</dd></div>;
}

function MetricDetail({ metric: m, data, format, range, setRange, periods, readOnly }) {
  const { tr, value, precise } = format;
  const amount = n => n == null ? "—" : value(n) + (m.kind === "ph" ? "" : " " + m.unit);
  const bench = m.source === "waterbench";
  const lower = m.assessment === "below";
  const outside = lower || m.assessment === "above";
  const distance = outside && amount(Math.abs(m.current - (lower ? m.lower : m.upper)));
  return <>
    <MetricValue metric={m} format={format} />
    {outside && <p className={styles.danger}><TriangleAlert size={18} />
      {lower ? tr("Thấp hơn ngưỡng dưới ", "Below lower limit by ") : tr("Vượt ngưỡng trên ", "Above upper limit by ")}{distance}</p>}
    {m.current == null && <p className={styles.meta}>
      {m.reasonCode !== m.status && <WaterStatus tr={tr} status={m.reasonCode} />}
      {m.points.length > 0 && tr("Chỉ có lịch sử", "History only")}</p>}
    <dl className={styles.rows}>
      {m.isFieldEstimate && <Row label={tr("Nguồn đo", "Sensor source")}>WaterBench · ESP32 Slave</Row>}
      {m.sensorCode && <Row label={tr("Mã cảm biến", "Sensor")}>{m.sensorCode}</Row>}
      <Row label={tr("Kết nối", "Connection")}><WaterStatus tr={tr} status={m.connectionStatus} /></Row>
      <Row label={m.current == null ? tr("Số đo hợp lệ gần nhất", "Last valid reading") :
        bench ? tr("Kiosk nhận số đo", "Kiosk received reading") : tr("Đo lúc", "Measured")}>
        {precise(m.measuredAt ?? m.lastValidMeasuredAt)}</Row>
      <Row label={bench ? tr("Máy chủ nhận trạng thái", "Server received status") : tr("Nhận lúc", "Received")}>{precise(m.lastReceivedAt)}</Row>
    </dl>
    <div className={styles.history}>
      <h3>{tr("Lịch sử", "History")} {m.kind === "temperature" ? tr("nhiệt độ", "· Temperature") : m.kind === "ph" ? "pH" : "TDS"}</h3>
      <select aria-label={tr("Khoảng thời gian", "Time range")} value={range} onChange={e => setRange(e.target.value)}>
        {Object.entries(periods).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
      </select>
    </div>
    <Chart metric={m} data={data} format={format} />
    <dl className={styles.extremes}>
      <Row label={tr("Thấp nhất", "Minimum")}>{amount(m.minimum)}</Row>
      <Row label={tr("Cao nhất", "Maximum")}>{amount(m.maximum)}</Row>
    </dl>
    {m.change != null && <p className={styles.meta}>{tr("So với số đo đầu kỳ", "Since first reading")} {m.change > 0 ? "+" : ""}{amount(m.change)}</p>}
    {!m.isFieldEstimate && <><h3 className={styles.sectionTitle}>{tr("Ngưỡng cấu hình", "Configured limits")}</h3>
    {m.lower != null || m.upper != null ? <dl className={styles.rows}>
      <Row label={tr("Ngưỡng dưới", "Lower limit")}>{amount(m.lower)}</Row>
      <Row label={tr("Ngưỡng trên", "Upper limit")}>{amount(m.upper)}</Row>
      <Row label={tr("Nguồn ngưỡng", "Limit source")}>{m.thresholdSource === "sensor" ? tr("Cảm biến", "Sensor") : tr("Khu nuôi", "Area")}</Row>
    </dl> : <p className={styles.meta}>{thresholdText(m, format)}</p>}</>}
    {m.relatedAlertIds?.map((id, i) => {
      const label = m.source === "waterbench" ? tr("Cảnh báo trạm", "Station alert") : tr("Cảnh báo cảm biến", "Sensor alert");
      const content = <><TriangleAlert size={17} /> {label} · {i+1}/{m.relatedAlertIds.length}<ChevronRight size={17} /></>;
      return readOnly ? <p key={id} className={styles.alert}>{content}</p>
        : <Link key={id} className={styles.alert} to={"/alerts?" + new URLSearchParams({
          farmingAreaId: data.farmingAreaId, alertId: id, from: "dashboard",
        })}>{content}</Link>;
    })}
  </>;
}

function SampleDetail({ sample: s, format }) {
  const { tr, value, precise } = format;
  const previous = s.previousPublication;
  const source = {
    RAS_RETURN: tr("Nước hồi RAS", "RAS return"), RETURN_TANK: tr("Bể hồi", "Return tank"),
    BIO_TANK: tr("Bể sinh học", "Bio tank"), SETTLING_TANK: tr("Bể lắng", "Settling tank"), INLET: tr("Nước đầu vào", "Inlet"),
  };
  return <>
    <div className={styles.value}><b>{s.status === "published" ? value(s.value) + " " + sampleUnit(s.unit) : "—"}</b>
      <WaterStatus tr={tr} sample status={s.status} /></div>
    <dl className={styles.rows}>
      <Row label={tr("Phiên xét nghiệm", "Test session")}>{s.sessionId}</Row>
      <Row label={tr("Nguồn mẫu", "Sample source")}>{Object.hasOwn(source, s.sampleSource) ? source[s.sampleSource] : null}</Row>
      <Row label={tr("Thời điểm lấy mẫu", "Collected")}>{s.sampleAt ? precise(s.sampleAt) : tr("Chưa xác minh", "Unverified")}</Row>
      <Row label={tr("Kiosk nhận", "Kiosk receipt")}>{precise(s.receivedAt)}</Row>
      <Row label={tr("Công bố", "Published")}>{precise(s.publishedAt)}</Row>
      {s.reason && <Row label={tr("Lý do", "Reason")}>{s.reason}</Row>}
    </dl>
    {previous && <section className={styles.previous}>
      <h3>{tr("Kết quả công bố trước đó", "Previous published result")}</h3>
      <b>{value(previous.value)} {sampleUnit(previous.unit)}</b>
      <p className={styles.meta}>{precise(previous.publishedAt)}</p>
    </section>}
    <p className={styles.meta}>{tr("Kết quả theo phiên xét nghiệm, độc lập với khoảng thời gian của biểu đồ.",
      "Sample results are independent of the chart interval.")}</p>
  </>;
}

export default function WaterDrawer({ selection, close, format, query, areaCode, range, setRange, periods }) {
  const { data, readOnly } = query;
  const { key, trigger } = selection;
  const { tr } = format;
  const metric = data?.metrics.find(m => m.kind === key);
  const sample = data?.samples.find(s => s.analyte === key);
  const bench = !!sample || metric?.source === "waterbench";
  const path = page => waterPath(page, data.farmingAreaId, range, metric || sample);
  return <Dialog.Root open onOpenChange={open => { if (!open) close(); }}>
    <Dialog.Portal>
      <Dialog.Overlay className={styles.overlay} />
      <Dialog.Content className={styles.drawer} data-kind={key} onCloseAutoFocus={event => {
        event.preventDefault();
        const target = trigger.isConnected ? trigger : document.getElementById("water-" + key);
        target?.focus({ preventScroll: true });
      }}>
        <header>
          <div><Dialog.Title><Indicator kind={key} tr={tr} detail unit={sample?.unit} /></Dialog.Title>
            <Dialog.Description>{areaCode} {data && (bench ? " · WaterBench" : " · RAS")}</Dialog.Description></div>
          <Dialog.Close aria-label={tr("Đóng", "Close")}><X size={23} /></Dialog.Close>
        </header>
        <div className={styles.body}>
          <SectionState query={query} />
          {metric && <MetricDetail {...{ metric, data, format, range, setRange, periods, readOnly }} />}
          {sample && <SampleDetail sample={sample} format={format} />}
        </div>
        {data && !readOnly && <footer>
          {bench && <Link to={path("water-bench")}>{sample?.batchKey ? tr("Xem phiên phân tích", "Open batch") : tr("Mở WaterBench", "Open WaterBench")}</Link>}
          {metric && <Link to={path("monitoring")}>{tr("Xem giám sát", "View monitoring")}<ArrowUpRight size={17} /></Link>}
        </footer>}
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}

const obj = PropTypes.object.isRequired;
const filters = { format: obj, range: PropTypes.string.isRequired, setRange: PropTypes.func.isRequired, periods: obj };
Row.propTypes = { label: PropTypes.string.isRequired, children: PropTypes.node };
MetricDetail.propTypes = { ...filters, data: obj, metric: obj, readOnly: PropTypes.bool };
SampleDetail.propTypes = { sample: obj, format: obj };
WaterDrawer.propTypes = { ...filters, selection: obj, close: PropTypes.func.isRequired, query: obj, areaCode: PropTypes.string };
