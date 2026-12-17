# PINNOTE DESKTOP – Always on Top Sticky Notes

Ứng dụng ghi chú dạng Sticky Notes & Flashcards Spaced Repetition (SM-2) dành cho Windows Desktop, xây dựng bằng **Electron + React + TypeScript + Tailwind CSS + Framer Motion**.

## Tính năng chính

- **Desktop Floating Sticky Notes**:
  - Cửa sổ không viền (`frame: false`), nền trong suốt (`transparent: true`), bo góc 14px & shadow mềm phong cách Apple Sticky Notes.
  - **Always on Top** thực sự trên Windows (`floating`), luôn hiển thị phía trên Chrome, VS Code, Excel và các phần mềm khác.
  - Kéo thả tự do, thay đổi kích thước, tự động lưu vị trí `(X, Y)`, kích thước `(W × H)`, màu sắc, trạng thái lật và trạng thái ghim vào local storage (`%APPDATA%/pinnote-desktop/pinnote-db.json` & `pinnote-settings.json`).
  - Hỗ trợ **nhiều màn hình (Multi-monitor)**, hiển thị trên mọi **Virtual Desktops**, **Khóa vị trí (Lock)**, và **Click-through Mode**.
- **Flip Card 3D (180°)**:
  - Click vào nội dung note để lật 3D mượt mà (420ms) giữa mặt trước (từ vựng/câu hỏi) và mặt sau (nghĩa/ví dụ).
  - Đánh dấu nhanh: `Chưa nhớ`, `Cần ôn lại`, `Đã nhớ`.
- **Quick Control Panel & System Tray**:
  - Click icon dưới Windows System Tray hoặc nhấn phím tắt để mở Quick Control Panel.
  - Đóng cửa sổ chính sẽ ẩn xuống System Tray, giữ các Sticky Notes luôn hoạt động trên Desktop.
- **Ôn tập SM-2 Spaced Repetition**:
  - Cửa sổ quản lý gồm 6 tab: `Dashboard`, `All Notes`, `Collections`, `Review`, `Statistics`, `Settings`.
  - Hỗ trợ ôn tập theo hạn (`Due`), thẻ chưa nhớ, theo Collection, và đánh giá `Again / Hard / Good / Easy`.
- **Sao lưu & Khôi phục**: Export / Import toàn bộ dữ liệu ra file `.json`.

## Phím tắt toàn hệ thống (Global Shortcuts)

- `Ctrl + Shift + N`: Tạo Sticky Note mới
- `Ctrl + Shift + H`: Ẩn / Hiện tất cả Sticky Notes
- `Ctrl + Shift + P`: Mở / Đóng Quick Control Panel

## Cài đặt & Phát triển

```bash
# Cài đặt dependencies
npm install

# Chạy chế độ phát triển (Vite + Electron)
npm run dev

# Build production
npm run build

# Đóng gói Windows Installer (.exe)
npm run dist:win
```

File cài đặt Windows (`.exe`) và bản portable (`release/win-unpacked/`) sẽ được tạo trong thư mục `release/`.
