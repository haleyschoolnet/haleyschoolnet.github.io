# Cách thêm game mới (trang mới haleyschool.net)

1. Bỏ game vào `games/<ten-game>/play.html` (+ ảnh trong `games/<ten-game>/img/`).
2. Thêm 1 dòng vào `data/games.json` (tên, link, ảnh, dòng tin hot, từ khóa tìm kiếm như "warriors fail").
3. Thêm phần chữ giới thiệu vào `GAME_TEXT` trong `tools/build.py` (bài viết thì vào `ARTICLES`).
4. Chạy `python3 tools/build.py` → tự tạo trang game, trang chủ, sitemap.xml.

Ô tìm kiếm tìm theo tên game, dòng tin hot và danh sách `keywords`, không phân biệt dấu (gõ "warriors thua" cũng ra).
