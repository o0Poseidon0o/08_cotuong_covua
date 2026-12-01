# Nâng cấp Mô hình 3D thật cho Cờ Vua Phù Thủy (Tripo3D `.glb`)

Khi bạn chuyển 6 bức tượng đá Cờ Vua phong cách Harry Potter sang mô hình 3D bằng **Tripo3D** (xuất `.glb`, ~12k–20k faces cho Vua/Hậu/Xe/Tượng/Mã và ~8k–12k faces cho Tốt), hãy chép 6 file vào thư mục này:

```
public/models/chess/
  ├── king.glb     (Vua - King)
  ├── queen.glb    (Hậu - Queen)
  ├── rook.glb     (Xe - Rook)
  ├── bishop.glb   (Tượng - Bishop)
  ├── knight.glb   (Mã - Knight)
  └── pawn.glb     (Tốt - Pawn)
```

Sau đó bật `glbReady: true` trong `src/chessScene/chessPieceRegistry.ts` — hệ thống tự động sơn chất liệu Bạch Ngọc (Trắng) và Hắc Diện Thạch (Đen) theo chuẩn PBR!
