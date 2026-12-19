# WaterBench 3D

## Xem mô phỏng

Ống 3D có vỏ trong suốt. Các đốm sáng bên trong cho biết hướng dòng chảy. Khi bật bơm, ô cận cảnh hiển thị đầu bơm với ba con lăn quay. Bấm vào ô để phóng to, bấm lần nữa hoặc nhấn Esc để thu nhỏ. Khi nhiều bơm cùng chạy, ô hiển thị bơm được bật gần nhất. Đầu bơm vẫn quay nếu công tắc đang bật nhưng đường ống ngừng chảy do bình đầy.

Khi mở van OUT3, OUT4, OUT5 hoặc OUT7, ô cận cảnh chuyển sang mặt cắt van. Trong **Thủ công**, phóng to rồi dùng nút **Đóng van** hoặc **Mở van** ngay dưới hình. Ô vẫn hiển thị sau khi đóng để bạn quan sát hết chuyển động. Lỗ thông xoay dọc theo ống khi mở và ngang khi đóng. Nếu lọ cạn hoặc bể đầy, van có thể mở mà không có dòng chảy. Van bi xoay 90°, tốc độ quay và đường kính ống là thông số minh họa. Chế độ trực tiếp chỉ hiển thị theo tín hiệu ngõ ra và không có nút điều khiển van.

- Mở `WaterBench-Demo.html` bằng Chrome hoặc Edge. Tệp đã chứa mô hình và chạy được khi ngoại tuyến. Để tạo lại tệp trong thư mục `dist`, chạy `node scripts/build-waterbench-demo.mjs` từ CrabSenseFE sau khi cài các gói của dự án.
- Khi phát triển, chạy `npm run dev` rồi vào [bản thủ công](http://localhost:5173/water-bench/twin/demo?mode=manual) hoặc [bản tự động](http://localhost:5173/water-bench/twin/demo). Trong CrabSense, vào **Phân tích nước → WaterBench 3D → Mô phỏng**.
- **Thủ công** mở sẵn trong tệp HTML. Bấm mã trên khung 3D, chạm thiết bị trên sơ đồ hoặc dùng công tắc để bật tắt riêng từng bơm và đóng mở từng van. Bạn có thể bật nhiều kênh đồng thời. Chọn lọ ở thanh dưới mô hình để đổi đường cấp của OUT2. Mỗi bơm thuốc thử luôn dẫn tới lọ tương ứng.
- Để thử một đường nước, chọn **NO₂**, bật **OUT1** và **OUT2**, sau đó mở **OUT3** và **OUT7**. Quan sát mực nước trong lọ và bể xả. **Dừng tất cả** giữ nguyên lượng nước. **Đặt lại** tắt mọi kênh và khôi phục ba lọ ở 40% cùng bể xả ở 25%. Đổi chế độ cũng đặt lại mô phỏng thủ công.
- Đường cấp được giả định đã có nước để thử riêng OUT2 ngay cả khi OUT1 tắt. Mỗi lọ có dung tích quy ước bằng một phần ba bể xả. Khi lọ cạn, van vẫn có thể mở nhưng dòng xả dừng cho đến khi có nước. Khi bình chứa đầy, dòng vào bị giới hạn theo lượng xả ra. Đây là mô hình minh họa, không dùng các mức, tốc độ và tổ hợp kênh làm thông số vận hành thực tế.
- Trong **Tự động**, chọn **Tất cả** hoặc từng lọ NO₂, NO₃, NH₃/NH₄. Dùng thanh thời gian, nút tạm dừng và chuyển bước để xem lúc cấp mẫu, thêm thuốc thử, chờ phản ứng và xả. Chu trình đã rút ngắn, gồm cả minh họa thao tác tay.
- Kéo để xoay và cuộn để thu phóng. Chọn **Tách tầng** để thấy đường ống, **Bo mạch** để xem EITEK và ESP32-S3 hoặc **Sơ đồ** để xem các nhánh khi thiết bị không hỗ trợ WebGL.

### Chạy đồng thời ba lọ

Chọn **Mô phỏng → Lọ mẫu → Tất cả** để xem ba lọ cạnh nhau. Mỗi lọ có màu và mực nước riêng. Trên máy phát triển, mở [chu trình tự động](http://localhost:5173/water-bench/twin/demo?view=vials&vial=all) hoặc [bảng điều khiển thủ công](http://localhost:5173/water-bench/twin/demo?mode=manual&view=vials&vial=all).

- **Tự động** cấp mẫu cho ba lọ cùng lúc. Hai lượt thuốc thử lần lượt chạy nhóm CH1, CH3, CH6 và nhóm CH2, CH4, CH7. Lượt thứ ba chỉ cấp CH5 vào NO₃. Chọn **Bể xả → Đường xả** để xem ba lọ cùng xả xuống bể trước khi OUT7 mở.
- **Thủ công** chia đều lưu lượng OUT2 cho ba nhánh khi bạn bật **Bơm cả 3 lọ**. Lọ đầy ngừng nhận nước. Bấm **Thuốc thử 1** hoặc **Thuốc thử 2** để bật cả nhóm, bấm lại để tắt. Bạn vẫn có thể chỉnh từng công tắc.
- **Xả cả 3 lọ** mở OUT3, OUT4 và OUT5. Bấm **Đóng 3 van** để dừng. OUT7 vẫn hoạt động độc lập. Các nút này chỉ tác động đến mô phỏng.

### Cận cảnh lọ mẫu

Trên máy phát triển, [mở thẳng chế độ thủ công trong trang Admin](http://localhost:5173/water-bench/twin?mode=manual&view=vials). Các kênh đều tắt lúc mở trang.

Chọn **Lọ mẫu** hoặc bấm vào một trong ba lọ trên khung 3D. Trong trang Admin, chọn **Mô phỏng thủ công** ngay cạnh lọ nếu đang xem trực tiếp. Các nút cạnh lọ và công tắc trong bảng thiết bị dùng chung trạng thái.

1. Chọn lọ rồi bật **Bơm mẫu** (OUT2). Bấm lần nữa để dừng khi nước dâng đến khoảng 60%. Chuyển lọ trong chế độ thủ công cũng chuyển đích của OUT2.
2. Bật **Thuốc thử 1** trong vài giây rồi tắt. Quan sát giọt rơi và màu lan trong lọ. Bơm thêm nước sẽ làm nhạt màu.
3. Bật **Xả lọ** để đưa nước xuống bể. Đóng van giữa chừng để giữ phần mẫu còn lại. Khi lọ cạn, lần cấp nước sau bắt đầu với nước chưa pha. Nếu bể xả đầy, mở OUT7 trong bảng điều khiển.

| Lọ mẫu | Bơm thuốc thử | Van xả |
| --- | --- | --- |
| NO₂ | CH1, CH2 | OUT3 |
| NO₃ | CH3, CH4, CH5 | OUT4 |
| NH₃/NH₄ | CH6, CH7 | OUT5 |

Màu và phần trăm thể tích chỉ minh họa quá trình pha. Khi xem trực tiếp, trạm chưa cung cấp số đo mực nước hoặc màu mẫu nên ô cận cảnh chỉ hiển thị cấu tạo lọ.

### Cận cảnh bể xả

Chọn **Bể xả** trên thanh góc nhìn, chạm vào bể trên mô hình hoặc bấm ô phần trăm của bể. Trên máy phát triển, bạn có thể [mở bản mô phỏng bể xả](http://localhost:5173/water-bench/twin/demo?mode=manual&view=tank) hoặc [xem trong trang Admin](http://localhost:5173/water-bench/twin?mode=manual&view=tank).

1. Chọn **Đường xả** để xem ba lọ và bốn van cùng lúc. Mở OUT3, OUT4 hoặc OUT5 ngay trên mô hình hoặc bằng nút bên cạnh. Mỗi ống dẫn nước từ đúng lọ tương ứng.
2. Chọn **Cận bể** để xem các dòng nước đổ xuống, gợn sóng và mực nước dâng lên. Khi ba lọ ban đầu xả hết, bể tăng từ 25% lên 65% nếu OUT7 vẫn đóng.
3. Bấm **Xả tổng** (OUT7) để xem nước rút. Bấm lần nữa để đóng van. Nếu các lọ vẫn đang xả, mực nước phụ thuộc vào chênh lệch giữa lượng nước vào và ra.

Trong chế độ **Tự động**, mực nước bể thay đổi theo chu trình của lọ đang chọn. Khi xem trực tiếp, tín hiệu đóng mở van không cung cấp số đo mực nước bể.

## Xem trực tiếp trên máy Windows chạy Kiosk

Đây là cách xem tại trạm, không cần phát hành API lên Internet. Trang xem chỉ đọc tín hiệu từ Kiosk đang chạy. Nó không tự khởi động Kiosk, không thay đổi Wi-Fi, không nạp firmware và không điều khiển thiết bị.

1. Cả EITEK và ESP32-S3 cần firmware hỗ trợ bản tin `TWIN 1`. Kiểm tra phiên bản tại trạm và thực hiện quy trình cập nhật đã nghiệm thu nếu cần. Kiểm tra máy Kiosk có đúng địa chỉ IP đã cấu hình trong hồ sơ khởi động, firmware và chứng chỉ TLS. Cùng tên Wi-Fi vẫn có thể nhận địa chỉ khác.
2. Khi khởi động Kiosk theo quy trình của trạm, thêm `-LocalTwin` vào lệnh `start-waterbench.ps1` đã dùng. Nếu chỉ kiểm tra kết nối tại chỗ với tải đã cô lập, dùng `.\start-waterbench.ps1 -LocalTwin` trong thư mục CrabSenseKiosk. Tùy chọn này không bật điều khiển hay phát lệnh theo lịch. Không mở Kiosk thứ hai hoặc khởi động lại giữa một chu trình.
3. Mở `3D/WaterBench-Live.cmd` trên cùng máy và cùng tài khoản Windows. Có thể chạy `node scripts/waterbench-live.mjs` trong CrabSenseFE để thay thế. Vào [trang xem cục bộ](http://127.0.0.1:5188/). Tệp `WaterBench-Demo.html` chỉ chạy mô phỏng.
4. Xem hàng **IP trạm · Kiosk · EITEK · ESP32-S3**. Dấu kiểm cho biết địa chỉ IP có trên máy, Kiosk đã cung cấp dữ liệu và danh tính từng bo đã được đối chiếu. Chờ dòng **Tín hiệu ngõ ra** trước khi đọc trạng thái. Khi có cảnh báo cần kiểm tra tại chỗ, thực hiện quy trình WF04. Khi cả hai bo đã được nhận diện nhưng thiếu tín hiệu TWIN, kiểm tra firmware và đường truyền.

Trang sử dụng hồ sơ `CrabSenseKiosk/waterbench-start.local.json` để đối chiếu địa chỉ và cặp bo. Kiosk gửi dữ liệu qua kênh nội bộ Windows giới hạn theo tài khoản người dùng. Trang chỉ phục vụ tại `127.0.0.1`, không nhận lệnh vận hành và không đọc tệp chứa khóa hoặc mật khẩu. Khi không còn dữ liệu mới, các kênh hiện dấu gạch ngang. Màn hình không tự chuyển sang mô phỏng.

## Theo dõi trạm qua tài khoản CrabSense

Đăng nhập bằng tài khoản quản trị trang trại, vào **Phân tích nước → WaterBench 3D** hoặc `/water-bench/twin`. Chọn khu nuôi trên thanh đầu trang của Admin rồi chọn **Trực tiếp**. Màn hình này chỉ đọc tín hiệu. Chọn thiết bị để định vị trên mô hình. Việc chọn kênh, chuyển bước hoặc đổi chế độ không gửi lệnh vận hành.

| Kênh | Thiết bị trên mô hình |
| --- | --- |
| OUT1, OUT2 | Bơm nguồn, bơm lấy mẫu |
| CH1–CH2 | Bơm thuốc thử NO₂ |
| CH3–CH5 | Bơm thuốc thử NO₃ |
| CH6–CH7 | Bơm thuốc thử NH₃/NH₄ |
| OUT3–OUT5 | Van xả lần lượt cho ba lọ trên |
| OUT7 | Van xả tổng |

Khung V20 và hai bo mạch dựa trên thiết kế cơ khí và KiCad. Bơm, van, ống và vị trí lắp là phương án minh họa. Màu xanh dương chỉ nước mẫu, vàng chỉ thuốc thử và tím chỉ nước xả. Chuyển động biểu diễn đường đi dự kiến theo ngõ ra phần mềm. Tín hiệu này không xác nhận nước thực sự chảy, lưu lượng bao nhiêu hay van đã dịch chuyển. Khi chưa biết lọ đích, giao diện không suy đoán nhánh cấp mẫu.

## Điều kiện để có tín hiệu trực tiếp qua máy chủ CrabSense

1. Phát hành bản cập nhật đồng bộ của CrabSenseBE, CrabSenseKiosk, CrabSenseFE và hai firmware Wi-Fi `eitek-production`, `slave-production`. Theo [tài liệu WF04](./WF04_DEMO.md) để kiểm tra trạm đã ghép đúng khu nuôi, Kiosk và hai bo. Bản HTML ngoại tuyến chỉ có mô phỏng.
2. Dùng cấu hình WF04 đã nghiệm thu. Bộ chuyển tiếp của Kiosk chạy khi `Enabled`, `EnableSupervisedControl`, `EnableBackendControl`, `UseBackendSchedule` đang bật và có `BackendStationId`. Kiểm tra HTTPS, đồng hồ Kiosk và máy chủ, phiên kết nối, mã khởi động, phiên bản cấu hình và trạng thái sẵn sàng của hai bo. Giữ nguyên các điều kiện an toàn của trạm.
3. Khi có kết nối, mỗi bo gửi `TWIN 1 <output> <link> <vial>` trên đường TLS hiện có khi trạng thái đổi và định kỳ khoảng 750 ms. Giá trị 0 ở trường ngõ ra nghĩa là không có kênh đang bật trên bo đó. Kiosk ghép hai báo cáo còn mới trong vòng 2 giây rồi gửi qua `POST /api/edge/water-bench/twin` bằng thông tin xác thực Kiosk hiện có.
4. Trình duyệt đọc `GET /api/areas/{areaId}/water-bench/twin?after={sequence}`. API có thể chờ tối đa 1,6 giây để trả về thay đổi mới. Dữ liệu từ 3 giây trở lên hết hạn. Khi mất liên kết hoặc dữ liệu không hợp lệ, giao diện bỏ trạng thái hoạt động, hiện dấu gạch ngang và không tự chuyển sang mô phỏng.
5. Mở **Nhật ký** để xem tối đa 12 thay đổi gần nhất. Truyền dữ liệu ưu tiên trạng thái mới nhất nên có thể bỏ sót xung ngắn nếu mạng bận. Nhật ký không dùng làm bằng chứng vận hành. Dữ liệu nằm trong bộ nhớ của một tiến trình API. Khi chạy nhiều tiến trình, cần chuyển cả đường gửi và đường đọc của cùng trạm về cùng tiến trình hoặc dùng bộ nhớ chia sẻ.

## Kiểm tra không cần thiết bị

- Trong CrabSenseFE, chạy `node --test tests/waterBench*.test.js` và `npm run build`. Bài kiểm tra `tests/browser/waterBenchTwin.mjs` dùng Playwright, phiên đăng nhập giả và API giả. Chạy trên máy chủ Vite thử nghiệm với `VITE_API_BASE_URL=https://api.crabsense.invalid/api`. Biến `WB_TEST_BASE` trỏ tới máy chủ Vite và `WB_CHROME=chrome` chọn Chrome cài sẵn.
- Trong CrabSenseKiosk, chạy `dotnet test tests/CrabSenseKiosk.Tests --filter FullyQualifiedName~Bench`.
- Trong CrabSenseBE, chạy `dotnet test tests/CrabSenseBE.UnitTests --filter FullyQualifiedName~WaterBench`.
- Trong dự án PlatformIO của WaterBench, chạy `pio run -e eitek-production -e slave-production` để biên dịch với cấu hình cục bộ. Lệnh này không nạp firmware.

Các bài thử trên không xác nhận kết nối tại trạm. Khi nghiệm thu, đối chiếu nhật ký với tín hiệu của hai bo trong một chu trình đã được phép vận hành.
