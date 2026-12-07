# Chat System Documentation

## Cấu trúc thư mục

- `1.html` - Trang danh sách chat rooms (tạo / ghim / xoá phòng)
- `2.html` - Phòng chat (đang dùng trong popup trên trang chủ, phòng `haley-global-chat`)
- `notification.js` - Popup chat trên trang chủ, chỉ tải iframe khi bấm nút chat lần đầu
- `firebase-config.js` - Cấu hình Firebase
- `database.rules.json` - Firebase Security Rules đề xuất (xem bên dưới)

## Yêu cầu

1. **Web Server**: dùng ES6 modules, phải chạy qua web server (không mở trực tiếp file://)
   - Ví dụ: `npx serve` hoặc deploy lên GitHub Pages
2. **Firebase Realtime Database** đã được tạo.

## Cấu trúc dữ liệu

```
rooms/{roomId}/name, description, isPinned, messageCount, passwordHash
rooms/{roomId}/messages/{pushId}  { text | gifUrl, username, userId, flag, timestamp, replyTo? }
rooms/{roomId}/presence/{userId}  { id, username, displayName, flag, lastSeen, isTyping }
users/{userId}/flag               (chỉ dùng để hiện cờ cho tin nhắn cũ)
```

Mỗi phòng giữ tối đa 200 tin; tin cũ hơn được xoá tự động khi có người gửi tin mới.

## Áp dụng Security Rules (nên làm)

Hiện tại database đang mở: ai cũng có thể đọc mật khẩu trong `users`, xoá phòng, hoặc xoá hết tin nhắn.

1. Vào Firebase Console → Realtime Database → tab **Rules**
2. **Sao lưu rules hiện tại** (copy ra file khác) để có thể quay lại
3. Dán nội dung `database.rules.json` → **Publish**

Sau khi áp dụng:
- Không ai đọc được bảng `users` (mật khẩu cũ) nữa, trừ trường `flag`.
- Tin nhắn chỉ được tạo mới hoặc xoá, không sửa được; nội dung bị giới hạn độ dài và kiểu dữ liệu.
- Không ai xoá hoặc ghi đè phòng từ trình duyệt được nữa. **Nút "Delete room" trong `1.html` sẽ không còn tác dụng**: hãy xoá phòng trong Firebase Console. Lý do: trang không có đăng nhập thật (Firebase Auth), nên mật khẩu admin kiểm tra ở trình duyệt không thể bảo vệ dữ liệu.
- Nên xoá hẳn node `users` và `bannedIPs` trong Console vì không còn được dùng (form đăng nhập cũ đã bỏ).

## Sửa lỗi

Nếu chat không chạy:
1. Mở Developer Console (F12) để xem lỗi
2. Lỗi `PERMISSION_DENIED` → kiểm tra lại Rules
3. Đảm bảo đang chạy từ web server, không phải mở trực tiếp file
