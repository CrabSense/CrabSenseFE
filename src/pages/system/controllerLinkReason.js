const REASONS={
 heartbeat_fresh:"Đã nhận heartbeat gần đây",
 heartbeat_delayed:"Heartbeat đến chậm",
 heartbeat_never_received:"Chưa nhận heartbeat",
 link_not_reported_online:"Kiosk không báo kết nối đang hoạt động",
 heartbeat_expired:"Heartbeat đã quá hạn",
 authorization_or_maintenance:"Kiểm tra trạng thái xác thực hoặc bảo trì",
};
export function controllerLinkReason(row){
 if(!row)return "Chưa có dữ liệu";
 if(Object.hasOwn(REASONS,row.linkReason))return REASONS[row.linkReason];
 if(row.linkStatus==="Online")return REASONS.heartbeat_fresh;
 if(row.linkStatus==="Warning")return REASONS.heartbeat_delayed;
 if(row.linkStatus==="Offline")return row.lastSeenAt?"Không có heartbeat mới; chưa rõ nguyên nhân":REASONS.heartbeat_never_received;
 return REASONS.authorization_or_maintenance;
}
