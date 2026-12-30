import fetchAPI from "./api";

function unwrapList(response) {
  const data = response?.data ?? response;
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.items)) return data.items;
  return [];
}

function unwrapData(response) {
  return response?.data ?? response ?? null;
}

function sensorPath(id, suffix = "") {
  return `/sensors/${encodeURIComponent(id)}${suffix ? "/" + suffix : ""}`;
}
async function sensorRequest(path, {params = {}, method = "GET", body, signal} = {}) {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([k,v]) => {if(v !== "" && v != null) query.set(k, String(v));});
  const response = await fetchAPI(path + (query.size ? "?" + query : ""), {method, signal, ...(body === undefined ? {} : {body:JSON.stringify(body)})});
  return unwrapData(response);
}
async function sensorList(path, options) {
  const data = await sensorRequest(path, options);
  if(!Array.isArray(data)) throw new Error("API Sensor trả dữ liệu không đúng định dạng.");
  return data;
}

const monitoringPath="/system/device-monitoring";
const systemAdminService = {
  getKioskArchivePolicy(id, signal) {
    return sensorRequest("/kiosk-archives/policies/" + encodeURIComponent(id), { signal });
  },
  saveKioskArchivePolicy(id, body) {
    return sensorRequest("/kiosk-archives/policies/" + encodeURIComponent(id), { method: "PUT", body });
  },
  requestKioskArchiveTest(id) {
    return sensorRequest("/kiosk-archives/policies/" + encodeURIComponent(id) + "/test-file", { method: "POST" });
  },
  getKioskArchiveFiles(params, signal) {
    return sensorRequest("/kiosk-archives/files", { params, signal });
  },
  previewKioskArchiveFile(id, params, signal) {
    return sensorRequest("/kiosk-archives/files/" + encodeURIComponent(id) + "/preview", { params, signal });
  },
  downloadKioskArchiveFile(id, backup = false) {
    return fetchAPI("/kiosk-archives/files/" + encodeURIComponent(id) + (backup ? "/backup" : "/download"), {},
      { responseType: "blob", maxBytes: 32 * 1024 * 1024 });
  },
  retryKioskArchiveBackup(id) {
    return sensorRequest("/kiosk-archives/files/" + encodeURIComponent(id) + "/backup/retry", { method: "POST" });
  },
  restoreKioskArchiveBackup(id) {
    return sensorRequest("/kiosk-archives/files/" + encodeURIComponent(id) + "/backup/restore", { method: "POST" });
  },
  async getMediaStorageSummary(signal) {
    const data = await sensorRequest("/system/media-storage/summary", {signal});
    if (!data || !Array.isArray(data.groups) || !Number.isFinite(data.totalBytes) ||
        !Number.isFinite(data.totalFiles) || data.source !== "database_metadata")
      throw new Error("API thống kê media trả dữ liệu không đúng định dạng.");
    return data;
  },
  getMonitoringHealth(signal){return sensorRequest(monitoringPath+"/health",{signal});},
  getMonitoringTopology(params,signal){return sensorRequest(monitoringPath+"/topology",{params,signal});},
  getMonitoringDiagnostics(type,id,signal){return sensorRequest(monitoringPath+"/"+encodeURIComponent(type)+"/"+encodeURIComponent(id)+"/diagnostics",{signal});},
  getMonitoringHealthHistory(type,id,params,signal){return sensorRequest(monitoringPath+"/"+encodeURIComponent(type)+"/"+encodeURIComponent(id)+"/health-history",{params,signal});},
  resetMonitoringPolicy(type,id,expectedVersion){return sensorRequest(monitoringPath+"/policies/"+encodeURIComponent(type)+"/"+encodeURIComponent(id),{method:"DELETE",params:{expectedVersion}});},
  exportMonitoringHistory(params){const query=new URLSearchParams();Object.entries(params).forEach(([k,v])=>{if(v!==""&&v!=null)query.set(k,String(v));});return fetchAPI(monitoringPath+"/export?"+query,{}, {responseType:"csv",maxBytes:20*1024*1024});},
  getMonitoringSummary(params,signal){return sensorRequest(monitoringPath+"/summary",{params,signal});},
  getMonitoringDevices(params,signal){return sensorRequest(monitoringPath+"/devices",{params,signal});},
  getMonitoringAreas(signal){return sensorRequest(monitoringPath+"/areas",{signal});},
  getMonitoringDetail(type,id,signal){return sensorRequest(monitoringPath+"/"+encodeURIComponent(type)+"/"+encodeURIComponent(id),{signal});},
  getMonitoringHistory(type,id,params,signal){return sensorRequest(monitoringPath+"/"+encodeURIComponent(type)+"/"+encodeURIComponent(id)+"/history",{params,signal});},
  getMonitoringTrends(params,signal){return sensorRequest(monitoringPath+"/trends",{params,signal});},
  getMonitoringAvailability(type,id,params,signal){return sensorRequest(monitoringPath+"/"+encodeURIComponent(type)+"/"+encodeURIComponent(id)+"/availability",{params,signal});},
  getMonitoringPolicies(signal){return sensorRequest(monitoringPath+"/policies",{signal});},
  saveMonitoringPolicy(type,id,body){return sensorRequest(monitoringPath+"/policies/"+encodeURIComponent(type)+"/"+encodeURIComponent(id),{method:"PUT",body});},
  getMonitoringAlertDetail(id,signal){return sensorRequest(monitoringPath+"/alerts/"+encodeURIComponent(id),{signal});},
  processMonitoringAlert(id,note){return sensorRequest(monitoringPath+"/alerts/"+encodeURIComponent(id)+"/process",{method:"POST",body:{note}});},
  noteMonitoringAlert(id,note){return sensorRequest(monitoringPath+"/alerts/"+encodeURIComponent(id)+"/notes",{method:"POST",body:{note}});},
  closeMonitoringAlert(id,note){return sensorRequest(monitoringPath+"/alerts/"+encodeURIComponent(id)+"/close",{method:"POST",body:{note}});},
  getMonitoringMaintenance(type,id,signal){return sensorRequest(monitoringPath+"/"+encodeURIComponent(type)+"/"+encodeURIComponent(id)+"/maintenance",{signal});},
  createMonitoringMaintenance(type,id,body){return sensorRequest(monitoringPath+"/"+encodeURIComponent(type)+"/"+encodeURIComponent(id)+"/maintenance",{method:"POST",body});},
  cancelMonitoringMaintenance(id){return sensorRequest(monitoringPath+"/maintenance/"+encodeURIComponent(id)+"/cancel",{method:"POST"});},
  getMonitoringAlerts(params,signal){return sensorRequest(monitoringPath+"/alerts",{params,signal});},
  acknowledgeMonitoringAlert(id){return sensorRequest(monitoringPath+"/alerts/"+encodeURIComponent(id)+"/acknowledge",{method:"POST"});},
  getKiosks(areaId, signal) { return sensorList("/kiosks", {params:{farmingAreaId:areaId},signal}); },
  getEdgeControllers(areaId, signal) { return sensorList("/kiosks/controllers", {params:{farmingAreaId:areaId},signal}); },
  createKiosk(body) { return sensorRequest("/kiosks",{method:"POST",body}); },
  issueKioskCode(id) { return sensorRequest("/kiosks/"+encodeURIComponent(id)+"/provisioning-codes",{method:"POST"}); },
  revokeKiosk(id) { return sensorRequest("/kiosks/"+encodeURIComponent(id)+"/revoke",{method:"POST"}); },
  deleteKiosk(id) { return sensorRequest("/kiosks/"+encodeURIComponent(id),{method:"DELETE"}); },
  renameKiosk(id, name) { return sensorRequest("/kiosks/"+encodeURIComponent(id)+"/name",{method:"PUT",body:{name}}); },
  reactivateKiosk(id) { return sensorRequest("/kiosks/"+encodeURIComponent(id)+"/reactivate",{method:"POST"}); },
  approveEdgeController(id) { return sensorRequest("/controllers/"+encodeURIComponent(id)+"/approve",{method:"POST"}); },
  rejectEdgeController(id) { return sensorRequest("/controllers/"+encodeURIComponent(id)+"/reject",{method:"POST"}); },
  issueRailBindingTicket(id) {
    return sensorRequest("/controllers/"+encodeURIComponent(id)+"/rail-binding-ticket",{method:"POST"});
  },
  issueDeviceBindingTicket(id) {
    return sensorRequest("/controllers/"+encodeURIComponent(id)+"/device-binding-ticket",{method:"POST"});
  },
  issueAutomaticRailTicket(kioskId) {
    return sensorRequest("/kiosks/"+encodeURIComponent(kioskId)+"/rail-registration-ticket",{method:"POST"});
  },
  changeControllerKiosk(id, kioskId, expectedKioskId) {
    return sensorRequest("/controllers/"+encodeURIComponent(id)+"/kiosk",{method:"PUT",body:{kioskId,expectedKioskId}});
  },
  getSensorRasLocations(signal) { return sensorList("/sensors/ras-locations",{signal}); },
  cancelSensorTest(id,testId) { return sensorRequest(sensorPath(id,"tests/"+encodeURIComponent(testId)+"/cancel"),{method:"POST"}); },
  resetSensorConfiguration(id,expectedVersion) { return sensorRequest(sensorPath(id,"configuration/reset"),{method:"POST",params:{expectedVersion}}); },
  acknowledgeSensorAlert(id,alertId) { return sensorRequest(sensorPath(id,"events/"+encodeURIComponent(alertId)+"/acknowledge"),{method:"POST"}); },
  getSensorInventory(params,signal) { return sensorList("/sensors/inventory",{params,signal}); },
  getSensorInventoryDetail(id,signal) { return sensorRequest(sensorPath(id,"inventory"),{signal}); },
  getSensorSummary(signal) { return sensorRequest("/sensors/summary",{signal}); },
  getSensorTypes(signal) { return sensorList("/sensors/types",{signal}); },
  getDiscoveredSensors(deviceId,signal) { return sensorList("/sensors/discovered",{params:{deviceId},signal}); },
  getSensor(id,signal) { return sensorRequest(sensorPath(id),{signal}); },
  registerSensorFromPort(body) { return sensorRequest("/sensors/register-from-port",{method:"POST",body}); },
  bindSensor(id,body) { return sensorRequest(sensorPath(id,"binding"),{method:"PUT",body}); },
  enableSensor(id) { return sensorRequest(sensorPath(id,"enable"),{method:"POST"}); },
  disableSensor(id) { return sensorRequest(sensorPath(id,"disable"),{method:"POST"}); },
  getSensorHealth(id,signal) { return sensorRequest(sensorPath(id,"health"),{signal}); },
  getSensorMeasurements(id,params,signal) { return sensorRequest(sensorPath(id,"measurements"),{params,signal}); },
  getSensorStatistics(id,params,signal) { return sensorRequest(sensorPath(id,"statistics"),{params,signal}); },
  getSensorChart(id,params,signal) { return sensorRequest(sensorPath(id,"chart"),{params,signal}); },
  getSensorEvents(id,signal) { return sensorRequest(sensorPath(id,"events"),{signal}); },
  getSensorConfiguration(id,signal) { return sensorRequest(sensorPath(id,"configuration"),{signal}); },
  saveSensorConfiguration(id,body) { return sensorRequest(sensorPath(id,"configuration"),{method:"PUT",body}); },
  getSensorCalibrations(id,signal) { return sensorList(sensorPath(id,"calibrations"),{signal}); },
  recordSensorCalibration(id,body) { return sensorRequest(sensorPath(id,"calibrations"),{method:"POST",body}); },
  requestSensorTest(id) { return sensorRequest(sensorPath(id,"test"),{method:"POST"}); },
  getSensorTests(id,signal) { return sensorList(sensorPath(id,"tests"),{signal}); },
  getSensorTest(id,testId,signal) { return sensorRequest(sensorPath(id,"tests/"+encodeURIComponent(testId)),{signal}); },

  async getCameras() { return unwrapList(await fetchAPI("/cameras")); },
  async getCamera(id) { return unwrapData(await fetchAPI(`/cameras/${id}`)); },
  async createCamera(body) { return unwrapData(await fetchAPI("/cameras", { method: "POST", body: JSON.stringify(body) })); },
  async updateCamera(id, body) { return unwrapData(await fetchAPI(`/cameras/${id}`, { method: "PUT", body: JSON.stringify(body) })); },
  async deleteCamera(id) { return unwrapData(await fetchAPI(`/cameras/${id}`, { method: "DELETE" })); },
  async disableCamera(id) { return unwrapData(await fetchAPI(`/cameras/${id}/disable`, { method: "POST" })); },
  async getCameraHealth(id) { return unwrapData(await fetchAPI(`/cameras/${id}/health`)); },
  async getCameraEvents(id) { return unwrapList(await fetchAPI(`/cameras/${id}/events`)); },
  async getCameraCapabilities(id) { return unwrapData(await fetchAPI(`/cameras/${id}/capabilities`)); },
  async testCamera(id) { return unwrapData(await fetchAPI(`/cameras/${id}/test-connection`, { method: "POST" })); },

  async getDeviceLocations() {
    return unwrapList(await fetchAPI("/system/device-locations"));
  },

  async enableCamera(id) {
    return unwrapData(await fetchAPI(`/cameras/${id}/enable`, { method: "POST" }));
  },

  async getDevices(signal) {
    const data = unwrapData(await fetchAPI("/devices", { signal }));
    if (Array.isArray(data)) return data;
    if (Array.isArray(data?.items)) return data.items;
    throw new Error("API thiết bị trả dữ liệu không đúng định dạng.");
  },

  async getControllerPorts(id, signal) {
    const data = unwrapData(await fetchAPI(`/iot/controllers/${encodeURIComponent(id)}/ports`, { signal }));
    if (!data || !Array.isArray(data.ports) || !Array.isArray(data.equipment) || !Array.isArray(data.sensors))
      throw new Error("API danh mục Controller trả dữ liệu không đúng định dạng.");
    return data;
  },

  async saveControllerCommissioning(deviceId, portId, body) {
    return unwrapData(await fetchAPI(`/iot/controllers/${encodeURIComponent(deviceId)}/ports/${encodeURIComponent(portId)}/commissioning`, {
      method: "PUT", body: JSON.stringify(body),
    }));
  },

  async getControllerEventHistory(id, {kind,page=1,pageSize=25,from,to}={},signal) {
    const data=await sensorRequest("/iot/controllers/"+encodeURIComponent(id)+"/history",{params:{kind,page,pageSize,from,to},signal});
    if(!data||!Array.isArray(data.items)||!Number.isFinite(data.totalCount)) throw new Error("API lịch sử phần cứng trả dữ liệu không đúng định dạng.");
    return data;
  },
  getControllerAlerts(id,signal) { return sensorList("/iot/controllers/"+encodeURIComponent(id)+"/alerts",{signal}); },
  acknowledgeControllerAlert(id,alertId) { return sensorRequest("/iot/controllers/"+encodeURIComponent(id)+"/alerts/"+encodeURIComponent(alertId)+"/acknowledge",{method:"POST"}); },
  async getControllerCommandHistory(id, { page = 1, pageSize = 25, status = "", from = "", to = "", channel = "" } = {}, signal) {
    const query = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
    for (const [key,value] of Object.entries({status,from,to,channel})) if(value) query.set(key,value);
    const data = unwrapData(await fetchAPI(`/edge/commands/history/${encodeURIComponent(id)}?${query}`, { signal }));
    if (!data || !Array.isArray(data.items) || !Number.isFinite(data.totalCount))
      throw new Error("API lịch sử lệnh trả dữ liệu không đúng định dạng.");
    return data;
  },

  async enqueueControllerCommand(deviceCode, channel, command) {
    return unwrapData(await fetchAPI("/edge/commands", {
      method: "POST",
      body: JSON.stringify({ deviceCode, channel: String(channel), command }),
    }));
  },

  async getControllerRasDiagram(areaId, signal) {
    const data = unwrapData(await fetchAPI(`/areas/${encodeURIComponent(areaId)}/ras-flow`, { signal }));
    if (!data || !Array.isArray(data.nodes)) throw new Error("Không tải được danh mục RAS.");
    return data;
  },

  async updateControllerRelay(areaId, nodeId, body) {
    return unwrapData(await fetchAPI(`/areas/${encodeURIComponent(areaId)}/ras-flow/nodes/${encodeURIComponent(nodeId)}/relay`, {
      method: "PUT", body: JSON.stringify(body),
    }));
  },

  async getDevice(id) {
    return unwrapData(await fetchAPI(`/devices/${id}`));
  },

  async createDevice(body) {
    return unwrapData(
      await fetchAPI("/devices", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    );
  },

  async deleteDevice(id) {
    return unwrapData(await fetchAPI(`/devices/${id}`, { method: "DELETE" }));
  },

  async updateDevice(id, body) {
    return unwrapData(
      await fetchAPI(`/devices/${id}`, {
        method: "PUT",
        body: JSON.stringify(body),
      }),
    );
  },

  async createSensor(body) {
    return unwrapData(
      await fetchAPI("/sensors", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    );
  },

  async updateSensor(id, body) {
    return unwrapData(
      await fetchAPI(`/sensors/${id}`, {
        method: "PUT",
        body: JSON.stringify(body),
      }),
    );
  },

  async deleteSensor(id) {
    return unwrapData(await fetchAPI(`/sensors/${id}`, { method: "DELETE" }));
  },

  async getSensors() {
    return unwrapList(await fetchAPI("/sensors"));
  },

  async getAlerts(activeOnly = false) {
    return unwrapList(await fetchAPI(`/system/alerts?activeOnly=${activeOnly}`));
  },

  async getAlertCount() {
    return unwrapData(await fetchAPI("/alerts/unread/count"));
  },

  async getDetections() {
    return unwrapList(await fetchAPI("/ai/detections?take=100"));
  },

  async getMedia() {
    return unwrapList(await fetchAPI("/media"));
  },

  async getBackups() {
    return unwrapList(await fetchAPI("/admin/db/backups"));
  },

  async createBackup() {
    return unwrapData(
      await fetchAPI("/admin/db/backup", {
        method: "POST",
      }),
    );
  },

  async restoreBackup(fileName) {
    return unwrapData(
      await fetchAPI(
        `/admin/db/backups/${encodeURIComponent(fileName)}/restore?confirm=RESTORE`,
        { method: "POST" },
      ),
    );
  },

  async getHealth() {
    return unwrapData(await fetchAPI("/system/health"));
  },

  async getServices() {
    return unwrapList(await fetchAPI("/system/services"));
  },

  async getMetrics() {
    return unwrapData(await fetchAPI("/system/metrics"));
  },

  async getVersions() {
    return unwrapList(await fetchAPI("/system/versions"));
  },

  async getLogs(params = {}) {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value) query.set(key, value);
    });
    const suffix = query.toString() ? `?${query}` : "";
    return unwrapList(await fetchAPI(`/system/logs${suffix}`));
  },

  async restartDevice(id) {
    return unwrapData(await fetchAPI(`/devices/${id}/restart`, { method: "POST" }));
  },

  async updateFirmware(id, firmwareVersion) {
    return unwrapData(
      await fetchAPI(`/devices/${id}/firmware`, {
        method: "POST",
        body: JSON.stringify({ firmwareVersion }),
      }),
    );
  },

  async disableDevice(id) {
    return unwrapData(await fetchAPI(`/devices/${id}/disable`, { method: "POST" }));
  },

  async getDiagnostics(id, signal) {
    return unwrapData(await fetchAPI(`/devices/${encodeURIComponent(id)}/diagnostics`, { signal }));
  },

  async testConnection(id) {
    return unwrapData(await fetchAPI(`/devices/${id}/test-connection`, { method: "POST" }));
  },

  async getDeviceLogs(id, signal) {
    const data = unwrapData(await fetchAPI(`/devices/${encodeURIComponent(id)}/logs`, { signal }));
    if (!Array.isArray(data)) throw new Error("API nhật ký thiết bị trả dữ liệu không đúng định dạng.");
    return data;
  },

  getCameraSchedules(params={},signal) { return sensorRequest("/camera-schedules",{params,signal}); },
  getCameraScheduleSummary(signal) { return sensorRequest("/camera-schedules/summary",{signal}); },
  getCameraSchedule(id,signal) { return sensorRequest("/camera-schedules/"+encodeURIComponent(id),{signal}); },
  validateCameraSchedule(body,id) { return sensorRequest("/camera-schedules/validate",{method:"POST",params:{scheduleId:id},body}); },
  createCameraSchedule(body) { return sensorRequest("/camera-schedules",{method:"POST",body}); },
  updateCameraSchedule(id,body) { return sensorRequest("/camera-schedules/"+encodeURIComponent(id),{method:"PUT",body}); },
  setCameraScheduleStatus(id,body) { return sensorRequest("/camera-schedules/"+encodeURIComponent(id)+"/status",{method:"PATCH",body}); },
  deleteCameraSchedule(id,expectedVersion) { return sensorRequest("/camera-schedules/"+encodeURIComponent(id),{method:"DELETE",params:{expectedVersion}}); },
  duplicateCameraSchedule(id,body) { return sensorRequest("/camera-schedules/"+encodeURIComponent(id)+"/duplicate",{method:"POST",body}); },
  getCameraScheduleExecutions(id,params={},signal) { return sensorRequest("/camera-schedules/"+encodeURIComponent(id)+"/executions",{params,signal}); },
  getRecordingAgents(signal) { return sensorRequest("/cameras/recording-agents",{signal}); },
  assignRecordingAgent(id,body) { return sensorRequest("/cameras/recording-agents/"+encodeURIComponent(id),{method:"PUT",body}); },
  getRecordingStorage(params={},signal) { return sensorRequest("/cameras/recording-storage",{params,signal}); },
  getCameraScheduleRetention(id,signal) { return sensorRequest("/camera-schedules/"+encodeURIComponent(id)+"/retention",{signal}); },
  cleanupCameraSchedule(id,expectedVersion) { return sensorRequest("/camera-schedules/"+encodeURIComponent(id)+"/retention/cleanup",{method:"POST",params:{expectedVersion,confirm:true}}); },
  getCameraScheduleCalendar(params={},signal) { return sensorRequest("/camera-schedules/calendar",{params,signal}); },
  getCameraRecordingStatus(id,signal) { return sensorRequest("/cameras/"+encodeURIComponent(id)+"/recording-status",{signal}); },
  async getRecordingSchedules() {
    return unwrapList(await fetchAPI("/cameras/recording-schedules"));
  },

  async saveRecording(id, body) {
    return unwrapData(
      await fetchAPI(`/cameras/${id}/recording`, {
        method: "PUT",
        body: JSON.stringify(body),
      }),
    );
  },

  async getRecordingLibrary(params = {}, signal) {
    const query = new URLSearchParams();
    Object.entries({page:1,pageSize:25,...params}).forEach(([key,value])=>{
      if(value!==""&&value!=null)query.set(key,String(value));
    });
    const data=unwrapData(await fetchAPI(`/cameras/recordings?${query}`,{signal}));
    if(!data||!Array.isArray(data.items)||!Number.isFinite(data.totalCount))throw new Error("BE chưa trả dữ liệu phân trang. Kiểm tra phiên bản API.");
    return data;
  },
  async getRecordingDetail(id,signal){
    return unwrapData(await fetchAPI(`/cameras/recordings/${encodeURIComponent(id)}`,{signal}));
  },
  async getRecordingBlob(id,download,signal,maxBytes){
    return fetchAPI(`/cameras/recordings/${encodeURIComponent(id)}/${download?"download":"content"}`,{signal},{responseType:"blob",maxBytes});
  },
  async deleteRecording(id){
    return unwrapData(await fetchAPI(`/cameras/recordings/${encodeURIComponent(id)}?confirm=true`,{method:"DELETE"}));
  },

  async getRecordings(deviceId) {
    const suffix = deviceId ? `?deviceId=${deviceId}` : "";
    return unwrapList(await fetchAPI(`/cameras/recordings${suffix}`));
  },

  // 2026-12-04 14:10 (+07): BE kiểm tra dịch vụ AI cua lột (cấu hình, kết nối, sẵn sàng).
  async getMoltingServiceStatus(signal) {
    const data = await sensorRequest("/ai/molting-service/status", { signal });
    if (!data || typeof data !== "object" || typeof data.ready !== "boolean") throw new Error("API trạng thái AI cua lột không đúng định dạng.");
    return data;
  },

  // 2026-12-04 14:20 (+07): lưu địa chỉ + khóa dịch vụ AI cua lột từ trang FE (BE mã hóa khóa trong DB).
  async saveMoltingServiceSettings(body, signal) {
    const data = await sensorRequest("/ai/molting-service/settings", { method: "PUT", body, signal });
    if (!data || typeof data !== "object" || typeof data.ready !== "boolean") throw new Error("API lưu cấu hình AI cua lột không đúng định dạng.");
    return data;
  },

  // 2026-12-04 14:20 (+07): xóa cấu hình đã lưu; BE quay về biến môi trường trên VPS.
  async clearMoltingServiceSettings(signal) {
    const data = await sensorRequest("/ai/molting-service/settings", { method: "DELETE", signal });
    if (!data || typeof data !== "object" || typeof data.ready !== "boolean") throw new Error("API xóa cấu hình AI cua lột không đúng định dạng.");
    return data;
  },

  async detectMoltingImage(file, signal) {
    const form = new FormData();
    form.append("image", file);
    form.append("includeAnnotation", "true");
    const data = await unwrapData(await fetchAPI("/ai/molting-service/detect", { method: "POST", body: form, signal }));
    const result = data?.result ?? data;
    if (!result || typeof result.label !== "string") throw new Error("API thử ảnh AI cua lột không đúng định dạng.");
    return { result, annotationBase64: data?.annotationBase64 };
  },

  async getAiServices(signal) {
    const data = await sensorRequest("/ai/services", { signal });
    if (!Array.isArray(data)) throw new Error("API AI trả dữ liệu không đúng định dạng.");
    return data;
  },
  updateAiConfiguration(id, body) { return sensorRequest("/ai/services/" + encodeURIComponent(id) + "/configuration", {method:"PUT", body}); },
  getAiModels(id, signal) { return sensorRequest("/ai/services/" + encodeURIComponent(id) + "/models", {signal}); },
  registerAiModel(id, body) { return sensorRequest("/ai/services/" + encodeURIComponent(id) + "/models", {method:"POST",body}); },
  getAiCameras(id, signal) { return sensorRequest("/ai/services/" + encodeURIComponent(id) + "/cameras", {signal}); },
  assignAiCamera(id, deviceId) { return sensorRequest("/ai/services/" + encodeURIComponent(id) + "/cameras/" + encodeURIComponent(deviceId), {method:"PUT"}); },
  unassignAiCamera(id, deviceId) { return sensorRequest("/ai/services/" + encodeURIComponent(id) + "/cameras/" + encodeURIComponent(deviceId), {method:"DELETE"}); },
  getAiJobs(id, params, signal) { return sensorRequest("/ai/services/" + encodeURIComponent(id) + "/jobs", {params,signal}); },
  retryAiJob(id, jobId) { return sensorRequest("/ai/services/" + encodeURIComponent(id) + "/jobs/" + encodeURIComponent(jobId) + "/retry", {method:"POST"}); },
  getAiMetrics(id, signal) { return sensorRequest("/ai/services/" + encodeURIComponent(id) + "/metrics", {signal}); },
  getAiAudit(id, signal) { return sensorRequest("/ai/services/" + encodeURIComponent(id) + "/audit", {signal}); },

  async createAiService(body) {
    return unwrapData(
      await fetchAPI("/ai/services", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    );
  },

  async restartAi(id) {
    return unwrapData(await fetchAPI(`/ai/services/${id}/restart`, { method: "POST" }));
  },

  async stopAi(id) {
    return unwrapData(await fetchAPI(`/ai/services/${id}/stop`, { method: "POST" }));
  },

  async deployAi(id, version) {
    return unwrapData(
      await fetchAPI(`/ai/services/${id}/deploy`, {
        method: "POST",
        body: JSON.stringify({ version }),
      }),
    );
  },

  async rollbackAi(id) {
    return unwrapData(await fetchAPI(`/ai/services/${id}/rollback`, { method: "POST" }));
  },

  async getStorageCapacity() {
    return unwrapData(await fetchAPI("/storage/capacity"));
  },

  async getStorageUsage() {
    return unwrapList(await fetchAPI("/storage/usage"));
  },

  async getStorageHistory(days = 30) {
    return unwrapList(await fetchAPI(`/storage/usage-history?days=${days}`));
  },

  async getBackupSchedule() {
    return unwrapData(await fetchAPI("/admin/db/backup-schedule"));
  },

  async saveBackupSchedule(body) {
    return unwrapData(
      await fetchAPI("/admin/db/backup-schedule", {
        method: "PUT",
        body: JSON.stringify(body),
      }),
    );
  },

  async getSecurityOverview() {
    return unwrapData(await fetchAPI("/security/overview"));
  },

  async getSessions() {
    return unwrapList(await fetchAPI("/security/sessions"));
  },

  async terminateSession(userId) {
    return unwrapData(
      await fetchAPI(`/security/sessions/${userId}`, { method: "DELETE" }),
    );
  },

  async getApiKeys() {
    return unwrapList(await fetchAPI("/security/api-keys"));
  },

  async createApiKey(name) {
    return unwrapData(
      await fetchAPI("/security/api-keys", {
        method: "POST",
        body: JSON.stringify({ name }),
      }),
    );
  },

  async rotateApiKey(id) {
    return unwrapData(
      await fetchAPI(`/security/api-keys/${id}/rotate`, { method: "POST" }),
    );
  },

  async revokeApiKey(id) {
    return unwrapData(await fetchAPI(`/security/api-keys/${id}`, { method: "DELETE" }));
  },

  async getSecurityPolicy() {
    return unwrapData(await fetchAPI("/security/policies"));
  },

  async saveSecurityPolicy(body) {
    return unwrapData(
      await fetchAPI("/security/policies", {
        method: "PUT",
        body: JSON.stringify(body),
      }),
    );
  },

  async getAuditLogs() {
    return unwrapList(await fetchAPI("/security/audit-logs"));
  },
};

export default systemAdminService;
