# backend 작업 가이드

브라우저에서 직접 호출하기 어려운 Mojang 프로필 API를 대신 호출하는 Hono 서버입니다. 현재 지원하는 실행 환경은 Node.js입니다.

## 실행 및 검증

- [README](README.md)에 따라 `.env.example`을 `.env`로 복사하고 저장소 루트에서 `pnpm backend start`를 실행합니다. 기본 포트는 3001입니다. 브라우저와 함께 확인할 때는 백엔드의 `CORS_ORIGINS`에 앱 주소를, 앱의 `VITE_BACKEND_HOST`에 백엔드 주소를 설정합니다.
- 타입 검사는 루트에서 `pnpm backend exec tsc --noEmit`으로 실행합니다. 라우트 변경 시 `GET /v1/skin/:usernameOrUuid`에 플레이어 이름, UUID, 잘못된 입력을 보내 응답을 확인합니다. 캐시나 요청 제한을 변경했으면 반복 요청도 확인합니다. 실제 스킨 조회에는 Mojang API 연결이 필요합니다.

## 변경 지점

- `src/node-server.ts`는 환경 변수 로딩, 포트 및 종료 처리를 담당합니다. `src/platform-dependent.ts`는 런타임별 연결 정보 어댑터를 선택합니다.
- `src/app.ts`는 입력 검증, Mojang 프로필 조회, 캐시, CORS와 요청 제한을 담당합니다. `CLIENT_IP_HEADER`는 로깅에 쓰는 클라이언트 IP에 영향을 주며, 요청 제한은 현재 소켓의 원격 주소를 사용합니다.
- Mojang 원본 응답 타입은 `src/types.ts`에서, 앱에 반환하는 `BackendAPIV1GetPlayerSkinResponse`는 [shared](../shared/src/types.ts)에서 관리합니다. 응답 형식이나 경로를 바꿀 때는 [PropertiesPanel](../app/src/components/sidebar/PropertiesPanel.tsx)의 스킨 조회 호출도 확인합니다.
