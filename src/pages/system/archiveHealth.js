export function archiveWarnings(status, now) {
  const warnings = [];
  if (!status?.lastReportAt) return warnings;
  const age = date => now - Date.parse(date);
  if (age(status.lastReportAt) > 5 * 60000)
    warnings.push("Số liệu Kiosk đã cũ hơn 5 phút. Kiểm tra kết nối.");
  if (status.localFreeBytes != null && status.localFreeBytes < 2 * status.maxFileMiB * 1048576)
    warnings.push("Ổ đĩa còn ít hơn dung lượng của hai file tối đa.");
  if (status.queuedSamples > 0 && age(status.oldestSampleAt) > (status.intervalMinutes + 30) * 60000)
    warnings.push("Mẫu chờ quá chu kỳ đóng gói hơn 30 phút. Kiểm tra hàng đợi đồng bộ.");
  return warnings;
}
