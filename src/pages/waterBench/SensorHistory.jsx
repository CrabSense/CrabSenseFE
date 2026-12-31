import { useState } from "react";
import PropTypes from "prop-types";
import { Chart, MetricValue } from "../../components/dashboard/water/WaterChart";
import { Indicator } from "../../components/dashboard/water/WaterStatus";
import useWaterQuality from "../../components/dashboard/water/useWaterQuality";
import { waterFormat } from "../../components/dashboard/water/waterQuality";
import styles from "../../components/dashboard/water/WaterOverview.module.css";
import SectionState from "../../components/dashboard/states/SectionState";

export default function SensorHistory({ areaId, kind, language }) {
  const [range, setRange] = useState("24h");
  const query = useWaterQuality(areaId, range);
  const format = waterFormat(language);
  const { tr } = format;
  const metric = query.data?.metrics.find(m => m.kind === kind);
  const periods = { "1h": tr("1 giờ","1 hour"), "6h": tr("6 giờ","6 hours"),
    "24h": tr("24 giờ","24 hours"), "7d": tr("7 ngày","7 days") };
  return <section className={styles.panel} aria-label={tr("Lịch sử cảm biến","Sensor history")}>
    <div className={styles.heading}>
      <h2><Indicator kind={kind} tr={tr}/></h2>
      <div className={styles.ranges}>
        {Object.entries(periods).map(([id,label]) =>
          <button type="button" key={id} aria-pressed={range === id} onClick={() => setRange(id)}>{label}</button>)}
      </div>
    </div>
    <SectionState query={query}/>
    {metric && <div className={styles.card} data-kind={kind}>
      <MetricValue metric={metric} format={format}/>
      <Chart metric={metric} data={query.data} format={format}/>
    </div>}
  </section>;
}

SensorHistory.propTypes = {
  areaId: PropTypes.string.isRequired, kind: PropTypes.string.isRequired, language: PropTypes.string,
};
