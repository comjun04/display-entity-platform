# Display Entity Platform (DEPL)

마인크래프트 Java Edition의 디스플레이 엔티티를 조합해 모델을 만드는 브라우저 기반 3D 편집기입니다.

## 주요 기능

- 블록, 아이템, 텍스트 디스플레이를 추가하고 위치·회전·크기를 조정할 수 있습니다. 여러 엔티티를 그룹으로 묶거나 편집을 실행 취소할 수 있습니다.
- 블록 상태, 아이템 표시 방식, 엔티티별 NBT를 편집하고 플레이어 머리 텍스처를 그릴 수 있습니다.
- 프로젝트를 `.depl` 파일로 저장하거나 `.bdengine` 파일을 열고 내보낼 수 있습니다. 브라우저에 저장된 자동 저장 데이터에서 작업을 복구할 수도 있습니다.
- 완성한 모델을 소환·제거 명령, `.mcfunction` 파일 또는 데이터 팩 ZIP으로 내보낼 수 있습니다.

프로젝트에서 사용할 마인크래프트 버전을 선택한 뒤 디스플레이를 추가하세요. 대상 버전이 블록·아이템 목록과 내보내기 형식을 결정합니다. 현재 편집기에 등록된 버전은 1.19.4부터 26.1까지이며, 정확한 선택 목록은 [버전 설정](packages/app/src/constants.ts)에서 확인할 수 있습니다.

## 로컬에서 실행하기

Git, Node.js 22.12 이상, pnpm 9.7.1 이상이 필요합니다.

1. 저장소 루트에서 `pnpm install`을 실행합니다.
2. `packages/app/.env.example`을 같은 폴더의 `.env`로 복사합니다. `VITE_CDN_BASE_URL`에 마인크래프트 리소스 CDN 주소를 지정합니다. 로컬 CDN은 기본적으로 `http://localhost:3000`에서 실행됩니다.
3. `pnpm app dev`를 실행하고 터미널에 표시된 주소로 접속합니다. 기본 주소는 `http://localhost:5173`입니다.

사용할 CDN이 없다면 [리소스 추출 가이드](packages/asset-utils/README.md)를 따라 작업할 버전까지 순차 추출한 뒤 `pnpm asset-utils serve`를 실행합니다. 아이콘 아틀라스까지 생성하려면 먼저 [아이콘 생성기 설정 및 빌드](packages/icon-atlas-generator/README.md)를 완료하세요. 리소스를 처음 추출할 때는 인터넷 연결과 해당 마인크래프트 버전에 맞는 Java가 필요합니다.

플레이어 이름으로 스킨을 조회하려면 [백엔드 설정](packages/backend/README.md)을 완료한 뒤 루트에서 `pnpm backend start`를 실행합니다. 앱의 `VITE_BACKEND_HOST`를 백엔드 주소(기본 `http://localhost:3001`)로 설정하고, 백엔드의 `CORS_ORIGINS`에 앱 주소를 허용합니다.

| 명령 | 용도 |
| --- | --- |
| `pnpm app lint` | 편집기 ESLint 검사 |
| `pnpm app build` | 타입 검사 및 프로덕션 빌드. 결과는 `packages/app/dist`에 생성됩니다. |
| `pnpm app preview` | 빌드 결과를 로컬에서 미리 보기 |

## 저장소 구성

| 패키지 | 역할 |
| --- | --- |
| `packages/app` | React, TypeScript, Three.js 기반 편집기 |
| `packages/asset-utils` | 버전별 마인크래프트 리소스 추출 및 로컬 CDN |
| `packages/icon-atlas-generator` | 블록·아이템 선택 화면에 쓰는 아이콘 아틀라스 생성 |
| `packages/backend` | Hono 기반 플레이어 스킨 조회 API |
| `packages/shared` | 패키지 사이에서 공유하는 리소스 및 아이콘 아틀라스 타입 |
