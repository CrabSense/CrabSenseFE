import { useState } from "react";
import PropTypes from "prop-types";
import { Link } from "react-router-dom";
import { ArrowUpRight, Clock3, Droplets, FlaskConical, Info, TriangleAlert, Wifi, WifiOff } from "lucide-react";
import useTranslation from "../../../hooks/useTranslation";
import { explicitArea } from "../../../services/rasWaterModel";
import SectionState from "../states/SectionState";
import ChooseArea from "../states/ChooseArea";
import WaterChart from "./WaterChart";
import WaterDrawer from "./WaterDrawer";
import { Indicator, WaterStatus } from "./WaterStatus";
import useWaterQuality from "./useWaterQuality";
import { sampleUnit, waterFormat, waterPath } from "./waterQuality";
import styles from "./WaterOverview.module.css";

function Summary({ data, format }) {
  const { tr, precise } = format;
  const { stationStatus, validMetricCount, outOfRangeCount, evaluatedMetricCount } = data;
  const Signal = stationStatus === "connected" ? Wifi : stationStatus === "stale" ? Clock3 : WifiOff;
  const hasBench = stationStatus !== "not_configured";
  const field = data.metrics[0]?.isFieldEstimate;
  return <div className={styles.station} data-status={stationStatus}>
    <span><Signal size={19} /><strong>{field ? "WaterBench · Slave" : "WaterBench"}</strong><WaterStatus tr={tr} status={stationStatus} /></span>
    {!field && <span>{!hasBench && "RAS · "}{validMetricCount}/3 {tr("chỉ số hợp lệ", "valid readings")}</span>}
    {!field && <span className={outOfRangeCount > 0 ? styles.danger : ""}>
      {outOfRangeCount > 0 && <TriangleAlert size={17} />}
      {outOfRangeCount == null ? tr("Chưa thể đánh giá", "Cannot assess yet")
        : outOfRangeCount + tr(" vượt ngưỡng", " outside limits") +
          (evaluatedMetricCount < 3 ? tr(" · Đã xét ", " · Checked ") + evaluatedMetricCount + "/3" : "")}
    </span>}
    {data.lastContactUtc && <time dateTime={data.lastContactUtc}><Clock3 size={15} />
      {tr("Nhận ", "Received ")}{precise(data.lastContactUtc)}</time>}
  </div>;
}

function Sample({ sample, format, selected, onOpen }) {
  const { tr, value, stamp } = format;
  const published = sample.status === "published";
  return <button id={"water-" + sample.analyte} type="button" className={styles.card} data-kind={sample.analyte} data-selected={selected}
    aria-haspopup="dialog" aria-expanded={selected} onClick={event => onOpen(event.currentTarget)}>
    <span className={styles.sampleTitle}><Indicator kind={sample.analyte} tr={tr} unit={sample.unit} /><ArrowUpRight size={16} /></span>
    <span className={styles.value}>
      <b>{published ? value(sample.value) : "—"} {published && <small>{sampleUnit(sample.unit)}</small>}</b>
      <WaterStatus tr={tr} sample status={sample.status} />
    </span>
    {sample.receivedAt && <span className={styles.meta}>{tr("Nhận ", "Received ")}{stamp(sample.receivedAt)}</span>}
  </button>;
}

function AreaWater({ areaId, areaCode, refreshKey, format }) {
  const [range, setRange] = useState("24h");
  const [selection, setSelection] = useState(null);
  const query = useWaterQuality(areaId, range, refreshKey);
  const { data } = query;
  const { tr } = format;
  const periods = { "1h": tr("1 giờ", "1 hour"), "6h": tr("6 giờ", "6 hours"),
    "24h": tr("24 giờ", "24 hours"), "7d": tr("7 ngày", "7 days") };
  const action = key => ({
    selected: selection?.key === key,
    onOpen: trigger => setSelection({ key, trigger }),
  });
  return <div className={styles.layout} data-open={!!selection && !query.denied}>
    <section className={styles.panel} aria-labelledby="water-title" aria-busy={query.loading}>
      <header className={styles.heading}>
        <h2 id="water-title"><Droplets />{tr("Tổng quan chất lượng nước", "Water quality overview")}</h2>
        {areaCode && <span className={styles.code}>{areaCode}</span>}
        {!query.denied && <Link to={waterPath("monitoring", areaId, range)}>
          {tr("Xem giám sát", "View monitoring")}<ArrowUpRight size={17} /></Link>}
      </header>
      {data && <Summary data={data} format={format} />}
      <div className={styles.subhead}>
        <h3>{tr("Cảm biến RAS", "RAS sensors")}</h3>
        <div className={styles.ranges} role="group" aria-label={tr("Khoảng đo cảm biến", "Sensor time range")}>
          {Object.entries(periods).map(([id, text]) =>
            <button key={id} type="button" aria-pressed={range === id} onClick={() => setRange(id)}>{text}</button>)}
        </div>
      </div>
      <SectionState query={query} />
      {data && <>
        <div className={styles.grid}>
          {data.metrics.map(m => <WaterChart key={m.kind} metric={m} data={data} format={format} {...action(m.kind)} />)}
        </div>
        <section className={styles.samples}>
          <header className={styles.heading}>
            <h3><FlaskConical />{tr("Phân tích mẫu WaterBench", "WaterBench sample analysis")}</h3>
            <Link to={waterPath("water-bench", areaId, range)}>{tr("Xem phân tích nước", "View water analysis")}<ArrowUpRight size={17} /></Link>
          </header>
          <div className={styles.grid}>
            {data.samples.map(s => <Sample key={s.analyte} sample={s} format={format} {...action(s.analyte)} />)}
          </div>
        </section>
        <footer className={styles.footer}><Info size={16} />{tr("Số đo dùng chung cho khu nuôi · Giờ Việt Nam",
          "Area-wide sensor readings · Vietnam time")}</footer>
      </>}
    </section>
    {selection && !query.denied && <WaterDrawer selection={selection} close={() => setSelection(null)}
      format={format} query={query} areaCode={areaCode} range={range} setRange={setRange} periods={periods} />}
  </div>;
}

export default function WaterOverview({ areaId, areaCode, areasLoading, refreshKey }) {
  const { language } = useTranslation();
  const format = waterFormat(language);
  if (explicitArea(areaId) && !areasLoading) return <AreaWater key={areaId} areaId={areaId}
    areaCode={areaCode} refreshKey={refreshKey} format={format} />;
  return <section className={styles.panel} aria-busy={areasLoading}>
    <header className={styles.heading}><h2><Droplets />{format.tr("Tổng quan chất lượng nước", "Water quality overview")}</h2></header>
    {!areasLoading && <p role="status" className={styles.message}>{format.tr(
      "Chọn một khu nuôi để xem số đo cảm biến và kết quả phân tích nước.",
      "Select a farming area to view RAS readings and WaterBench results.")}<ChooseArea /></p>}
  </section>;
}

const shared = { areaId: PropTypes.string, areaCode: PropTypes.string, refreshKey: PropTypes.oneOfType([PropTypes.number, PropTypes.string]) };
const formatType = PropTypes.object.isRequired;
WaterOverview.propTypes = { ...shared, areasLoading: PropTypes.bool };
AreaWater.propTypes = { ...shared, format: formatType };
Summary.propTypes = { data: PropTypes.object.isRequired, format: formatType };
Sample.propTypes = { sample: PropTypes.object.isRequired, format: formatType, selected: PropTypes.bool, onOpen: PropTypes.func.isRequired };
