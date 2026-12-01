# Nâng cấp Mô hình 3D thật (Tripo3D `.glb`)

Kiến trúc hiển thị quân cờ (`src/scene/PieceVisualRenderer.tsx` & `src/scene/pieceRegistry.ts`) đã được thiết kế sẵn theo dạng **Plug-and-Play**:

- Hiện tại game đang dùng chế độ **2.5D Statue** (ảnh PNG đã tách nền + bản đồ pháp tuyến Normal Map chiếu sáng nổi khối đặt trên Đế Đồng 3D thật).
- Khi bạn chuyển 7 hình ảnh quân cờ sang mô hình 3D bằng **Tripo3D** (xuất định dạng `.glb`, nên giảm đa giác còn ~15k–30k tam giác/quân và nén Draco nếu cần), bạn chỉ cần chép 7 file vào thư mục này với đúng tên:

```
public/models/
  ├── general.glb    (Tướng - 将/帥)
  ├── advisor.glb    (Sĩ - 士/仕)
  ├── elephant.glb   (Tượng - 象/相)
  ├── horse.glb      (Mã - 馬/傌)
  ├── chariot.glb    (Xe - 車/俥)
  ├── cannon.glb     (Pháo - 砲/炮)
  └── soldier.glb    (Binh/Tốt - 兵/卒)
```

Sau đó mở file `src/scene/pieceRegistry.ts` và bật `glbEnabled: true` (hoặc bật chế độ 3D GLB trong cài đặt game) — toàn bộ chuyển động, ánh sáng 2 phe Đỏ/Đen, hiệu ứng ăn quân và bàn cờ sẽ tự động dùng mô hình 3D xoay 360°!
