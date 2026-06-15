# HƯỚNG DẪN CHẠY (USAGE) — Backend (thư mục `BE`)

Tài liệu này hướng dẫn chi tiết cách thiết lập, chạy, build, test và triển khai phần backend (NestJS) nằm trong thư mục `BE` của repository.

Mình viết chi tiết các lệnh cho cả Windows PowerShell và macOS/Linux (shell), chú ý dùng `;` khi nối lệnh trên PowerShell.

## Mục lục
- Yêu cầu hệ thống
- Chuẩn bị biến môi trường (.env)
- Cài đặt phụ thuộc
- Chạy trong môi trường phát triển (development)
- Build và chạy production
- Chạy bằng Docker (multi-stage Dockerfile)
- Chạy bằng docker-compose
- Migrations (TypeORM)
- Seed dữ liệu
- Kiểm tra (test), lint, format
- Các lệnh hay dùng (tóm tắt)
- Gỡ lỗi & lưu ý thường gặp
- Thêm: ví dụ .env (mẫu redacted)

---

## 1) Yêu cầu hệ thống
- Node.js >= 16 (khuyến nghị Node 20) — project có `.nvmrc` để chuyển phiên bản nếu dùng nvm
- npm >= 8 (hoặc `yarn` nếu bạn dùng Yarn)
- Docker & docker-compose (nếu muốn chạy container)
- Quyền đọc/ghi file cho thư mục project

## 2) Chuẩn bị biến môi trường
Trong `BE/` có các file mẫu: `env-example`, `env-example-relational`, `.env-docker`. Bạn cần sao chép và chỉnh sửa.

Windows PowerShell:
```powershell
cd e:\QLDAPM\CO3011_251_L01_N05-1\BE
Copy-Item env-example .env
```

macOS / Linux:
```bash
cd /path/to/repo/BE
cp env-example .env
```

Mở `.env` và cấu hình các biến quan trọng (ví dụ tên biến — dựa trên file `env-example`):
- DATABASE_URL (hoặc các biến kết nối Postgres/Mongo tùy project)
- REDIS_URL
- JWT_SECRET
- MAIL_HOST, MAIL_USER, MAIL_PASS (nếu dùng mail)
- PORT (mặc định 3000)

Nếu bạn muốn chạy trong container, có thể copy `env-example` thành `.env-docker` và chỉnh phù hợp.

> Lưu ý: không commit `.env` chứa secret lên Git. Nếu cần chia sẻ, redact các giá trị nhạy cảm.

## 3) Cài đặt phụ thuộc
Mở terminal tại thư mục `BE` và chạy:

```powershell
cd e:\QLDAPM\CO3011_251_L01_N05-1\BE
npm ci
# hoặc nếu dùng yarn
# yarn install
```

`npm ci` cài chính xác theo `package-lock.json` (khuyến nghị cho CI / reproducible install).

## 4) Chạy trong môi trường phát triển (development)
- Project là NestJS. Có thể chạy theo 2 cách:

- A — Dùng Nest CLI (nếu đã cài global):
```bash
# cài nest cli (nếu cần)
npm i -g @nestjs/cli
cd BE
npm run start:dev
```

- B — Dùng ts-node-dev (hot-reload):
```bash
# cài ts-node-dev (nếu chưa có)
npm i -D ts-node-dev
# hoặc cài global
npx ts-node-dev --respawn --transpile-only src/main.ts
```

Nếu muốn thêm script để chạy dev nhanh, mở `package.json` và thêm vào `scripts`:

```json
"start:dev": "ts-node-dev --respawn --transpile-only src/main.ts"
```

Sau khi chạy, API mặc định lắng nghe cổng `PORT` trong `.env` (nếu không đặt -> 3000). Mở `http://localhost:3000` hoặc endpoint swagger (`/api` hoặc `/docs`) nếu đã bật.

## 5) Build & chạy production
Build TypeScript sang JS:

```powershell
cd e:\QLDAPM\CO3011_251_L01_N05-1\BE
npm run build
```

Chạy file đã build:

```powershell
npm run start
# hoặc
node dist/main.js
```

## 6) Chạy bằng Docker (multi-stage Dockerfile)
Dockerfile đã cung cấp multi-stage build (deps, builder, prod-deps, runtime).

- Build image từ thư mục `BE`:
```powershell
cd e:\QLDAPM\CO3011_251_L01_N05-1\BE
docker build -t volunteer-be:latest .
```

- Chạy container (sử dụng file `.env`):
```powershell
docker run -d --name volunteer-be --env-file .env -p 3000:3000 volunteer-be:latest
```

Nếu container cần kết nối DB/Redis/… cùng máy, bạn có thể dùng `docker-compose` (xem phần bên dưới).

## 7) Chạy bằng docker-compose
Repository có file `docker-compose.yaml` ở thư mục `BE/` (hoặc root). Ví dụ khởi động toàn bộ stack:

```powershell
cd e:\QLDAPM\CO3011_251_L01_N05-1\BE
docker-compose up -d --build
```

Xem logs:

```powershell
docker-compose logs -f
```

Dừng và remove:

```powershell
docker-compose down
```

## 8) Migrations (TypeORM)
Các lệnh migration đã được cấu hình trong `package.json`.

- Tạo migration (auto):
```powershell
npm run migration:generate -- -- -n AddNewTable
```
Lưu ý: lệnh này dựa vào `src/database/data-source.ts` để kết nối DB; đảm bảo `.env` đúng.

- Chạy migration:
```powershell
npm run migration:run
```

- Revert:
```powershell
npm run migration:revert
```

## 9) Seed dữ liệu
Repository có script seed (hygen + ts-node). Ví dụ:

```powershell
npm run seed:run:relational
npm run seed:run:document
```

Nếu muốn tạo seed mới dùng hygen generator: `npm run seed:create:relational`.

## 10) Kiểm tra (tests), lint, format
- Chạy unit test (Jest):
```powershell
npm test
# hoặc chạy watch
npm run test:watch
```

- Lint:
```powershell
npm run lint
```

- Format (Prettier):
```powershell
npm run format
```

## 11) Các lệnh hay dùng (tóm tắt)
- Cài deps: `npm ci`
- Build: `npm run build`
- Start (prod): `npm run start` or `node dist/main.js`
- Dev (hot reload): `npm run start:dev` (nếu thêm script)
- Migration: `npm run migration:generate|run|revert`
- Seed: `npm run seed:run:relational`
- Docker build: `docker build -t volunteer-be:latest .`
- Docker run: `docker run -d --env-file .env -p 3000:3000 volunteer-be:latest`

## 12) Gỡ lỗi & lưu ý thường gặp
- Lỗi khi `npm run build`:
	- Kiểm tra thông báo lỗi TypeScript (thiếu type, import sai). Chạy `npm run build` để xem chi tiết.
- Ứng dụng không kết nối DB:
	- Kiểm tra `DATABASE_URL` hoặc các biến DB trong `.env`.
	- Kiểm tra DB có chạy và cho phép kết nối từ host/container.
- Migrations không chạy:
	- Kiểm tra `src/database/data-source.ts` có đúng connection và các entity được import.
- Khi chạy Docker mà thiếu module native: đảm bảo Docker build stage `prod-deps` cài đúng production deps.

## 13) Ví dụ `.env` (REDacted)
Tùy project có nhiều biến — dưới đây là ví dụ tối thiểu để khởi động dev (chỉ tham khảo):

```
# App
PORT=3000
NODE_ENV=development

# Database (Postgres)
DATABASE_URL=postgres://user:password@localhost:5432/dbname

# Redis
REDIS_URL=redis://localhost:6379

# JWT
JWT_SECRET=your_jwt_secret_here

# Mail (example)
MAIL_HOST=smtp.example.com
MAIL_PORT=587
MAIL_USER=example
MAIL_PASS=secret
```

Không đưa secrets thật vào file public.

## 14) Tài liệu thêm & đề xuất
- `nest-cli.json`, `tsconfig.json`, `tsconfig.build.json` chứa cấu hình build/compile.
- Nếu muốn, tôi có thể tạo:
	- file `docker-compose.dev.yml` để chạy Postgres + Redis + API cho dev;
	- một README root (BE + FE) để mô tả toàn bộ monorepo;
	- thêm script `start:dev` vào `package.json`.

---

Nếu bạn muốn tôi cập nhật file `package.json` để thêm `start:dev` hoặc sinh `docker-compose.dev.yml`, nói mình biết option mong muốn (postgres/mongo/redis), mình sẽ tạo sẵn.

---

# HƯỚNG DẪN CHẠY FRONTEND (FE) — Expo

Phần hướng dẫn dưới đây mô tả cách thiết lập và chạy ứng dụng frontend (thư mục `FE`) — project sử dụng Expo + Expo Router.

## Yêu cầu trước
- Node.js (phiên bản tương thích với Expo SDK; gợi ý Node 16+ hoặc theo README của dự án)
- npm hoặc Yarn
- Expo CLI (cài global tùy chọn) hoặc dùng `npx expo`
- Android Studio (để chạy emulator Android) hoặc Xcode (để chạy iOS simulator trên macOS)
- (Tùy chọn) `eas-cli` để build bản release: `npm i -g eas-cli`

## Biến môi trường / cấu hình
- `app.config.js` sử dụng `process.env.EXPO_PUBLIC_HERE_API_KEY` và FE code dùng `process.env.EXPO_PUBLIC_BASE_URL` làm `API_BASE_URL`.
- Tạo file `.env` ở thư mục `FE/` hoặc export các biến môi trường trước khi chạy dev.

Ví dụ (Windows PowerShell):
```powershell
$env:EXPO_PUBLIC_BASE_URL = 'http://localhost:3000/api'
$env:EXPO_PUBLIC_HERE_API_KEY = 'your_here_key'
npm start
```

Linux / macOS:
```bash
EXPO_PUBLIC_BASE_URL='http://localhost:3000/api' EXPO_PUBLIC_HERE_API_KEY='your_here_key' npm start
```

Lưu ý: biến bắt đầu bằng `EXPO_PUBLIC_` sẽ được nhúng vào bundle client. Kiểm tra `FE/services/api/apiClient.ts` để biết biến được sử dụng.

## Cài dependencies
```powershell
cd e:\QLDAPM\CO3011_251_L01_N05-1\FE
npm ci
# hoặc
# yarn install
```

## Chạy trong chế độ phát triển (dev)
- Khởi động Metro + Expo DevTools:
```powershell
npm start
# tương đương
# npx expo start
```

- Mở app trên thiết bị thật bằng Expo Go (quét QR code hiển thị trên terminal/DevTools) hoặc dùng `npm run android` / `npm run ios`:
```powershell
npm run android    # mở Android emulator (nếu đã cấu hình)
npm run ios        # mở iOS simulator (chỉ macOS)
```

## Chạy trên thiết bị / emulator
- Android: bật Android emulator trong Android Studio, sau đó `npm run android`.
- iOS: mở Xcode Simulator, sau đó `npm run ios` (chỉ trên macOS).
- Thiết bị thật: cài ứng dụng Expo Go (Android/iOS), quét mã QR từ DevTools.

## Cấu hình API endpoint
- FE sử dụng biến `EXPO_PUBLIC_BASE_URL`. Mặc định `services/api/apiClient.ts` có:
```ts
const API_BASE_URL = process.env.EXPO_PUBLIC_BASE_URL || 'http://192.168.88.104:3000/api';
```
- Đặt `EXPO_PUBLIC_BASE_URL` trỏ tới backend (ví dụ `http://localhost:3000/api` nếu backend chạy local và host có thể truy cập từ thiết bị/emulator). Nếu chạy trên thiết bị thật, đảm bảo dùng địa chỉ IP máy host (ví dụ `192.168.x.y`) chứ không dùng `localhost`.

## Build sản phẩm (release)
- Sử dụng `eas-cli` (khuyến nghị cho SDK hiện đại và build bản phát hành):
```bash
npm i -g eas-cli
cd FE
eas login
eas build -p android --profile production
eas build -p ios --profile production
```

- Hoặc nếu bạn không dùng EAS, tham khảo `expo build` (cũ hơn) nhưng hiện tại EAS được khuyến nghị.

## Cấu hình signing (Android/iOS)
- Android: tạo keystore hoặc để EAS quản lý; cấu hình keystore trên EAS dashboard hoặc eas.json.
- iOS: cần tài khoản Apple Developer để ký app và upload (EAS sẽ hướng dẫn).

## Lint & checks
- Lint bằng Expo CLI:
```powershell
cd FE
npm run lint
```

## Troubleshooting (thường gặp)
- Không thấy API response khi chạy trên thiết bị thật: kiểm tra `EXPO_PUBLIC_BASE_URL` có dùng địa chỉ IP máy host (không dùng `localhost`).
- Lỗi `Network request failed`: đảm bảo máy và thiết bị kết nối cùng mạng, hoặc mở port trong firewall.
- Biến môi trường không được đọc trong dev: xác nhận bạn đã export biến trước khi chạy `npm start` hoặc dùng một công cụ như `dotenv-cli` để load .env trước khi start.
- Lỗi native modules (ví dụ reanimated): chạy `expo prebuild` nếu cần, hoặc dùng đúng phiên bản React Native/Expo tương thích.

## Tích hợp với BE (ví dụ chạy local)
1. Chạy backend theo hướng dẫn ở trên (BE) trên port 3000: `npm run start`.
2. Lấy IP của máy chạy backend (ví dụ `192.168.1.100`).
3. Thiết lập biến môi trường trên máy dev:
```powershell
$env:EXPO_PUBLIC_BASE_URL = 'http://192.168.1.100:3000/api'
npm start
```
4. Mở app trên thiết bị/emulator — app sẽ gọi API thông qua URL đã cấu hình.

## Tài liệu & tham khảo
- `app.config.js` — cấu hình Expo & biến `extra`.
- `services/api/apiClient.ts` — lớp Http client dùng `EXPO_PUBLIC_BASE_URL`.
- `app/_layout.tsx` — root layout, nơi đăng ký store, push notifications, v.v.

---

Nếu bạn muốn, mình có thể:
- Thêm file `.env.example` vào thư mục `FE` chứa các biến `EXPO_PUBLIC_BASE_URL` và `EXPO_PUBLIC_HERE_API_KEY` mẫu.
- Tạo `docker-compose.dev.yml` để chạy BE + FE dev (FE có thể chạy trong container với dev client, lưu ý re: emulators).
- Viết hướng dẫn build EAS chi tiết (keystore, provisioning profiles).

---

_Hết_ — mình đã thêm phần hướng dẫn FE vào cuối file README-USAGE.


