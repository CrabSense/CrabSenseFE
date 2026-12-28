import { Activity, CalendarDays, CircleCheck, Layers } from "lucide-react";
import PropTypes from "prop-types";
import useTranslation from "@/hooks/useTranslation";
import StatCard from "./StatCard";
import { cardFormat, known } from "./dashboardCards";
import styles from "./StatsGrid.module.css";

function Line({ label, value, dot, icon: Icon }) {
  return (
    <div className={styles.line} data-dot={dot}>
      {Icon && <Icon aria-hidden="true" />}
      <span>{label}</span>
      {value != null && <strong>{value}</strong>}
    </div>
  );
}

Line.propTypes = {
  label: PropTypes.string.isRequired,
  value: PropTypes.string,
  dot: PropTypes.string,
  icon: PropTypes.elementType,
};

function Occupancy({ rate }) {
  if (!known(rate)) return null;
  return (
    <svg className={styles.ring} viewBox="0 0 72 72" aria-hidden="true">
      <circle cx="36" cy="36" r="32" fill="none" stroke="#e4f0fa" strokeWidth="6" />
      <circle cx="36" cy="36" r="32" fill="none" stroke="#0b86ea" strokeWidth="6"
        pathLength="100" strokeDasharray={Math.min(rate, 100) + " 100"}
        strokeLinecap={rate ? "round" : "butt"} transform="rotate(-90 36 36)" />
      <text x="36" y="42" textAnchor="middle" fontSize="17" fill="currentColor" fontWeight="500">
        {Math.round(rate)}%
      </text>
    </svg>
  );
}

function Signal({ rate }) {
  if (!known(rate)) return null;
  return (
    <div className={styles.signal} aria-hidden="true">
      {Array.from({ length: 6 }, (_, i) => (
        <i key={i} style={{ height: (30 + i * 14) + "%",
          background: i < Math.round(rate * 6 / 100) ? "#0aab5c" : "#cfe6dc" }} />
      ))}
    </div>
  );
}

Occupancy.propTypes = { rate: PropTypes.number };
Signal.propTypes = { rate: PropTypes.number };

export default function StatsGrid({ overview }) {
  const { t, language } = useTranslation();
  if (!overview) return null;
  const d = overview;
  const { number, percent, date, kg } = cardFormat(language);
  const text = (key) => t("dashboard.cards." + key);
  const crabs = (count) => text(count === 1 ? "oneCrab" : "crabUnit");
  const deviceRate = d.totalDevices > 0 ? d.iotOnlinePercentage : null;
  const alertTone = d.criticalAlerts > 0 ? "critical" : d.openAlerts > 0 ? "warning" : undefined;

  return (
    <section className={styles.overview} aria-label={t("dashboard.kpiAria")}>
      <h2 className={styles.title}><Activity aria-hidden="true" />{text("current")}</h2>
      <div className={styles.grid}>
        <StatCard card="crabs" value={number(d.livingCrabs)} unit={crabs(d.livingCrabs)}>
          <Line dot="green" label={text("molted")} value={number(d.moltedCrabs)} />
          <Line dot="blue" label={text("unmolted")} value={number(d.unmoltedCrabs)} />
        </StatCard>
        <StatCard card="boxes" value={number(d.occupiedBoxes)} unit={"/ " + number(d.totalBoxes)}
          visual={<Occupancy rate={d.occupancyRate} />}>
          <Line label={text("occupancy")} value={percent(d.occupancyRate)} />
          <Line label={text("available")} value={number(d.availableBoxes)} />
        </StatCard>
        <StatCard card="alerts" value={number(d.openAlerts)} unit={text("open")} tone={alertTone}>
          <Line dot="red" label={text("critical")} value={number(d.criticalAlerts)} />
          <Line dot="amber" label={text("toReceive")} value={number(d.acknowledgeableAlerts)} />
        </StatCard>
        <StatCard card="devices" value={number(d.onlineDevices)} unit={"/ " + number(d.totalDevices)}
          visual={<Signal rate={deviceRate} />}>
          <Line dot="green" label={text("online")} value={percent(deviceRate)} />
          <Line dot="red" label={text("offline")} value={number(d.offlineDevices)} />
        </StatCard>
      </div>

      <h2 className={styles.title}>
        <CalendarDays aria-hidden="true" />{text("today")}
        <span>{date(d.lastUpdated)}</span>
      </h2>
      <div className={styles.grid}>
        <StatCard card="stocking" value={number(d.stockedToday)} unit={crabs(d.stockedToday)}>
          <Line icon={Layers} label={number(d.stockedLotsToday) + " " + text(d.stockedLotsToday === 1 ? "lot" : "lots")} />
        </StatCard>
        <StatCard card="molting" value={number(d.moltedToday)} unit={crabs(d.moltedToday)}>
          <Line icon={CircleCheck} label={known(d.moltedToday) ? text("recorded") : "—"} />
        </StatCard>
        <StatCard card="harvest" value={number(d.harvestedToday)} unit={crabs(d.harvestedToday)}>
          <Line label={text("weight")} value={kg(d.harvestWeightTodayKg)} />
        </StatCard>
        <StatCard card="mortality" value={number(d.deathsToday)} unit={crabs(d.deathsToday)}
          tone={d.deathsToday > 0 ? "critical" : undefined}>
          <Line icon={CircleCheck} label={known(d.deathsToday) ? text("confirmed") : "—"} />
        </StatCard>
      </div>
    </section>
  );
}

StatsGrid.propTypes = { overview: PropTypes.object };
