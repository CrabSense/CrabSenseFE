import { useEffect, useMemo, useRef, useState } from "react";
import PropTypes from "prop-types";
import { Link, useSearchParams } from "react-router-dom";
import { Camera, CameraOff, Waves } from "lucide-react";
import RasPanel from "./ras/RasPanel";
import { useRasDiagrams } from "./ras/useRasDiagrams";
import { useEquipmentStatus } from "./ras/useEquipmentStatus";
import railService from "../../services/railService";
import { loadRailModel } from "./cameraRail.js";
import { createRailScan } from "./railScan.js";
import { mergeRailStatus } from "./liveRailPosition.js";
import RailScanner from "./RailScanner.jsx";
import { ArrowLeft, ChevronDown, ChevronLeft, ChevronRight, Layers, House, Maximize, Minimize, Minus, PanelTopClose, PanelTopOpen, Plus, Scan, ScanEye } from "lucide-react";
import useSelectedArea from "../../hooks/useSelectedArea";
import useTranslation from "../../hooks/useTranslation";
import { hasDimensions, dimensionKeys, floorArea } from "../../lib/areaDimensions";
import { createRoomPreviews, createRoomView, roomLayout } from "./room";
import { clearance } from "./rackPlan";
import farmManagementService from "../../services/farmManagementService";
import { readLayouts } from "../../services/rasLayoutService";
import { onRackChange, onStockChange } from "../../lib/rackEvents";
import { frameSize } from "../../lib/rowFrame";
import { loadBoxModel } from "./crabBoxes";
import { translateFarmStatus } from "../../utils/farmTranslations";
import { hasLiveCrab, hasShell, isMoltBox, rehearseHarvest } from "./crab/stock.js";

const inventoryPageSize = 100;
const areasPerPage = 6;

async function readInventory(farmingAreaId, signal) {
  // A failed rail request should not hide the farm inventory.
  const [boxes, railData] = await Promise.all([
    farmManagementService.getBoxes({ farmingAreaId, signal, pageSize: inventoryPageSize }),
    railService.layouts(signal, farmingAreaId, inventoryPageSize).then(async rails => ({
      rails, railModel: rails.some(r => r.farmingRowId) ? await loadRailModel(signal) : null,
    })).catch(() => ({ rails: [], railError: true })),
  ]);
  const vertices = boxes.some(b => b.tierNumber && b.columnNumber) ? await loadBoxModel(signal) : null;
  const signature = JSON.stringify([railData.rails, railData.railError, boxes.map(b => [b.id, b.farmingAreaId, b.farmingRowId, b.code, b.tierNumber,
    b.columnNumber, b.status, b.crabCount, b.isOccupied, b.crabId, b.crabTag, b.crabStatus,
    b.crabInBoxSince, b.hasMoltAlert, b.crabCondition, b.crabMoltingStage])]);
  return { boxes, vertices, signature, ...railData };
}

const surface = "overflow-hidden rounded-2xl border border-[#dce6ea] bg-[radial-gradient(ellipse_at_47%_34%,#fff_0%,#f2f7fa_60%,#e6f0f5_100%)]";

function ViewButton({ label, children, onClick }) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick}
      className="flex h-[34px] w-8 items-center justify-center rounded-[9px] hover:bg-[#e5f7f3] hover:text-[#008578] focus-visible:outline-teal-600">
      {children}
    </button>
  );
}

ViewButton.propTypes = {
  label: PropTypes.string.isRequired,
  children: PropTypes.node.isRequired,
  onClick: PropTypes.func.isRequired,
};

function ViewTools({ stage, view, showCovers, toggleCovers, showRails, toggleRails }) {
  const { t, language } = useTranslation();
  const [expanded, setExpanded] = useState(false);
  const [canExpand, setCanExpand] = useState(document.fullscreenEnabled);
  useEffect(() => {
    const sync = () => setExpanded(document.fullscreenElement === stage.current);
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, [stage]);

  async function toggleFullscreen() {
    try {
      if (expanded) await document.exitFullscreen();
      else await stage.current.requestFullscreen();
    } catch {
      setCanExpand(false);
    }
  }

  const divider = <span className="m-[5px] h-px bg-[#dce6ea] @max-[600px]:h-[22px] @max-[600px]:w-px" />;
  return (
    <div className="absolute right-[var(--edge)] top-[48%] flex -translate-y-1/2 flex-col rounded-xl border border-[#dce6ea] bg-white p-[5px] text-[#11334b] shadow-[0_4px_14px_#123d5810,0_1px_2px_#123d5809] @max-[600px]:top-auto @max-[600px]:bottom-4 @max-[600px]:right-1/2 @max-[600px]:translate-x-1/2 @max-[600px]:translate-y-0 @max-[600px]:flex-row @max-[600px]:gap-1">
      <ViewButton label={t("simulation.reset")} onClick={() => view.current?.reset()}><House size={18} /></ViewButton>
      <ViewButton label={t("simulation.top")} onClick={() => view.current?.reset(true)}><Scan size={18} /></ViewButton>
      {toggleRails && <ViewButton label={showRails ? (language === "en" ? "Hide camera rails" : "Ẩn ray camera")
        : (language === "en" ? "Show camera rails" : "Hiện ray camera")} onClick={toggleRails}>
        {showRails ? <CameraOff size={18}/> : <Camera size={18}/>}
      </ViewButton>}
      {toggleCovers && <ViewButton
        label={showCovers ? (language === "en" ? "Hide box lids" : "Ẩn nắp hộp") : (language === "en" ? "Show box lids" : "Hiện nắp hộp")}
        onClick={toggleCovers}>
        {showCovers ? <PanelTopOpen size={18} /> : <PanelTopClose size={18} />}
      </ViewButton>}
      {divider}
      <ViewButton label={t("simulation.zoomIn")} onClick={() => view.current?.zoom(1.29)}><Plus size={18} /></ViewButton>
      <ViewButton label={t("simulation.zoomOut")} onClick={() => view.current?.zoom(1 / 1.29)}><Minus size={18} /></ViewButton>
      {canExpand && <>
        {divider}
        <ViewButton label={t(expanded ? "simulation.exitFullscreen" : "simulation.fullscreen")} onClick={toggleFullscreen}>
          {expanded ? <Minimize size={18} /> : <Maximize size={18} />}
        </ViewButton>
      </>}
    </div>
  );
}

ViewTools.propTypes = {
  showRails: PropTypes.bool.isRequired,
  toggleRails: PropTypes.func,
  showCovers: PropTypes.bool.isRequired,
  toggleCovers: PropTypes.func,
  stage: PropTypes.shape({ current: PropTypes.instanceOf(HTMLElement) }).isRequired,
  view: PropTypes.shape({
    current: PropTypes.shape({ reset: PropTypes.func, zoom: PropTypes.func }),
  }).isRequired,
};

function sizeLabel(area, t, language) {
  if (!hasDimensions(area)) return t("farmAreas.unmeasured");
  const format = n => Number(n).toLocaleString(language, { maximumFractionDigits: 3 });
  const size = area.areaSquareMeters ?? floorArea(area.lengthMeters, area.widthMeters);
  return dimensionKeys.map(key => format(area[key])).join(" × ") + " m · " + format(size) + " m²";
}

function RackSummary({ racks, focus }) {
  const { t, language } = useTranslation();
  const { places, missing, outside } = racks;
  const total = places.length + missing.length + outside.length;
  if (!total && !racks.ras && !racks.layoutWarning) return null;
  const size = frame => `${frame.tiers} × ${frame.columns} · ${frameSize(frame, language)}`;
  return (
    <details className="group absolute bottom-[var(--edge)] left-[var(--edge)] max-w-[calc(100%_-_2_*_var(--edge))] rounded-xl border border-[#dce6ea] bg-white/95 text-xs text-[#153b56] shadow-sm @max-[600px]:bottom-[76px]">
      <summary className="flex cursor-pointer items-center gap-2 rounded-xl px-3 py-2.5">
        <Layers size={16} className="shrink-0 text-[#107d77]"/>
        <span className="flex min-w-0 flex-wrap gap-x-2 gap-y-0.5">
          {total > 0 && <span className="whitespace-nowrap font-semibold">{t("farmRows.frames")} · {places.length}/{total}</span>}
          {places.length > 0 && <span className="whitespace-nowrap text-[#205e91]">{racks.boxes.length} {language === "en" ? "boxes" : "hộp"}</span>}
          {racks.railCount > 0 && <span className="text-teal-700">{racks.railCount} {language === "en" ? "rails" : "ray"}</span>}
          {racks.unplaced > 0 && <span className="text-amber-800">{racks.unplaced} {language === "en" ? "unplaced" : "hộp chưa xếp"}</span>}
          {racks.ras && <span className="rounded bg-amber-100 px-1 text-amber-900">{t("farmRows.rasZone")}</span>}
          {racks.layoutWarning && <span className="text-amber-800">{t("farmRows.layout." + racks.layoutWarning)}</span>}
          {total === 1 && places.length === 1 && <span className="text-[#526f79]">{size(places[0].frame)}</span>}
          {missing.length > 0 && <span className="text-amber-800">{t("farmRows.missingFrames")} ({missing.length})</span>}
          {outside.length > 0 && <span className="text-amber-800">{t("farmRows.outside")} ({outside.length})</span>}
        </span>
        <ChevronDown size={14} className="ml-auto shrink-0 group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="max-h-[35dvh] space-y-2 overflow-y-auto border-t border-[#dce6ea] p-3">
        {(places.length > 0 || outside.length > 0) && (
          <dl className="grid grid-cols-3 gap-2 rounded-lg bg-[#edf8f6] p-2 text-center text-[#125d58]">
            {Object.entries(clearance).map(([key, mm]) => (
              <div key={key}>
                <dt>{t(`farmRows.clearance.${key}`)}</dt>
                <dd className="mt-1 whitespace-nowrap font-semibold">{(racks.ras || key !== "rear") && "≥ "}{mm / 10} cm</dd>
              </div>
            ))}
          </dl>
        )}
        {places.map(place => <div key={place.row.id} className="flex items-center justify-between gap-3">
          <p className="min-w-0 break-words"><strong>{place.row.code} · {place.row.name}</strong><br/>{size(place.frame)} · {t("farm.capacity")} {place.frame.capacity}
            {place.rail && <Link to={"/rail-setup?rail=" + place.rail.id} className="block font-semibold text-teal-700 hover:underline">{place.rail.code}</Link>}</p>
          <button className="shrink-0 rounded-lg bg-teal-50 px-2 py-2 font-semibold text-teal-800 hover:bg-teal-100"
            data-rack={place.row.id} onClick={event => {
              event.currentTarget.closest("details").open = false;
              focus(place);
            }}>{language === "en" ? "View rack" : "Xem kệ"}</button>
        </div>)}
        {[...missing, ...outside].map(row => <p key={row.id} className="break-words">
          {row.code} · {row.name} · {t(row.tierCount == null ? "farmRows.missingFrames" : "farmRows.outside")}
        </p>)}
        {racks.ras && <p>{t("farmRows.rasZone")} · {racks.ras.width / 10} × {racks.ras.depth / 10} cm</p>}
        <div className="flex flex-wrap gap-3 font-semibold text-teal-700">
          <Link className="underline" to="/ras-management">{t("farmRows.editLayout")}</Link>
          <Link className="underline" to="/farm-management">{t("nav.farmManagement")}</Link>
        </div>
      </div>
    </details>
  );
}

RackSummary.propTypes = { racks: PropTypes.object.isRequired, focus: PropTypes.func.isRequired };

function MoltActions({ box, en, preview }) {
  const stage = box.harvestPreview;
  const shell = stage === "shell";
  const empty = stage === "empty";
  return (
    <div className="pointer-events-auto mt-2 border-t border-slate-200 pt-2 text-xs" data-molt-stage={stage ?? "pair"}>
      <p className="flex flex-wrap items-center gap-1.5 font-semibold">
        <span className="rounded-md bg-amber-100 px-1.5 py-1 text-amber-900">
          {stage ? (en ? "Simulation" : "Mô phỏng") : box.hasMoltAlert ? (en ? "AI alert" : "AI báo lột") : (en ? "Soft-shell" : "Cua mềm")}
        </span>
        {empty ? (en ? "Shell removed · Empty box" : "Đã dọn vỏ · Hộp trống") :
          shell ? (en ? "Crab harvested · 1 old shell" : "Đã lấy cua · Còn 1 vỏ cũ") :
          (en ? "1 freshly molted crab · 1 old shell" : "1 cua mới lột · 1 vỏ cũ")}
      </p>
      {box.crabId && <div className="mt-2 flex items-center gap-3 font-semibold">
        {!empty && <button type="button" data-harvest-step={shell ? "clean" : "harvest"}
          className="rounded-lg bg-teal-700 px-3 py-2 text-white hover:bg-teal-800"
          onClick={() => preview(shell ? "empty" : "shell")}>
          {shell ? (en ? "Remove shell" : "Dọn vỏ") : (en ? "Simulate harvest" : "Mô phỏng thu hoạch")}
        </button>}
        {stage && <button type="button" className="py-1 text-teal-800 underline" onClick={() => preview(null)}>
          {en ? "Restore actual stock" : "Về dữ liệu thực"}
        </button>}
      </div>}
    </div>
  );
}

MoltActions.propTypes = { box: PropTypes.object.isRequired, en: PropTypes.bool.isRequired, preview: PropTypes.func.isRequired };

function Rooms({ area, areas }) {
  const { setSelectedAreaId } = useSelectedArea();
  const { t, language } = useTranslation();
  const stage = useRef(null);
  const canvas = useRef(null);
  const view = useRef(null);
  const lastRack = useRef(null);
  const [previews, setPreviews] = useState(new Map());
  const [failed, setFailed] = useState(false);
  const areaId = area?.id ?? null;
  const scope = useMemo(() => areaId ?? areas.map(item => item.id), [areaId, areas]);
  const [rows, setRows] = useState(null);
  const [rowError, setRowError] = useState(false);
  const [layouts, setLayouts] = useState(() => new Map());
  const [layoutError, setLayoutError] = useState(false);
  const [stock, setStock] = useState({});
  const [trials, setTrials] = useState(() => new Map());
  const inventory = useMemo(() => !trials.size || !stock.boxes ? stock : {
    ...stock, boxes: stock.boxes.map(box => rehearseHarvest(box, trials.get(box.id))),
  }, [stock, trials]);
  const [inventoryError, setInventoryError] = useState(false);
  const [picked, setPicked] = useState(null);
  const [scanner, setScanner] = useState(null);
  const [inspectedId, setInspectedId] = useState(null);
  const [showCovers, setShowCovers] = useState(true);
  const [showRails, setShowRails] = useState(true);
  const livePositions = useRef(new Map());
  const [liveStatus, setLiveStatus] = useState(new Map());
  const [params] = useSearchParams();
  const targetRail = params.get("rail");
  const [attempt, setAttempt] = useState(0);
  const {byArea, failed: rasErrors} = useRasDiagrams(areas, areaId, attempt);
  const diagram = byArea.get(areaId);
  const { readings, refreshOutputs } = useEquipmentStatus(diagram);
  // A user-selected preview speed belongs to these pumps in this circuit.
  // It is never part of the commands sent to the controller.
  const [preview, setPreview] = useState(null);
  const speedKey = JSON.stringify([areaId, diagram?.waterSystemId, ...(
    diagram?.nodes.flatMap(n => n.equipment.filter(e => e.type === "PUMP").map(e => e.id)) ?? []
  )]);
  const pumpSteps = preview?.key === speedKey ? preview.steps : undefined;
  function chooseSpeed(group, value) {
    setPreview(current => ({ key: speedKey,
      steps: { ...(current?.key === speedKey ? current.steps : {}), [group]: value } }));
  }
  const previewDiagrams = area ? null : byArea;
  const [selection, setSelection] = useState(null);
  const [rasScaled, setRasScaled] = useState(false);
  const [flowSnapshot, setFlowSnapshot] = useState(null);
  const layout = useMemo(() => area && rows && roomLayout(area, rows, layouts.get(area.id), inventory), [area, rows, layouts, inventory]);
  const stocked = layout?.racks.stocked ?? [];
  const contents = layout?.racks.boxes.filter(p => hasLiveCrab(p.box) || p.box.harvestPreview) ?? [];
  const molted = contents.filter(p => hasShell(p.box));
  const cleaned = contents.filter(p => p.box.harvestPreview === "empty");
  const simulated = layout?.racks.places.filter(p => p.rail?.operationMode === "Simulation") ?? [];
  const scanning = scanner && simulated.includes(scanner.place);
  const inspected = contents.find(p => p.box.id === inspectedId);
  const viewingRas = Boolean(selection && selection.areaId === area?.id && diagram?.nodes.length && !scanning && !inspected);
  function selectRas(target) {
    setPicked(null);
    setSelection({areaId:area.id, ...target});
  }
  function closeRas() {
    setSelection(null);
    view.current?.reset();
  }
  const en = language === "en";

  useEffect(() => onRackChange(event => {
    if (!event?.data || areas.some(item => item.id === event.data)) setAttempt(n => n + 1);
  }), [areas]);

  useEffect(() => {
    if (!stock.boxes) return;
    setTrials(old => {
      if (!old.size) return old;
      const valid = new Map();
      for (const box of stock.boxes) {
        const trial = old.get(box.id);
        if (trial && rehearseHarvest(box, trial) !== box) valid.set(box.id, trial);
      }
      return valid.size === old.size ? old : valid;
    });
  }, [stock]);

  useEffect(() => {
    const controller = new AbortController();
    let busy = true;
    // Stock changes can also come from staff working on another device.
    async function refreshStock() {
      if (busy || document.hidden || controller.signal.aborted) return;
      busy = true;
      try {
        const latest = await readInventory(scope, controller.signal);
        if (controller.signal.aborted) return;
        setStock(old => old.signature === latest.signature ? old : latest);
        setInventoryError(false);
      } catch {
        if (!controller.signal.aborted) {
          setStock({});
          setInventoryError(true);
        }
      } finally {
        busy = false;
      }
    }
    async function loadArea() {
      if (controller.signal.aborted) return;
      const [data, saved, latest] = await Promise.allSettled([
        farmManagementService.getRows(scope, controller.signal, inventoryPageSize),
        readLayouts(scope, controller.signal),
        readInventory(scope, controller.signal),
      ]);
      if (controller.signal.aborted) return;
      busy = false;
      setInventoryError(latest.status === "rejected");
      setStock(latest.value ?? {});
      setRowError(data.status === "rejected");
      setLayoutError(saved.status === "rejected");
      setRows(data.value ?? []);
      setLayouts(saved.value ?? new Map());
    }
    // Skip an effect that React already cleaned up before the first request.
    queueMicrotask(loadArea);
    let pending;
    const stopListening = onStockChange(() => {
      window.clearTimeout(pending);
      pending = window.setTimeout(refreshStock, 650);
    });
    const timer = window.setInterval(refreshStock, 10000);
    document.addEventListener("visibilitychange", refreshStock);
    window.addEventListener("focus", refreshStock);
    return () => {
      controller.abort();
      stopListening();
      window.clearTimeout(pending);
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refreshStock);
      window.removeEventListener("focus", refreshStock);
    };
  }, [scope, attempt]);

  useEffect(() => {
    if (!rows) return;
    setPicked(null);
    setScanner(null);
    try {
      if (!area) {
        lastRack.current = null;
        setPreviews(createRoomPreviews(areas, rows, layouts, {...inventory, rasByArea:previewDiagrams}));
        return;
      }
      const room = createRoomView(canvas.current, area, null, layout, location => {
        if (location) setSelection(null);
        if (location && (hasShell(location.box) || location.box.harvestPreview)) {
          setPicked(null);
          setScanner(null);
          setInspectedId(location.box.id);
          return;
        }
        const place = location && layout.racks.places.find(p => p.row.id === location.row.id);
        if (place?.rail?.operationMode === "Simulation") {
          const scan = createRailScan(place, layout.racks.boxes);
          scan.move(location.box.id);
          setPicked(null);
          setShowRails(true);
          setScanner(scan);
        } else {
          if (location) setScanner(null);
          setPicked(location);
        }
      });
      const previous = layout.racks.places.find(p => p.row.id === lastRack.current)
        ?? layout.racks.places.find(p => p.rail?.id === targetRail);
      if (previous) room.focusRack(previous);
      view.current = room;
      return () => {
        lastRack.current = room.focusedRowId;
        view.current = null;
        room.dispose();
      };
    } catch {
      setFailed(true);
    }
  }, [area, areas, rows, layout, layouts, inventory, targetRail, previewDiagrams]);

  useEffect(() => {
    const ids = [...new Set((layout?.racks.places ?? [])
      .filter(place => place.rail && place.rail.operationMode !== "Simulation")
      .map(place => place.rail.id))];
    if (!area || !ids.length) {
      livePositions.current = new Map();
      setLiveStatus(new Map());
      return;
    }
    const controller = new AbortController();
    let busy = false;
    livePositions.current = new Map(ids.filter(id => livePositions.current.has(id))
      .map(id => [id, livePositions.current.get(id)]));
    for (const [id, value] of livePositions.current) {
      view.current?.setRailPosition(id, value.homed ? value.position : null, value.running);
    }
    async function refreshPositions() {
      if (busy || document.hidden || controller.signal.aborted) return;
      busy = true;
      try {
        const results = await Promise.allSettled(ids.map(id => railService.status(id, AbortSignal.any([controller.signal, AbortSignal.timeout(5000)]))));
        if (controller.signal.aborted) return;
        const next = new Map(livePositions.current);
        ids.forEach((id, index) => {
          const result = results[index];
          const value = mergeRailStatus(next.get(id), result.status === "fulfilled" ? result.value : null);
          next.set(id, value);
          view.current?.setRailPosition(id, value.homed ? value.position : null, value.running);
        });
        livePositions.current = next;
        setLiveStatus(next);
      } finally {
        busy = false;
      }
    }
    refreshPositions();
    const timer = window.setInterval(refreshPositions, 1000);
    document.addEventListener("visibilitychange", refreshPositions);
    window.addEventListener("focus", refreshPositions);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refreshPositions);
      window.removeEventListener("focus", refreshPositions);
    };
  }, [area, layout]);

  useEffect(() => {
    const room = view.current;
    if (!room) return;
    setRasScaled(room.syncRas(diagram));
    if (viewingRas) room.focusRas(selection);
    else if (selection && (!diagram?.nodes.length || selection.areaId !== area?.id)) {
      setSelection(null);
      if (selection.areaId === area?.id) room.reset();
    }
  }, [area, areas, layout, targetRail, diagram, selection, viewingRas]);

  useEffect(() => {
    view.current?.applyRasReadings(readings, pumpSteps);
  }, [diagram, readings, layout, areas, targetRail, pumpSteps]);

  useEffect(() => {
    if (!viewingRas) return;
    return view.current?.watchRasFlows(states => setFlowSnapshot({ diagram, states }));
  }, [viewingRas, diagram, layout, areas, targetRail]);

  useEffect(() => {
    view.current?.setRailsVisible(showRails);
  }, [layout, showRails, areas]);

  useEffect(() => {
    view.current?.setCoversVisible(showCovers);
  }, [layout, showCovers, areas]);

  useEffect(() => {
    view.current?.inspectCrab(inspected);
    if (!inspected && inspectedId) setInspectedId(null);
  }, [inspected, inspectedId, areas, layout]);

  function openScanner(place) {
    const rack = place ?? simulated.find(p => p.row.id === view.current?.focusedRowId)
      ?? simulated.find(p => p.rail.id === targetRail) ?? simulated[0];
    setPicked(null);
    setShowRails(true);
    setScanner(createRailScan(rack, layout.racks.boxes));
  }

  function stepCrab(delta) {
    const next = (contents.indexOf(inspected) + delta + contents.length) % contents.length;
    setInspectedId(contents[next].box.id);
  }

  function previewHarvest(stage) {
    const { id, crabId, crabInBoxSince } = inspected.box;
    setTrials(old => {
      const next = new Map(old);
      if (stage) next.set(id, { stage, crabId, since: crabInBoxSince });
      else next.delete(id);
      return next;
    });
  }

  if (failed) return <p role="alert" className="p-6 text-center">{t("simulation.webglError")}</p>;
  if (!rows) return <p role="status" className={surface + " p-6 text-center text-sm text-[#335568]"}>{t("farmRows.loadingFrames")}</p>;

  const rasError = area ? rasErrors.includes(area.id) : rasErrors.length > 0;
  const warning = (rowError || layoutError || inventoryError || inventory.railError || rasError) && <p role="alert" className="col-span-full rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
    {rasError && (en ? "Could not load the RAS circuit. " : "Không tải được sơ đồ RAS. ")}
    {inventory.railError && (en ? "Could not load camera rails. " : "Không tải được thanh ray. ")}
    {rowError && t("farmRows.frameError")} {layoutError && t("farmRows.layoutError")}{" "}
    {inventoryError && (language === "en" ? "Could not load boxes." : "Không tải được hộp lên kệ.")}{" "}
    <button type="button" className="font-semibold underline" onClick={() => setAttempt(v => v + 1)}>{t("simulation.retry")}</button>
  </p>;

  if (!area) return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {warning}
      {areas.map(item => (
        <button key={item.id} type="button" onClick={() => setSelectedAreaId(item.id)}
          className={surface + " flex flex-col items-center p-4 transition hover:border-teal-600 hover:shadow-md"}>
          <span className="w-full text-left font-semibold tracking-tight text-[#11334b] [overflow-wrap:anywhere]">{item.name}</span>
          <span className="mt-1 w-full text-left text-xs text-[#526f79]">{sizeLabel(item, t, language)}</span>
          {inventory.boxes?.some(b => b.farmingAreaId === item.id && hasShell(b)) &&
            <span className="mt-2 self-start rounded-lg bg-amber-100 px-2 py-1 text-xs font-semibold text-amber-900">
              {en ? "Molt detected" : "Có cua lột xác"} · {inventory.boxes.filter(b => b.farmingAreaId === item.id && hasShell(b)).length}
            </span>}
          {Boolean(byArea.get(item.id)?.nodes.length) && <span className="mt-1 self-start text-xs font-semibold text-teal-700">
            RAS · {byArea.get(item.id).nodes.length} {en ? "components" : "thành phần"}
          </span>}
          {previews.has(item.id) && <img src={previews.get(item.id)} alt="" className="aspect-[3/2] w-full" />}
        </button>
      ))}
    </div>
  );

  return (
    <section ref={stage} aria-label={area.name}
      className={surface + " @container relative isolate h-[calc(100dvh-140px)] [--edge:clamp(20px,2.1vw,38px)] sm:h-[calc(100dvh-124px)] [&:fullscreen]:h-dvh [&:fullscreen]:min-h-0 [&:fullscreen]:rounded-none" +
        (scanning ? " min-h-[740px] xl:min-h-[560px]" : viewingRas ? " min-h-[600px]" : " min-h-[380px]")}>
      <div className={scanning ? "@container absolute inset-y-0 left-0 right-[340px] @max-[820px]:right-0 @max-[820px]:bottom-[min(412px,56%)]"
        : viewingRas ? "@container absolute inset-y-0 left-0 right-[324px] @max-[820px]:right-0 @max-[820px]:bottom-[min(370px,47%)]" : "absolute inset-0"}>
        <canvas ref={canvas} aria-label={area.name} aria-describedby="room-controls"
          className="absolute inset-0 block size-full touch-none cursor-grab active:cursor-grabbing" />
        <div className="absolute inset-x-[var(--edge)] top-[var(--edge)] pointer-events-none text-[#11334b]">
          {viewingRas ? <div className="pointer-events-auto flex w-fit max-w-full items-center gap-2 rounded-xl border border-slate-200 bg-white/95 px-3 py-2 text-sm shadow-sm">
            <button type="button" onClick={closeRas} className="flex shrink-0 items-center gap-1 font-semibold text-teal-700 hover:underline">
              <ArrowLeft size={15}/>{area.name}
            </button>
            <span className="text-slate-300">/</span>
            <button type="button" onClick={() => selectRas({})} className="truncate font-semibold hover:underline">
              {en ? "RAS overview" : "Toàn hệ RAS"}
            </button>
          </div> : inspected ? <div data-crab-box={inspected.box.id} aria-live="polite"
            className="w-fit max-w-full rounded-xl border border-[#dce6ea] bg-white/95 px-3.5 py-2.5 shadow-sm">
            <h2 className="truncate text-xl font-semibold">{inspected.box.code}
              {hasLiveCrab(inspected.box) && " · " + (inspected.box.crabTag || (en ? "Crab" : "Cua"))}</h2>
            <p className="mt-1 truncate text-sm text-[#526f79]">{inspected.row.code || inspected.row.name}
              {en ? " · Tier " : " · Tầng "}{inspected.box.tierNumber}{en ? " · Column " : " · Cột "}{inspected.box.columnNumber}</p>
            {(isMoltBox(inspected.box) || inspected.box.harvestPreview) &&
              <MoltActions box={inspected.box} en={en} preview={previewHarvest}/>}
          </div> : <>
            <h2 title={area.name} className="truncate text-[clamp(21px,1.8vw,30px)] leading-[1.24] font-[670] tracking-[-0.035em]">
              {area.name}
            </h2>
            <p className="mt-1 text-xs text-[#526f79] tabular-nums sm:text-sm">{sizeLabel(area, t, language)}</p>
            {showRails && <div className="mt-2 flex max-w-full flex-wrap gap-1 text-xs">
              {(inventory.rails ?? []).filter(rail => rail.farmingAreaId === area.id).map(rail => {
                const placed = layout.racks.places.some(place => place.rail?.id === rail.id);
                const status = liveStatus.get(rail.id);
                const message = !rail.farmingRowId ? (en ? "No row assigned" : "Chưa gán dãy")
                  : !placed ? (en ? "Row is not on the floor plan" : "Dãy chưa có trên sơ đồ")
                  : rail.operationMode === "Simulation" ? ""
                  : status?.homed === false ? (en ? "Origin not confirmed" : "Chưa xác nhận gốc")
                  : !status?.position ? (en ? "No position received" : "Chưa nhận tọa độ")
                  : status.stale ? (en ? "Last reported position" : "Vị trí báo lần cuối")
                  : "";
                return message ? <span key={rail.id} className="rounded-lg bg-amber-50 px-2 py-1 text-amber-900">
                  {rail.code} · {message}
                </span> : null;
              })}
            </div>}
            {!scanning && !picked && Boolean(diagram?.nodes.length) && <button type="button" data-open-ras
              className="pointer-events-auto mr-2 mt-2 inline-flex items-center gap-1.5 rounded-lg border border-teal-200 bg-white/95 px-3 py-2 text-xs font-semibold text-teal-800 shadow-sm hover:bg-teal-50"
              onClick={() => selectRas({})}>
              <Waves size={16}/>{en ? "View RAS" : "Xem RAS"} · {diagram.nodes.length}
            </button>}
            {!scanning && simulated.length > 0 && <button type="button" data-open-scanner
              className="pointer-events-auto mr-2 mt-2 inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-2 text-xs font-semibold text-white shadow-sm hover:bg-teal-800"
              onClick={() => openScanner()}>
              <Camera size={16}/>{en ? "Rail camera" : "Camera ray"}
            </button>}
            {!scanning && !picked && stocked.length > 0 && <button type="button" data-inspect="first"
              className="pointer-events-auto mt-2 inline-flex items-center gap-1.5 rounded-lg border border-teal-200 bg-white/95 px-3 py-2 text-xs font-semibold text-teal-800 shadow-sm hover:bg-teal-50"
              onClick={() => setInspectedId(stocked[0].box.id)}>
              <ScanEye size={16}/>{en ? "View crabs" : "Xem cua"} · {stocked.length} {en ? "stocked" : "hộp có cua"}
            </button>}
            {!scanning && !picked && (molted.length > 0 || cleaned.length > 0) &&
              <div className="pointer-events-auto mt-2 flex w-fit max-w-full items-center gap-2 overflow-x-auto whitespace-nowrap rounded-xl border border-amber-300 bg-white/95 p-1.5 text-xs font-semibold text-amber-950 shadow-sm">
                {molted.length > 0 && <span className="pl-1.5">{en ? "Molt" : "Lột xác"} · {molted.length}</span>}
                {[...molted, ...cleaned].map(({ box }) =>
                  <button key={box.id} type="button" data-molt-box={box.id} onClick={() => setInspectedId(box.id)}
                    className={hasShell(box) ? "rounded-lg bg-amber-200 px-2.5 py-1.5 hover:bg-amber-300" : "rounded-lg bg-slate-100 px-2.5 py-1.5 text-slate-700 hover:bg-slate-200"}>
                    {box.code}{box.harvestPreview === "empty" ? (en ? " · Empty (trial)" : " · Trống (thử)") :
                      box.harvestPreview === "shell" ? (en ? " · Shell" : " · Còn vỏ") : box.hasMoltAlert ? " · AI" : ""}
                  </button>)}
              </div>}
          </>}
        </div>
        <span className="sr-only" id="room-controls">{t("simulation.orbit")}</span>
        {warning && <div className="absolute left-[var(--edge)] top-24">{warning}</div>}
        {!inspected && picked && <div role="status" data-box-id={picked.box.id} className="absolute right-[var(--edge)] top-[var(--edge)] max-w-[55%] rounded-xl border border-teal-200 bg-white/95 px-4 py-3 text-xs leading-5 text-[#244b60] shadow-sm @max-[600px]:top-20 @max-[600px]:max-w-[88%]">
          <strong className="text-sm text-[#147e75]">{picked.box.code}</strong> · {picked.row.code || picked.row.name}
          <p>{language === "en" ? "Tier" : "Tầng"} {picked.box.tierNumber} · {language === "en" ? "Column" : "Cột"} {picked.box.columnNumber}</p>
          <p>{translateFarmStatus(picked.box.status,t,"box")} {hasLiveCrab(picked.box) && (" · " + (picked.box.crabTag || (en ? "With crab" : "Có cua")))}</p>
          {hasLiveCrab(picked.box) && <button type="button" data-inspect={picked.box.id}
            className="mt-2 flex items-center gap-1.5 rounded-lg bg-[#147e75] px-3 py-1.5 font-semibold text-white hover:bg-[#106a62]"
            onClick={() => { setInspectedId(picked.box.id); setPicked(null); }}>
            <ScanEye size={15}/>{en ? "View crab" : "Xem cua"}
          </button>}
        </div>}
        {inspected ? <div className="absolute bottom-[var(--edge)] left-1/2 flex -translate-x-1/2 items-center gap-1 whitespace-nowrap rounded-xl border border-[#dce6ea] bg-white/95 p-1 text-xs font-semibold text-[#153b56] shadow-sm @max-[600px]:bottom-[76px]">
          <button type="button" data-return-rack className="flex items-center gap-1 rounded-lg bg-teal-50 px-3 py-2 text-teal-800 hover:bg-teal-100"
            onClick={() => setInspectedId(null)}><ArrowLeft size={16}/>{en ? "Rack" : "Về kệ"}</button>
          {contents.length > 1 && <>
            <ViewButton label={en ? "Previous box" : "Hộp trước"} onClick={() => stepCrab(-1)}><ChevronLeft size={17}/></ViewButton>
            <span className="tabular-nums">{contents.indexOf(inspected)+1} / {contents.length}</span>
            <ViewButton label={en ? "Next box" : "Hộp sau"} onClick={() => stepCrab(1)}><ChevronRight size={17}/></ViewButton>
          </>}
        </div> : !scanning && !viewingRas && <RackSummary key={area.id} racks={layout.racks} focus={place => { setPicked(null); view.current?.focusRack(place); }} />}
        <ViewTools stage={stage} view={view} showCovers={showCovers}
          showRails={showRails} toggleRails={!inspected && layout.racks.railCount ? () => setShowRails(v => !v) : undefined}
          toggleCovers={!inspected && layout.racks.boxes.length ? () => setShowCovers(v => !v) : undefined} />
      </div>
      {viewingRas && <RasPanel key={diagram.areaId + "/" + diagram.waterSystemId} refreshOutputs={refreshOutputs}
        pumpSteps={pumpSteps} chooseSpeed={chooseSpeed}
        flowStates={flowSnapshot?.diagram === diagram ? flowSnapshot.states : undefined}
        diagram={diagram} readings={readings} scaled={rasScaled} selection={selection} en={en} select={selectRas} close={closeRas} />}
      {scanning && <RailScanner key={scanner.place.rail.id} view={view} scan={scanner} places={simulated}
        open={openScanner} close={() => setScanner(null)} inspect={id => { setScanner(null); setInspectedId(id); }}/>}
    </section>
  );
}

Rooms.propTypes = { area: PropTypes.object, areas: PropTypes.array.isRequired };

export default function AreaSimulation() {
  const { areas, selectedArea, areasLoading, areasError, reloadAreas } = useSelectedArea();
  const { t, language } = useTranslation();
  const [page, setPage] = useState(1);
  const pageCount = Math.ceil(areas.length / areasPerPage);
  const current = Math.min(page, Math.max(1, pageCount));
  const area = selectedArea ?? (areas.length === 1 ? areas[0] : null);
  const visible = useMemo(() => area ? [area] :
    areas.slice((current - 1) * areasPerPage, current * areasPerPage), [area, areas, current]);
  if (areasLoading) return <p role="status">{t("areaSelector.loading")}</p>;
  if (areasError || !areas.length) return (
    <div className={surface + " flex min-h-80 flex-col items-center justify-center gap-4 text-[#335568]"}>
      <p role="status">{t(areasError ? "areaSelector.loadError" : "areaSelector.noActiveAreas")}</p>
      {areasError
        ? <button type="button" className="text-teal-700 underline" onClick={reloadAreas}>{t("simulation.retry")}</button>
        : <Link className="text-teal-700 underline" to="/farm-management">{t("nav.farmManagement")}</Link>}
    </div>
  );
  const en = language === "en";
  const pageButton = "rounded-lg border border-slate-200 bg-white p-2 text-teal-800 hover:bg-teal-50 disabled:opacity-40";
  // Changing the room or page disposes the old WebGL scene and cancels pending reads.
  return <>
    {!area && pageCount > 1 && (
      <nav aria-label={en ? "Area pages" : "Phân trang khu"} className="mb-3 flex flex-wrap items-center gap-2 text-sm text-[#11334b]">
        <span className="mr-auto" aria-live="polite">
          {en ? "Areas" : "Khu"} {(current - 1) * areasPerPage + 1}–{Math.min(current * areasPerPage, areas.length)} / {areas.length}
        </span>
        <button type="button" className={pageButton} aria-label={en ? "Previous page" : "Trang trước"}
          disabled={current === 1} onClick={() => setPage(current - 1)}><ChevronLeft size={16} /></button>
        <span>{en ? "Page" : "Trang"} {current} / {pageCount}</span>
        <button type="button" className={pageButton} aria-label={en ? "Next page" : "Trang sau"}
          disabled={current === pageCount} onClick={() => setPage(current + 1)}><ChevronRight size={16} /></button>
      </nav>
    )}
    <Rooms key={area?.id ?? "overview-" + current} area={area} areas={visible} />
  </>;
}
