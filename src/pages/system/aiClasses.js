// 2026-12-01 13:57 (+07): lớp nhận diện mà hệ thống hiểu; lớp khác đã khai ở dịch vụ nào đó vẫn được liệt kê.
const KNOWN = {
  premolt: "Sắp lột",
  molting: "Đang lột",
  softshell: "Vỏ mềm sau lột",
  empty: "Không phát hiện cua",
};

export function classOptions(configured = []) {
  return [...new Set([...Object.keys(KNOWN), ...configured])];
}

export function classLabel(name) {
  return KNOWN[name] ? KNOWN[name] + " (" + name + ")" : name;
}
