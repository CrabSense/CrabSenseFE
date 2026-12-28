import { useEffect, useState } from "react";
import PropTypes from "prop-types";
import { ArrowLeft } from "lucide-react";
import { Link, Navigate, useParams } from "react-router-dom";
import useSelectedArea from "../hooks/useSelectedArea";
import useTranslation from "../hooks/useTranslation";
import dashboardService from "../services/dashboardService";
import { cardFormat, cardIcons } from "../components/dashboard/stats/dashboardCards";

const columns = {
  crabs: ["code", "area", "box", "status"],
  boxes: ["code", "area", "status"],
  devices: ["code", "area", "status", "lastSignal"],
  stocking: ["code", "area", "box", "lotCode", "time"],
  molting: ["code", "area", "box", "lotCode", "time"],
  harvest: ["code", "area", "box", "lotCode", "time", "mass"],
  mortality: ["code", "area", "box", "lotCode", "time"],
};

export default function DashboardCardDetails() {
  const { card } = useParams();
  const { selectedAreaId, areas, areasLoading } = useSelectedArea();
  if (!Object.hasOwn(columns, card)) return <Navigate to="/dashboard" replace />;
  if (areasLoading) return null;
  return <CardList key={card + (selectedAreaId || "all")} card={card} areaId={selectedAreaId} areas={areas} />;
}

function CardList({ card, areaId, areas }) {
  const { t, language } = useTranslation();
  const text = (key) => t("dashboard.cards." + key);
  const { date, number } = cardFormat(language);
  const [page, setPage] = useState(1);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);
  const [failed, setFailed] = useState(false);
  const daily = columns[card].includes("time");

  useEffect(() => {
    let active = true;
    setFailed(false);
    setResult(null);
    dashboardService.getCard(card, areaId, page)
      .then((data) => { if (active) setResult(data); })
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [areaId, card, page, attempt]);

  const button = "rounded-lg border border-[#c9dfd9] px-4 py-2 text-sm font-semibold hover:bg-[#e8f7f5] disabled:opacity-50";
  function cell(row, key) {
    switch (key) {
      case "area": return areas.find((a) => a.id === row.areaId)?.name;
      case "box": return row.boxCode;
      case "status": return row.state ? text(row.state) : "—";
      case "mass": return row.weightGram == null ? "—" : number(row.weightGram) + " g";
      case "time":
      case "lastSignal": return date(row.occurredAt, { dateStyle: "short", timeStyle: "medium" });
      default: return row[key];
    }
  }

  return (
    <main className="min-w-0 text-[#153b56]">
      <Link to="/dashboard" className="mb-5 inline-flex items-center gap-2 font-semibold text-[#087b72]">
        <ArrowLeft size={18} />{text("back")}
      </Link>
      <section className="rounded-2xl border border-[#dcebe8] bg-white p-5">
        <div className="mb-5 flex items-center gap-4">
          <img src={import.meta.env.BASE_URL + "icons/" + cardIcons[card] + ".svg"} alt="" width="55" />
          <div>
            <h1 className="text-2xl font-bold">{text(card)}</h1>
            {daily && <p className="text-sm text-[#526f79]">{text("today")} · {date(result?.asOfUtc)}</p>}
          </div>
        </div>
        {failed && <div role="alert">{text("failed")} <button className={button}
          onClick={() => setAttempt((a) => a + 1)}>{t("dashboard.refresh")}</button></div>}
        {!failed && !result && <p role="status">{t("dashboard.loading")}</p>}
        {result && <>
          {result.items.length === 0 ? <p>{text("empty")}</p> :
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-[#edf6f5]"><tr>
                  {columns[card].map((key) => <th scope="col" key={key} className="whitespace-nowrap p-3">{text(key)}</th>)}
                </tr></thead>
                <tbody>
                  {result.items.map((row) => <tr key={row.id} className="border-b border-[#dcebe8]">
                    {columns[card].map((key) => <td key={key} className="whitespace-nowrap p-3">{cell(row, key) ?? "—"}</td>)}
                  </tr>)}
                </tbody>
              </table>
            </div>}
          {(page > 1 || result.hasMore) && <div className="mt-4 flex items-center justify-end gap-4">
            <button className={button} disabled={page === 1} onClick={() => setPage(page - 1)}>{text("previous")}</button>
            <span>{text("page")} {page}</span>
            <button className={button} disabled={!result.hasMore} onClick={() => setPage(page + 1)}>{text("next")}</button>
          </div>}
        </>}
      </section>
    </main>
  );
}

CardList.propTypes = {
  card: PropTypes.oneOf(Object.keys(columns)).isRequired,
  areaId: PropTypes.string,
  areas: PropTypes.arrayOf(PropTypes.shape({
    id: PropTypes.string.isRequired,
    name: PropTypes.string.isRequired,
  })).isRequired,
};
