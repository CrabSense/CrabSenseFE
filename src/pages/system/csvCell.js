// 2026-12-01 14:23 (+07): một ô CSV. Ô bắt đầu bằng ký tự công thức được thêm dấu nháy để Excel không chạy nó.
export const csvCell = (value) =>
  '"' + String(value ?? "").replace(/^[=+@\-\t\r]/, "'$&").replaceAll('"', '""') + '"';
