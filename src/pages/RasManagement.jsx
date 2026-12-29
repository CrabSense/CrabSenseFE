// 2026-12-03 00:40 (+07): đổi màu sang nền sáng + xanh ngọc đồng bộ System Admin.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import PropTypes from "prop-types";
import { Link } from "react-router-dom";
import {
  Waves,
  PanelsTopLeft,
  RefreshCw,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Cable,
  Unplug,
  Save,
  X,
  Power,
  AlertTriangle,
  Box,
} from "lucide-react";

import rasService from "../services/rasService";
import { notifyRasChange } from "../lib/rackEvents";
import fetchAPI from "../services/api";
import useSelectedArea from "../hooks/useSelectedArea";
import authService from "../services/authService";
import systemAdminService from "../services/systemAdminService";
import { FARM_ADMINISTRATOR_ROLE } from "../constants/roles";
import RasLayout from "./ras/RasLayout";
import { circulationError, commands, componentDescription, countEquipment, nodeName, stateLabel } from "./ras/circulationText.js";
import { EquipmentList, InventoryDialog } from "./ras/RasInventory";

const panel =
  "rounded-xl border border-[#dcebe8] bg-[#ffffff] p-5";

const field =
  "w-full rounded-lg border border-[#c9dfd9] bg-[#edf6f5] " +
  "px-3 py-2 text-sm text-[#153b56] outline-none " +
  "focus:border-[#147e75] disabled:opacity-50";

const button =
  "inline-flex items-center justify-center gap-2 rounded-lg " +
  "border border-[#c9dfd9] px-3 py-2 text-sm text-[#244b60] " +
  "hover:border-[#147e75] disabled:cursor-not-allowed disabled:opacity-40";

const primaryButton =
  "inline-flex items-center justify-center gap-2 rounded-lg " +
  "bg-[#147e75] px-4 py-2 text-sm font-semibold text-white " +
  "hover:bg-[#106a62] disabled:cursor-not-allowed disabled:opacity-40";

const emptyRelay = {
  relayDeviceId: "",
  relayDeviceCode: "",
  relayChannel: "",
  paramDefaultsJson: "",
};

const emptyFlow = {
  fromComponentId: "",
  toComponentId: "",
};

const GUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function displayValue(value) {
  return value === null || value === undefined || value === ""
    ? "—"
    : String(value);
}

function localizeValidation({ target }) {
  const message = target.type === "number" ? "Kênh rơ-le phải là số nguyên dương."
    : target.tagName === "SELECT" ? "Vui lòng chọn một thành phần."
    : "Vui lòng điền thông tin này.";
  target.setCustomValidity(message);
}

export default function RasManagement() {
  const { areas, selectedArea, selectedAreaId, setSelectedAreaId, areasLoading, areasError } = useSelectedArea();
  const canPlan = authService.getStoredUser()?.role === FARM_ADMINISTRATOR_ROLE;
  const [tab, setTab] = useState(canPlan ? "layout" : "water");
  const [waterArea, setWaterArea] = useState(null);
  const showLayout = canPlan && tab === "layout";
  const area = selectedArea || areas.find(a => a.id === selectedAreaId);

  return (
    <main className="mx-auto max-w-[1500px] space-y-4 text-[#153b56]">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
          <Waves size={26} className="text-[#147e75]" /> Quản lý RAS
        </h1>
        {!area && !areasLoading && areas.length > 0 && (
          <select aria-label="Chọn khu nuôi" className={field + " max-w-xs"} value={selectedAreaId || ""}
            onChange={event => setSelectedAreaId(event.target.value || null)}>
            <option value="">Chọn khu nuôi</option>
            {areas.map(a => <option key={a.id} value={a.id}>{a.code} · {a.name}</option>)}
          </select>
        )}
      </header>
      {canPlan && <nav aria-label="Quản lý RAS" className="flex gap-4 border-b border-[#d5e6e4] sm:gap-6">
        {[[ "layout", PanelsTopLeft, "Bố trí mặt bằng" ], [ "water", Waves, "Hệ thống tuần hoàn" ]].map(([id, Icon, title]) =>
          <button type="button" key={id} aria-pressed={tab === id}
            onClick={() => { setTab(id); setWaterArea(id === "layout" && tab === "water" ? area?.id : null); }}
            className={"flex items-center gap-2 border-b-2 px-1 pb-3 text-xs font-semibold sm:text-sm " +
              (tab === id ? "border-[#147e75] text-[#116f68]" : "border-transparent text-[#526f79] hover:text-[#116f68]")}>
            <Icon size={17} className="hidden sm:block" />{title}
          </button>
        )}
      </nav>}
      {!area ? <p className={panel} role="status">
        {areasLoading ? "Đang tải các khu…" : areasError ? "Không tải được danh sách khu." :
          areas.length ? "Chọn khu nuôi để xem hệ RAS." : "Chưa có khu nuôi đang hoạt động."}
      </p> : <>
        {canPlan && <div hidden={!showLayout}><RasLayout key={area.id} area={area} /></div>}
        {(!showLayout || waterArea === area.id) && <div hidden={showLayout}><Circulation key={area.id} areaId={area.id} canManage={canPlan} /></div>}
      </>}
    </main>
  );
}

function Circulation({ areaId, canManage }) {
  const [diagram, setDiagram] = useState(null);
  const [kiosks, setKiosks] = useState([]);
  const [kioskControllers, setKioskControllers] = useState([]);
  const [eligibleControllers, setEligibleControllers] = useState([]);
  const [selectedKioskId, setSelectedKioskId] = useState("");
  const [selectedControllerId, setSelectedControllerId] = useState("");
  const [controllerListError, setControllerListError] = useState("");
  const [controllerRevision, setControllerRevision] = useState(0);
  const [wiringOutputs, setWiringOutputs] = useState({});
  const [wiringFloats, setWiringFloats] = useState({});
  useEffect(() => {
    const request = new AbortController();
    setKiosks([]);
    setKioskControllers([]);
    setEligibleControllers([]);
    setSelectedKioskId("");
    setSelectedControllerId("");
    setControllerListError("");
    if (!areaId || !canManage) return () => request.abort();
    (async () => {
      // Keep these reads in order. Loading the diagram already makes a request
      // for this area, and the VPS can briefly reject a larger parallel burst.
      const kioskRows = await systemAdminService.getKiosks(areaId, request.signal);
      const controllerRows = await systemAdminService.getEdgeControllers(areaId, request.signal);
      const eligibleRows = await rasService.getControllers(areaId, request.signal);
      if (request.signal.aborted) return;
      const eligibleIds = new Set(eligibleRows.map(item => item.id));
      setKiosks(kioskRows.filter(item => item.status !== "Revoked" &&
        controllerRows.some(device => device.kioskId === item.id && eligibleIds.has(device.id))));
      setKioskControllers(controllerRows);
      setEligibleControllers(eligibleRows);
    })().catch(() => {
      if (!request.signal.aborted) setControllerListError("Không tải được Kiosk và Controller của khu.");
    });
    return () => request.abort();
  }, [areaId, canManage, controllerRevision]);
  const [relayControllers, setRelayControllers] = useState([]);
  const [relayControllersError, setRelayControllersError] = useState("");

  useEffect(() => {
    const request = new AbortController();
    setRelayControllers([]);
    setRelayControllersError("");
    if (!areaId || canManage) return () => request.abort();
    fetchAPI("/devices?farmingAreaId=" + encodeURIComponent(areaId), { signal: request.signal })
      .then(response => {
        if (!request.signal.aborted) setRelayControllers(Array.isArray(response?.data) ? response.data : []);
      })
      .catch(() => { if (!request.signal.aborted) setRelayControllersError("Không tải được danh sách bộ điều khiển của khu."); });
    return () => request.abort();
  }, [areaId, canManage]);

  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);

  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [editor, setEditor] = useState(null);
  const [flowForm, setFlowForm] = useState({ ...emptyFlow });

  const [editingRelayNode, setEditingRelayNode] = useState(null);
  const [relayForm, setRelayForm] = useState({ ...emptyRelay });

  // Prevent an old request from overwriting a newer area's diagram.
  const requestIdRef = useRef(0);
  const areaIdRef = useRef(areaId);
  areaIdRef.current = areaId;

  const load = useCallback(async () => {
    const requestedAreaId = areaId;
    const requestId = ++requestIdRef.current;

    if (!requestedAreaId) {
      setDiagram(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const response = await rasService.getDiagram(requestedAreaId);

      if (
        requestId !== requestIdRef.current ||
        areaIdRef.current !== requestedAreaId
      ) {
        return;
      }

      setDiagram(response);
    } catch (err) {
      if (
        requestId !== requestIdRef.current ||
        areaIdRef.current !== requestedAreaId
      ) {
        return;
      }

      setDiagram(null);
      setError(circulationError(err, "load"));
    } finally {
      if (requestId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }, [areaId]);

  useEffect(() => {
    setDiagram(null);
    setEditingRelayNode(null);
    setFlowForm({ ...emptyFlow });
    load();
  }, [load]);

  const nodes = useMemo(
    () => (Array.isArray(diagram?.nodes) ? diagram.nodes : []),
    [diagram]
  );
  const activeBoard = eligibleControllers.find(item => item.id === diagram?.controllerDeviceId);
  const allEquipment = useMemo(() => nodes.flatMap(node => node.equipment ?? []), [nodes]);
  useEffect(() => {
    setWiringOutputs(Object.fromEntries(allEquipment.map(item => [item.id, item.controlPortId ?? ""])));
    setWiringFloats(Object.fromEntries(nodes.map(node => [node.id, {
      bottom: node.bottomFloatPortId ?? "", top: node.topFloatPortId ?? "",
    }])));
  }, [allEquipment, nodes]);
  const outputIds = Object.values(wiringOutputs).filter(Boolean);
  const inputIds = Object.values(wiringFloats).flatMap(value => [value.bottom, value.top]).filter(Boolean);
  const wiringDuplicate = new Set(outputIds).size !== outputIds.length || new Set(inputIds).size !== inputIds.length;
  const wiringChanged = allEquipment.some(item => (wiringOutputs[item.id] ?? "") !== (item.controlPortId ?? "")) ||
    nodes.some(node => (wiringFloats[node.id]?.bottom ?? "") !== (node.bottomFloatPortId ?? "") ||
      (wiringFloats[node.id]?.top ?? "") !== (node.topFloatPortId ?? ""));

  const saveInlineWiring = () => {
    if (!activeBoard || wiringDuplicate || !wiringChanged) return;
    return execute(id => rasService.setFarmWiring(id, {
      controllerDeviceId: activeBoard.id,
      expectedControllerDeviceId: diagram.controllerDeviceId,
      equipment: allEquipment.map(item => ({
        equipmentId: item.id, portId: wiringOutputs[item.id] || null,
        expectedPortId: item.controlPortId ?? null,
      })),
      tanks: nodes.map(node => ({
        componentId: node.id, bottomPortId: wiringFloats[node.id]?.bottom || null,
        topPortId: wiringFloats[node.id]?.top || null,
        expectedBottomPortId: node.bottomFloatPortId ?? null,
        expectedTopPortId: node.topFloatPortId ?? null,
      })),
    }), "Đã lưu vị trí SSR và phao.");
  };

  const flows = useMemo(
    () => (Array.isArray(diagram?.flows) ? diagram.flows : []),
    [diagram]
  );

  const orderedNodes = useMemo(
    () =>
      [...nodes].sort(
        (a, b) =>
          (a.sortOrder ?? a.position ?? 0) - (b.sortOrder ?? b.position ?? 0) ||
          String(a.code || "").localeCompare(String(b.code || ""))
      ),
    [nodes]
  );

  // All mutations go through one handler.
  const execute = async (operation, successMessage, kind) => {
    if (!areaId || busy || loading) return false;

    const operationAreaId = areaId;

    setBusy(true);
    setError("");
    setNotice("");

    try {
      const result = await operation(operationAreaId);
      notifyRasChange(operationAreaId);

      if (areaIdRef.current === operationAreaId) {
        if (result?.areaId === operationAreaId && Array.isArray(result.nodes)) {
          setDiagram(result);
        } else {
          await load();
        }
        setNotice(successMessage);
      }

      return true;
    } catch (err) {
      if (areaIdRef.current === operationAreaId) {
        setError(circulationError(err, kind));
      }
      return false;
    } finally {
      setBusy(false);
    }
  };

  // --------------------------------------
  // COMPONENT AND EQUIPMENT EDITORS
  // --------------------------------------

  function openEditor(kind, node, item) {
    setError("");
    setNotice("");
    setEditor({ kind, node, item });
  }

  const deleteEquipment = (node, item) => {
    if (!window.confirm(`Xóa thiết bị “${item.name}” khỏi “${nodeName(node)}”?`)) return;
    return execute(id => rasService.deleteEquipment(id, node.id, item.id), "Đã xóa thiết bị.", "equipment");
  };

  // --------------------------------------
  // DELETE NODE
  // --------------------------------------

  const deleteNode = async (node) => {
    if (busy || loading) return;

    const confirmed = window.confirm(
      `Xóa thành phần “${nodeName(node)}” và các đường nước liên quan?\n\n` +
      (node.equipment?.length ? `${node.equipment.length} thiết bị của thành phần này cũng sẽ bị xóa.`
        : "Thao tác này có thể ảnh hưởng cấu hình hệ thống RAS.")
    );

    if (!confirmed) return;

    await execute(
      (id) => rasService.deleteNode(id, node.id),
      "Đã xóa thành phần và các đường nước liên quan."
    );
  };

  // --------------------------------------
  // CREATE FLOW
  // --------------------------------------

  const addFlow = async (event) => {
    event.preventDefault();

    const { fromComponentId, toComponentId } = flowForm;

    if (
      !fromComponentId ||
      !toComponentId ||
      fromComponentId === toComponentId
    ) {
      setError("Vui lòng chọn hai thành phần khác nhau làm điểm đầu và điểm cuối.");
      return;
    }

    const success = await execute(
      (id) =>
        rasService.addFlow(id, {
          fromComponentId,
          toComponentId,
        }),
      "Đã thêm đường nước."
    );

    if (success) {
      setFlowForm({ ...emptyFlow });
    }
  };

  // --------------------------------------
  // DELETE FLOW
  // --------------------------------------

  const deleteFlow = async (flow) => {
    if (busy || loading) return;

    if (!window.confirm("Bạn có chắc muốn xóa đường nước này?")) {
      return;
    }

    await execute(
      (id) => rasService.deleteFlow(id, flow.id),
      "Đã xóa đường nước."
    );
  };

  // --------------------------------------
  // RELAY ASSIGNMENT
  // --------------------------------------

  const openRelayEditor = (node) => {
    setEditingRelayNode(node);

    setRelayForm({
      relayDeviceId: node.relayDeviceId || "",
      relayDeviceCode: "",
      relayChannel: node.relayChannel || "",
      paramDefaultsJson: node.paramDefaultsJson || "",
    });

    setError("");
    setNotice("");
  };

  const changeRelay = (name, value) => {
    setRelayForm((current) => ({
      ...current,
      [name]: value,
    }));
  };

  const saveRelayAssignment = async (event) => {
    event.preventDefault();

    if (!editingRelayNode || busy || loading) return;

    const relayDeviceId = relayForm.relayDeviceId.trim();
    const relayDeviceCode = relayForm.relayDeviceCode.trim();
    const relayChannel = relayForm.relayChannel.trim();
    const paramDefaultsJson = relayForm.paramDefaultsJson.trim();

    if (!relayDeviceId && !relayDeviceCode) {
      setError("Vui lòng chọn bộ điều khiển của khu.");
      return;
    }

    if (relayDeviceId && !GUID_REGEX.test(relayDeviceId)) {
      setError("Mã định danh bộ điều khiển không hợp lệ. Vui lòng chọn lại.");
      return;
    }

    if (!/^[1-9]\d*$/.test(relayChannel)) {
      setError("Kênh rơ-le phải là số nguyên dương.");
      return;
    }

    if (paramDefaultsJson) {
      try {
        const parsed = JSON.parse(paramDefaultsJson);

        if (
          parsed === null ||
          Array.isArray(parsed) ||
          typeof parsed !== "object"
        ) {
          throw new Error("Cần một đối tượng JSON.");
        }
      } catch {
        setError("Thông số mặc định phải là một đối tượng JSON hợp lệ.");
        return;
      }
    }

    const confirmed = window.confirm(
      `Cập nhật cấu hình rơ-le cho “${nodeName(editingRelayNode)}”?\n\n` +
      "Máy chủ sẽ đặt lại trạng thái bật/tắt đã lưu. Hãy kiểm tra trạng thái thực tế trên thiết bị."
    );

    if (!confirmed) return;

    const nodeId = editingRelayNode.id;

    const payload = {
      relayDeviceId: relayDeviceId || null,
      relayDeviceCode: relayDeviceId
        ? null
        : relayDeviceCode || null,
      relayChannel,
      paramDefaultsJson: paramDefaultsJson || null,
    };

    const success = await execute(
      (id) => rasService.updateRelay(id, nodeId, payload),
      "Đã lưu cấu hình rơ-le.",
      "relay"
    );

    if (success) {
      setEditingRelayNode(null);
      setRelayForm({ ...emptyRelay });
    }
  };

  const removeRelayAssignment = async (node) => {
    if (busy || loading) return;

    const confirmed = window.confirm(
      `Bỏ gán rơ-le cho “${nodeName(node)}”?\n\n` +
      "Máy chủ sẽ xóa liên kết. Thiết bị thực tế có thể vẫn đang bật."
    );

    if (!confirmed) return;

    const success = await execute(
      (id) =>
        rasService.updateRelay(id, node.id, {
          relayDeviceId: null,
          relayDeviceCode: null,
          relayChannel: null,
          paramDefaultsJson: null,
        }),
      "Đã bỏ gán rơ-le.",
      "relay"
    );

    if (success) {
      setEditingRelayNode(null);
      setRelayForm({ ...emptyRelay });
    }
  };

  // --------------------------------------
  // NODE REORDER
  // --------------------------------------

  const moveNode = async (nodeId, direction) => {
    if (busy || loading || !areaId) return;

    const currentIndex = orderedNodes.findIndex(
      (node) => node.id === nodeId
    );

    if (currentIndex < 0) return;

    const targetIndex = currentIndex + direction;

    if (
      targetIndex < 0 ||
      targetIndex >= orderedNodes.length
    ) {
      return;
    }

    const reordered = [...orderedNodes];

    [reordered[currentIndex], reordered[targetIndex]] = [
      reordered[targetIndex],
      reordered[currentIndex],
    ];

    const nodeIds = reordered.map((node) => node.id);

    await execute(
      (id) => rasService.reorder(id, nodeIds),
      "Đã cập nhật thứ tự hiển thị các thành phần."
    );
  };

  // --------------------------------------
  // SEND CONTROL COMMAND
  // --------------------------------------

  const sendCommand = async (node, command) => {
    if (busy || loading || !node.hasRelay) return;

    const confirmed = window.confirm(
      `Gửi lệnh “${commands[command]}” đến “${nodeName(node)}”?\n\n` +
      "Lệnh này có thể điều khiển thiết bị vật lý. " +
      "Chỉ tiếp tục khi hệ thống đã được kiểm tra an toàn."
    );

    if (!confirmed) return;

    await execute(
      (id) => rasService.command(id, node.id, command),
      "Máy chủ đã tiếp nhận lệnh. Hãy kiểm tra trạng thái thực tế trên thiết bị.",
      "command"
    );
  };

  return (
    <section lang="vi" className="space-y-5 text-[#153b56]"
      onInvalid={localizeValidation} onInput={event => event.target.setCustomValidity("")}>
      {/* HEADER */}
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm text-[#526f79]">
            Quản lý các thành phần, hướng nước chảy và trạng thái thiết bị trong khu đang chọn.
          </p>
        </div>

        <button
          type="button"
          className={button}
          disabled={!areaId || loading || busy}
          onClick={load}
        >
          <RefreshCw
            size={16}
            className={loading ? "animate-spin" : ""}
          />
          Làm mới
        </button>
      </header>

      {/* FEEDBACK */}
      {error && !editor && (
        <div
          role="alert"
          className="rounded-lg border border-red-500/40 bg-red-500/5 p-4 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {notice && (
        <div
          role="status"
          className="rounded-lg border border-[#147e75]/40 bg-[#147e75]/5 p-4 text-sm text-[#147e75]"
        >
          {notice}
        </div>
      )}

      {!areaId ? (
        <section className={panel}>
          Hãy chọn khu nuôi để xem RAS.
        </section>
      ) : loading ? (
        <section className={panel}>
          Đang tải sơ đồ RAS…
        </section>
      ) : !diagram ? (
        <section className={panel}>
          Không có dữ liệu RAS để hiển thị.
        </section>
      ) : (
        <>
          <section className={panel}>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold">{diagram.waterSystemName || diagram.areaName || "Sơ đồ tuần hoàn nước"}</h2>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-[#526f79]">
                  <span>{nodes.length} thành phần</span>
                  <span>{countEquipment(nodes)} thiết bị</span>
                  <span>{flows.length} đường nước</span>
                  {diagram.flowStatus && <span>Trạng thái · {stateLabel(diagram.flowStatus)}</span>}
                </div>
              </div>
              {canManage && <div className="flex flex-wrap gap-2">
                <Link to="/simulation-3d" className={button}><Box size={16} />Xem mô hình 3D</Link>
                {diagram.simulationTemplate && <button type="button"
                  className={nodes.length ? button : primaryButton} disabled={busy} onClick={() => openEditor("template")}>
                  <PanelsTopLeft size={16} />{nodes.length ? "Xem cấu hình mẫu" : "Tạo từ mẫu RAS"}
                </button>}
                <button type="button" className={nodes.length ? primaryButton : button} disabled={busy}
                  onClick={() => openEditor("component")}><Plus size={16} />Thêm thành phần</button>
              </div>}
            </div>
          </section>
          {canManage && <section className={panel}>
            <h2 className="text-lg font-semibold">Kiosk và Controller của hệ RAS</h2>
            <p className="mt-1 text-sm text-[#526f79]">Chọn Kiosk đã gắn trong khu, rồi chọn Controller của Kiosk đó. Gán SSR và phao vào thiết bị được cấu hình riêng.</p>
            <div className="mt-3 grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end">
              <label className="text-sm font-medium">Kiosk
                <select className={field + " mt-1"} value={selectedKioskId} onChange={event => {
                  setSelectedKioskId(event.target.value); setSelectedControllerId("");
                }}>
                  <option value="">Chọn Kiosk</option>
                  {kiosks.map(kiosk => <option key={kiosk.id} value={kiosk.id}>{kiosk.code}{kiosk.name ? ` · ${kiosk.name}` : ""}</option>)}
                </select>
              </label>
              <label className="text-sm font-medium">Device Controller
                <select className={field + " mt-1"} value={selectedControllerId}
                  disabled={!selectedKioskId} onChange={event => setSelectedControllerId(event.target.value)}>
                  <option value="">Chọn Controller</option>
                  {kioskControllers.filter(device => device.kioskId === selectedKioskId &&
                    eligibleControllers.some(eligible => eligible.id === device.id)).map(device =>
                    <option key={device.id} value={device.id}>{device.deviceCode}</option>)}
                </select>
              </label>
              <button type="button" className={primaryButton}
                disabled={busy || !selectedKioskId || !selectedControllerId ||
                  selectedControllerId === diagram.controllerDeviceId}
                onClick={() => execute(id => rasService.selectFarmController(
                  id, selectedKioskId, selectedControllerId, diagram.controllerDeviceId ?? null),
                "Đã gắn Controller vào hệ RAS.", "controller")}>
                {selectedControllerId && selectedControllerId === diagram.controllerDeviceId
                  ? "Đã gắn" : diagram.controllerDeviceId ? "Đổi Controller" : "Gắn vào hệ RAS"}
              </button>
            </div>
            {controllerListError && <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-red-700" role="alert">
              <span>{controllerListError}</span>
              <button type="button" className={button} onClick={() => setControllerRevision(value => value + 1)}>Thử lại</button>
            </div>}
            {!controllerListError && kiosks.length === 0 && <p className="mt-2 text-sm text-[#526f79]">Chưa có Kiosk nào gắn Device Controller RAS trong khu này.</p>}
            <p className={"mt-2 text-sm " + (diagram.controllerDeviceId ? "text-[#116f68]" : "text-[#526f79]")}>
              {diagram.controllerDeviceId
                ? `Đã gắn với hệ RAS: ${kioskControllers.find(device => device.id === diagram.controllerDeviceId)?.deviceCode || "Controller của khu"}`
                : "Chưa gắn Controller cho hệ RAS."}
            </p>
          </section>}
          {canManage && editor && editor.kind !== "controller" && <InventoryDialog editor={editor} diagram={diagram} busy={busy} error={error}
            onClose={() => { setEditor(null); setError(""); }} execute={execute} />}

          <section className={panel}>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-semibold">Thành phần hệ RAS</h2>
              {canManage && diagram.controllerDeviceId && <button type="button" className={button}
                disabled={busy || !activeBoard || !wiringChanged || wiringDuplicate} onClick={saveInlineWiring}>
                {busy ? "Đang lưu..." : "Lưu vị trí SSR / phao"}
              </button>}
            </div>
            {canManage && wiringDuplicate && <p role="alert" className="mb-3 text-sm text-red-700">Mỗi kênh SSR hoặc phao chỉ được gán một vị trí.</p>}
            {canManage && diagram.controllerDeviceId && !activeBoard && <p role="alert" className="mb-3 text-sm text-amber-800">Chưa tải được các kênh của Controller. Hãy thử tải lại trang.</p>}
            {orderedNodes.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#b9d7d1] bg-[#f7fbfa] px-4 py-8 text-center">
                <Waves size={30} className="mx-auto mb-3 text-[#147e75]" />
                <p className="font-medium">Khu này chưa có thành phần RAS.</p>
                {canManage && <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-[#526f79]">
                  Thêm từng bể để tự thiết lập đường nước, hoặc tạo hệ từ mẫu RAS có sẵn thiết bị và đường tuần hoàn.
                </p>}
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {orderedNodes.map((node, index) => (
                  <article
                    key={node.id}
                    className="flex min-w-0 flex-col rounded-xl border border-[#c9dfd9] bg-[#f7fbfa] p-4 [overflow-wrap:anywhere]"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="font-semibold">
                          {nodeName(node)}
                        </h3>
                        <p className="mt-1 text-xs text-[#526f79]">
                          {componentDescription(node)}
                        </p>
                      </div>

                      {canManage ? <div className="flex shrink-0 gap-1">
                        <button type="button" className="rounded p-1 text-[#116f68] hover:bg-[#dcebe8] disabled:opacity-30"
                          aria-label={`Sửa ${nodeName(node)}`} title="Sửa thông tin bể"
                          disabled={busy} onClick={() => openEditor("component", null, node)}><Save size={16} /></button>
                        <button type="button" className="rounded p-1 text-[#116f68] hover:bg-[#dcebe8] disabled:opacity-30"
                          aria-label={`Đưa ${nodeName(node)} lên`} title="Đưa lên trong danh sách"
                          disabled={busy || index === 0} onClick={() => moveNode(node.id, -1)}><ArrowUp size={16} /></button>
                        <button type="button" className="rounded p-1 text-[#116f68] hover:bg-[#dcebe8] disabled:opacity-30"
                          aria-label={`Đưa ${nodeName(node)} xuống`} title="Đưa xuống trong danh sách"
                          disabled={busy || index === orderedNodes.length - 1} onClick={() => moveNode(node.id, 1)}><ArrowDown size={16} /></button>
                      </div> : <span className="text-xs text-[#526f79]">{stateLabel(node.status)}</span>}
                    </div>

                    <div className="mt-2 min-h-5 space-y-1 text-sm">
                      {node.capacity && <p className="text-[#116f68]">Dung tích · {node.capacity.toLocaleString("vi-VN")} L</p>}
                      {canManage && node.status && node.status !== "active" && <p>{stateLabel(node.status)}</p>}
                      {node.metricLabel && node.metricLabel !== "—" && (node.metricLabel.startsWith("pH ") ||
                        (!node.capacity && node.tempC == null && node.flowLph == null)) && <p>{node.metricLabel}</p>}

                      {node.tempC != null && (
                        <p className="text-[#526f79]">
                          Nhiệt độ · {node.tempC} °C
                        </p>
                      )}

                      {node.flowLph != null && (
                        <p className="text-[#526f79]">
                          Lưu lượng · {node.flowLph} L/h
                        </p>
                      )}
                    </div>

                    {canManage && diagram.controllerDeviceId && <div className="mt-3 grid grid-cols-2 gap-2 border-t border-[#dcebe8] pt-3">
                      {[["bottom", "Phao đáy"], ["top", "Phao mặt"]].map(([position, label]) => <label key={position} className="min-w-0 text-xs font-medium text-[#526f79]">
                        {label}
                        <select className={field + " mt-1"} disabled={busy || !activeBoard}
                          value={wiringFloats[node.id]?.[position] ?? ""}
                          onChange={event => setWiringFloats(current => ({ ...current, [node.id]: {
                            ...current[node.id], [position]: event.target.value,
                          } }))}>
                          <option value="">Chưa gán</option>
                          {(activeBoard?.inputs ?? []).filter(port => !inputIds.includes(port.id) || wiringFloats[node.id]?.[position] === port.id)
                            .map(port => <option key={port.id} value={port.id}>Phao {port.channel} · {port.code}</option>)}
                        </select>
                      </label>)}
                    </div>}
                    <EquipmentList node={node} busy={busy}
                      onEdit={canManage ? (parent, item) => openEditor("equipment", parent, item) : null}
                      onDelete={deleteEquipment}
                      renderWiring={canManage && diagram.controllerDeviceId ? item => !["INLET_VALVE", "DRAIN_VALVE", "VALVE"].includes(item.type) && <label className="mt-2 block text-xs font-medium text-[#526f79]">
                        Kênh SSR điều khiển
                        <select className={field + " mt-1"} disabled={busy || !activeBoard || !item.catalogItemId}
                          value={wiringOutputs[item.id] ?? ""}
                          onChange={event => setWiringOutputs(current => ({ ...current, [item.id]: event.target.value }))}>
                          <option value="">Chưa gán SSR</option>
                          {(activeBoard?.outputs ?? []).filter(port => !outputIds.includes(port.id) || wiringOutputs[item.id] === port.id)
                            .map(port => <option key={port.id} value={port.id}>SSR {port.channel} · {port.code}</option>)}
                        </select>
                      </label> : null} />

                    {/* Existing relay bindings are read-only for farm administrators. */}
                    {(!canManage || node.relayDeviceId) && <div className="mt-4 border-t border-[#dcebe8] pt-4">
                      <h4 className="mb-2 flex items-center gap-2 text-sm font-medium">
                        <Cable size={15} />
                        Cấu hình rơ-le
                      </h4>

                      <div className="space-y-1 text-xs text-[#526f79]">
                        <p>
                          Bộ điều khiển ·{" "}
                          {node.relayDeviceId ? (relayControllers.find(device => device.id === node.relayDeviceId)?.deviceCode || "Đã gán bộ điều khiển") : "—"}
                        </p>
                        <p>
                          Kênh ·{" "}
                          {displayValue(node.relayChannel)}
                        </p>
                        <p>
                          {node.hasRelay ? "Đã gán rơ-le" : "Chưa gán rơ-le"}
                        </p>
                        <p>Cổng · {displayValue(node.portCode)} · {node.portPresent === true ? "Đã nhận diện" : node.portPresent === false ? "Chưa có cổng" : "Chưa có dữ liệu"}</p>
                        <p>Nghiệm thu · {stateLabel(node.commissioningStatus)}</p>
                        <p>
                          Chế độ ·{" "}
                          {stateLabel(node.controlMode)}
                        </p>
                        <p>
                          Thiết bị báo ·{" "}
                          {node.isOn == null
                            ? "Chưa xác định"
                            : node.isOn
                              ? "Đang bật"
                              : "Đang tắt"}
                        </p>
                      </div>

                      {!canManage && <div className="mt-3 flex flex-wrap gap-2">
                        <button
                          type="button"
                          className={button}
                          disabled={busy}
                          onClick={() => openRelayEditor(node)}
                        >
                          <Cable size={15} />
                          Cấu hình
                        </button>

                        {node.hasRelay && (
                          <button
                            type="button"
                            className={`${button} text-red-400`}
                            disabled={busy}
                            onClick={() =>
                              removeRelayAssignment(node)
                            }
                          >
                            <Unplug size={15} />
                            Bỏ gán
                          </button>
                        )}
                      </div>}
                    </div>}

                    {/* DEVICE COMMANDS */}
                    {!canManage && node.hasRelay && (
                      <div className="mt-4 border-t border-[#dcebe8] pt-4">
                        <h4 className="mb-3 flex items-center gap-2 text-sm font-medium">
                          <Power size={15} />
                          Điều khiển thiết bị
                        </h4>

                        <div className="flex flex-wrap gap-2">
                          {["on", "off", "auto"].map((command) => (
                            <button
                              key={command}
                              type="button"
                              className={button}
                              disabled={busy || diagram?.hardwareControlDisabled !== false || node.portPresent !== true || (command !== "off" && node.commissioningStatus !== "Verified")}
                              onClick={() =>
                                sendCommand(node, command)
                              }
                            >
                              {commands[command]}
                            </button>
                          ))}
                        </div>

                        <p className="mt-2 text-xs text-amber-300">
                          {diagram?.hardwareControlDisabled !== false ? "Điều khiển phần cứng đang bị khóa. Bạn chỉ có thể xem trạng thái." : "Lệnh có thể tác động đến thiết bị thật. Để bật hoặc chuyển sang chế độ tự động, cổng phải được nhận diện và đã nghiệm thu."}
                        </p>
                      </div>
                    )}

                    {canManage && <div className="mt-auto pt-4">
                      {node.hasRelay && !node.relayDeviceId && <p className="mb-2 text-xs leading-5 text-[#795316]">
                        Cấu hình cũ có đánh dấu rơ-le dù chưa gán bộ điều khiển. Bạn vẫn có thể thêm thiết bị, nhưng chưa thể xóa thành phần này.
                      </p>}
                      <button
                        type="button"
                        className="inline-flex items-center gap-2 text-xs text-red-700 disabled:opacity-40"
                        disabled={busy || node.hasRelay || !!node.relayDeviceId || !!node.controllerPortId}
                        title={node.hasRelay ? "Hãy nhờ quản trị viên hệ thống ngắt liên kết rơ-le an toàn trước khi xóa." : undefined}
                        onClick={() => deleteNode(node)}
                      >
                        <Trash2 size={14} />
                        Xóa thành phần
                      </button>
                    </div>}
                  </article>
                ))}
              </div>
            )}
          </section>

          {/* RELAY EDITOR */}
          {editingRelayNode && (
            <section className={`${panel} space-y-5`}>
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="flex items-center gap-2 text-lg font-semibold text-[#147e75]">
                    <Cable size={20} />
                    Gán rơ-le
                  </h2>

                  <p className="mt-1 text-sm text-[#526f79]">
                    {nodeName(editingRelayNode)}
                  </p>
                </div>

                <button
                  type="button"
                  className={button}
                  disabled={busy}
                  aria-label="Đóng cấu hình rơ-le"
                  onClick={() => setEditingRelayNode(null)}
                >
                  <X size={17} />
                </button>
              </div>

              <form
                onSubmit={saveRelayAssignment}
                className="space-y-4"
              >
                <label className="block space-y-2 text-sm">
                  <span>Bộ điều khiển của khu</span>
                  <select className={field} value={relayForm.relayDeviceId}
                    onChange={event => changeRelay("relayDeviceId", event.target.value)}>
                    <option value="">Chọn bộ điều khiển</option>
                    {relayForm.relayDeviceId && !relayControllers.some(device => device.id === relayForm.relayDeviceId) && (
                      <option value={relayForm.relayDeviceId}>Bộ điều khiển đang được gán</option>
                    )}
                    {relayControllers.map(device => (
                      <option key={device.id} value={device.id}>
                        {[device.name, device.deviceCode].filter(Boolean).join(" · ")}
                      </option>
                    ))}
                  </select>
                  {relayControllersError && <p role="alert">{relayControllersError}</p>}
                </label>

                <label className="block space-y-2 text-sm">
                  <span>Kênh rơ-le bán dẫn (SSR)</span>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    required
                    className={field}
                    value={relayForm.relayChannel}
                    onChange={(event) =>
                      changeRelay(
                        "relayChannel",
                        event.target.value
                      )
                    }
                  />
                </label>

                <label className="block space-y-2 text-sm">
                  <span>Thông số mặc định dạng JSON (tùy chọn)</span>

                  <textarea
                    rows={5}
                    className={`${field} font-mono`}
                    value={relayForm.paramDefaultsJson}
                    placeholder="Đối tượng JSON từ cấu hình máy chủ"
                    onChange={(event) =>
                      changeRelay(
                        "paramDefaultsJson",
                        event.target.value
                      )
                    }
                  />
                </label>

                <div className="flex items-start gap-2 rounded-lg border border-amber-500/25 bg-amber-500/5 p-3 text-xs text-amber-200">
                  <AlertTriangle size={17} className="shrink-0" />
                  <span>
                    Cập nhật rơ-le có thể thay đổi trạng thái lưu trên máy chủ.
                    Hãy kiểm tra trực tiếp để biết thiết bị đang bật hay tắt.
                  </span>
                </div>

                <div className="flex flex-wrap gap-3">
                  <button
                    type="submit"
                    className={primaryButton}
                    disabled={busy}
                  >
                    <Save size={16} />
                    Lưu cấu hình
                  </button>

                  <button
                    type="button"
                    className={button}
                    disabled={busy}
                    onClick={() => setEditingRelayNode(null)}
                  >
                    Hủy
                  </button>
                </div>
              </form>
            </section>
          )}

          {nodes.length > 0 && <div className="grid items-start gap-5 xl:grid-cols-2">
          <section className={panel}>
            <h2 className="mb-4 text-lg font-semibold">
              Kết nối đường nước
            </h2>

            {flows.length === 0 ? (
              <p className="text-sm text-[#526f79]">
                Chưa có kết nối.
              </p>
            ) : (
              <div className="space-y-3">
                {flows.map((flow) => {
                  const from = nodes.find(
                    (node) =>
                      node.id === flow.fromComponentId
                  );

                  const to = nodes.find(
                    (node) =>
                      node.id === flow.toComponentId
                  );

                  return (
                    <div
                      key={flow.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#dcebe8] p-3 text-sm"
                    >
                      <div>
                        <span>
                          {nodeName(from)}
                        </span>

                        <span className="mx-3 text-[#147e75]">
                          →
                        </span>

                        <span>
                          {nodeName(to)}
                        </span>
                      </div>

                      {canManage && <button
                        type="button"
                        className="inline-flex items-center gap-1 text-red-700 disabled:opacity-40"
                        disabled={busy}
                        onClick={() => deleteFlow(flow)}
                      >
                        <Trash2 size={15} />
                        Xóa
                      </button>}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

            {canManage && <form
              onSubmit={addFlow}
              className={`${panel} space-y-4`}
            >
              <h2 className="text-lg font-semibold">
                Thêm đường nước
              </h2>

              <label className="block space-y-2 text-sm">
                <span>Điểm đầu</span>

                <select
                  className={field}
                  required
                  value={flowForm.fromComponentId}
                  onChange={(event) =>
                    setFlowForm((current) => ({
                      ...current,
                      fromComponentId: event.target.value,
                    }))
                  }
                >
                  <option value="">Chọn điểm đầu</option>

                  {orderedNodes.map((node) => (
                    <option key={node.id} value={node.id}>
                      {nodeName(node)}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-2 text-sm">
                <span>Điểm cuối</span>

                <select
                  className={field}
                  required
                  value={flowForm.toComponentId}
                  onChange={(event) =>
                    setFlowForm((current) => ({
                      ...current,
                      toComponentId: event.target.value,
                    }))
                  }
                >
                  <option value="">Chọn điểm cuối</option>

                  {orderedNodes.map((node) => (
                    <option key={node.id} value={node.id}>
                      {nodeName(node)}
                    </option>
                  ))}
                </select>
              </label>

              <button
                type="submit"
                className={primaryButton}
                disabled={busy || nodes.length < 2}
              >
                <Plus size={16} />
                Thêm kết nối
              </button>
            </form>}
          </div>}
        </>
      )}
    </section>
  );
}

Circulation.propTypes = {
  areaId: PropTypes.string.isRequired,
  canManage: PropTypes.bool.isRequired,
};
