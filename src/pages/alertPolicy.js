export function canReceive(role, alert) {
  return role === "FarmAdministrator" && alert.status === "Active" && alert.incidentType !== "crab_molting"
    && !alert.requiresSourceVerification && alert.canAcknowledge !== false;
}
export const labels = {
 Active:"Mới", Acknowledged:"Đã tiếp nhận", InProgress:"Đang xử lý",
 Resolved:"Đã xử lý", Recovered:"Đã phục hồi",
 Warning:"Cảnh báo", Critical:"Nghiêm trọng", Info:"Thông tin"
};
