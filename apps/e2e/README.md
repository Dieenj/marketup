# MarketUp E2E

Bộ test Playwright chạy trên API và web đang chạy thật, với database vừa seed.

- `tests/api/`: luật nghiệp vụ qua HTTP, chủ yếu các trường hợp bị từ chối: tồn kho, giá do API tính, link đơn hàng, huỷ đơn, đổi trạng thái, quyền giữa các shop, đăng nhập người mua bằng mã email, sửa shop.
- `tests/ui/`: luồng chính trên trình duyệt: storefront → giỏ → checkout → trang đơn; người bán đăng nhập, đi qua dashboard, đăng xuất; phiên người bán hết hạn giữa chừng.

Test đặt đơn và sửa dữ liệu, nên seed lại trước mỗi lần chạy. Các test chạy tuần tự.

## Chạy ở máy local

1. Bật Postgres và trỏ `DATABASE_URL` tới đó. **Seed xoá toàn bộ dữ liệu**, nên kiểm tra kỹ đây không phải database production.
2. Áp dụng migration và seed:

   ```bash
   pnpm --filter @marketup/database exec prisma migrate deploy
   pnpm --filter @marketup/database db:seed
   ```

3. Build và chạy API với rate limit tắt, ghi log ra file (test đăng nhập người mua đọc mã đăng nhập dev trong log):

   ```bash
   pnpm --filter api build
   RATE_LIMIT_DISABLED=true node apps/api/dist/main.js > api.log 2>&1 &
   ```

4. Build và chạy web: `pnpm --filter web build && pnpm --filter web start`.
5. Chạy test:

   ```bash
   pnpm --filter e2e e2e:install   # chỉ lần đầu
   API_LOG=$PWD/api.log pnpm e2e
   ```

| Biến      | Mặc định                    | Ý nghĩa                                                  |
| --------- | --------------------------- | -------------------------------------------------------- |
| `WEB_URL` | `http://localhost:3000`     | Web                                                      |
| `API_URL` | `http://localhost:3001/api` | API                                                      |
| `API_LOG` | —                           | File log của API; thiếu thì bỏ qua test cần mã đăng nhập |

CI chạy đúng các bước này trong job `e2e` (`.github/workflows/ci.yml`).
