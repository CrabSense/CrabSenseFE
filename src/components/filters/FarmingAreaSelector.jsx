import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { Box, Check, ChevronDown, LayoutGrid, MapPin, RefreshCw, Search, X } from "lucide-react";
import { useDashboardRefresh } from "../../hooks/useDashboardRefresh";
import useSelectedArea from "../../hooks/useSelectedArea";
import { areaGroups, matchesArea } from "../../hooks/areaScope";
import useTranslation from "../../hooks/useTranslation";
import styles from "./FarmingAreaSelector.module.css";

export default function FarmingAreaSelector() {
  const { areas, selectedArea, selectedAreaId, setSelectedAreaId, areaState,
    areasError, areasDenied, areasRefreshing, reloadAreas, reporting } = useSelectedArea();
  const { t, language } = useTranslation();
  const { online } = useDashboardRefresh();
  const text = key => t("areaSelector." + key);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const root = useRef(null);
  const trigger = useRef(null);
  const search = useRef(null);
  const panel = useRef(null);
  const menuId = useId();
  const ready = areaState === "ready";
  const showList = ready || areaState === "choose";
  const count = areas.length + " " + (language === "en" && areas.length === 1 ? "area" : text("count"));
  const boxes = value => (Number.isInteger(value) ? value.toLocaleString(language) : "—") +
    " " + (language === "en" && value === 1 ? "box" : text("boxes"));
  const total = areas.every(a => Number.isInteger(a.boxCount))
    ? areas.reduce((n, a) => n + a.boxCount, 0) : null;
  const label = selectedArea ? [selectedArea.code, selectedArea.name].filter(Boolean).join(" — ")
    : text(ready ? "allAreas" : areaState === "loading" ? "loading" : "title");
  const found = areas.filter(area => matchesArea(area, query));
  const groups = reporting ? areaGroups : ["Active"];

  useLayoutEffect(() => {
    if (!open) return;
    const measure = () => {
      const bottom = trigger.current.getBoundingClientRect().bottom;
      const height = (window.visualViewport?.height ?? window.innerHeight) - bottom - 20;
      panel.current.style.maxHeight = Math.max(120, height) + "px";
      panel.current.dataset.compact = String(height < 300);
    };
    measure();
    search.current?.focus({ preventScroll: true });
    window.addEventListener("resize", measure);
    window.visualViewport?.addEventListener("resize", measure);
    return () => {
      window.removeEventListener("resize", measure);
      window.visualViewport?.removeEventListener("resize", measure);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function outside(event) {
      if (!root.current?.contains(event.target)) setOpen(false);
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
    };
  }, [open]);

  function close() {
    setOpen(false);
    trigger.current.focus({ preventScroll: true });
  }
  function choose(id) {
    setSelectedAreaId(id);
    close();
  }
  function onKeyDown(event) {
    if (event.key === "Escape" && open) {
      event.preventDefault();
      close();
    }
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    if (!open) { setQuery(""); setOpen(true); return; }
    const options = [...panel.current.querySelectorAll("[data-option]")];
    const index = options.indexOf(document.activeElement);
    const next = event.key === "ArrowDown" ? index + 1 : index < 0 ? options.length - 1 : index - 1;
    (options[next] ?? search.current)?.focus();
  }

  return <div ref={root} className={styles.root} onKeyDown={onKeyDown}>
    <button type="button" ref={trigger} id="farm-area-selector" className={styles.trigger} aria-haspopup="dialog"
      aria-expanded={open} aria-controls={open ? menuId : undefined}
      onClick={() => { setQuery(""); setOpen(!open); }}>
      <span className={styles.pin}><MapPin size={18} /></span>
      <span className={styles.identity}>
        <small>{text("label")}</small>
        <strong title={label}>{label}</strong>
      </span>
      {ready && <span className={styles.total}>{selectedArea
        ? boxes(selectedArea.boxCount) : count + " · " + boxes(total)}</span>}
      <ChevronDown size={18} className={styles.caret} />
    </button>

    {open && <section id={menuId} ref={panel} role="dialog" aria-label={text("title")} className={styles.menu}>
      <div className={styles.top}>
        <div className={styles.heading}><h2>{text("title")}</h2>
          {showList && <span>{count}</span>}
        </div>
        {showList && <div className={styles.search}>
          <Search size={19} />
          <input ref={search} value={query} autoComplete="off" placeholder={text("search")}
            aria-label={text("search")} onChange={event => setQuery(event.target.value)}
            onKeyDown={event => {
              if (event.key === "Enter" && !event.nativeEvent.isComposing && found.length === 1) choose(found[0].id);
            }} />
          {query && <button type="button" aria-label={language === "en" ? "Clear search" : "Xóa tìm kiếm"}
            onClick={() => { setQuery(""); search.current.focus(); }}><X size={17} /></button>}
        </div>}
      </div>
      <div className={styles.options} aria-busy={areasRefreshing}>
        {!online && reporting && <p role="status" className={styles.warning}>
          {language === "en" ? "Offline. The area list may be outdated." : "Mất kết nối mạng. Danh sách khu nuôi có thể đã cũ."}
        </p>}
        {online && areasError && <p role="alert" className={styles.warning}>
          {text(areasDenied ? "denied" : showList ? "stale" : "loadError")}
        </p>}
        {online && areaState === "loading" && <p role="status">{text("loading")}</p>}
        {areaState === "empty" && <p role="status">{text(reporting ? "empty" : "noActiveAreas")}</p>}
        {showList && <>
          {!query.trim() && <button type="button" data-option="" className={styles.all}
            aria-pressed={ready && !selectedAreaId} onClick={() => choose(null)}>
            <LayoutGrid size={24} />
            <span><strong>{text("allAreas")}</strong>
              <small>{areas.length} {language === "en" && areas.length === 1 ? "assigned area" : text("assigned")} · {boxes(total)}</small>
            </span>
            {ready && !selectedAreaId && <Check size={21} strokeWidth={2.4} />}
          </button>}
          {groups.map(status => {
            const list = found.filter(a => !reporting || a.status === status);
            if (!list.length) return null;
            return <div key={status} data-status={status}>
              <h3>{text(status)}</h3>
              {list.map(area => <button key={area.id} type="button" data-option=""
                className={styles.option} aria-pressed={area.id === selectedAreaId}
                title={area.code + " — " + area.name} onClick={() => choose(area.id)}>
                <span className={styles.dot} />
                <span className={styles.code}><strong>{area.code}</strong>
                  {query.trim() && <small>{area.name}</small>}</span>
                {area.id === selectedAreaId && <Check size={17} />}
                <span className={styles.boxes}><Box size={16} />{boxes(area.boxCount)}</span>
              </button>)}
            </div>;
          })}
          {!found.length && <p role="status">{text("noMatches")}</p>}
        </>}
      </div>
      <button className={styles.refresh} type="button" disabled={areasRefreshing || !online} onClick={reloadAreas}>
        <RefreshCw size={17} />{text("refresh")}
      </button>
    </section>}
  </div>;
}
