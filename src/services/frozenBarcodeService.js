import fetchAPI from "./api";

function unwrap(response, fallback) {
  if (response?.success !== true || response.data == null) {
    throw new Error(response?.message || fallback);
  }
  return response.data;
}

// Staff: tra cứu lô FL-...
export async function findFrozenLotByBarcode(barcode) {
  const response = await fetchAPI(
    `/frozen-lots/barcode/${encodeURIComponent(barcode)}`,
  );
  return unwrap(response, "Không tìm thấy lô cấp đông.");
}

// Lập phiếu sau khi Staff bấm xác nhận.
// fetchAPI tự đính kèm token của tài khoản đang đăng nhập.
export async function createOutboundRequest(lot) {
  const response = await fetchAPI("/frozen-storage-transactions", {
    method: "POST",
    body: JSON.stringify({
      frozenLotId: lot.id,
      type: "Outbound",
      requestedQuantity: Number(lot.quantity),
      requestedWeightKg: Number(lot.weightKg),
      notes: "Xuất kho từ thao tác quét barcode lô",
    }),
  });
  return unwrap(response, "Không tạo được phiếu xuất kho.");
}

// Khách: tra cứu FC-... không gửi token.
export async function findPublicFrozenCrab(barcode) {
  const response = await fetchAPI(
    `/public/frozen-crabs/barcode/${encodeURIComponent(barcode)}`,
    {},
    { skipAuth: true },
  );
  return unwrap(response, "Không tìm thấy thông tin truy xuất.");
}