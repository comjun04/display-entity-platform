# app 작업 가이드

React, TypeScript, Three.js + react-three-fiber를 사용합니다. 상태와 편집 이력은 Zustand store를 중심으로 관리합니다.

## 실행 및 검증

- **모든 pnpm 명령은 프로젝트 루트에서 실행합니다.** 하위 폴더에서 실행하면 현재 폴더 정보가 제대로 확인되지 않아 문제가 발생할 수 있습니다.
- 변경사항 검증은 `pnpm app lint`로 ESLint 규칙을 확인하고, `pnpm app build`로 typescript type에 문제가 없고 정상적으로 빌드되는지 확인합니다.
- 브라우저에서 확인할 때는 [루트 README](../../README.md)에 따라 `.env`의 `VITE_CDN_BASE_URL`을 설정하고 `pnpm app dev`를 실행합니다. 플레이어 스킨 조회에는 [백엔드](../backend/AGENTS.md)와 `VITE_BACKEND_HOST` 설정이 필요합니다.

## 변경 지점

아래 편집기 경로는 `packages/app/src` 기준입니다. `@/`는 `packags/app/src` 폴더를 가리킵니다.

| 작업                                 | 먼저 볼 곳                                                                                                                                   |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------- |
| 엔티티 추가·삭제·그룹화 및 편집 이력 | `types/base.ts`, `stores/displayEntityStore.ts`, `stores/historyStore.ts`, `lib/actions.ts`                                                  |
| 선택, 기즈모, 3D 렌더링              | `components/Scene.tsx`, `components/TransformControls.tsx`, `components/canvas/`, `stores/entityRefStore.ts`, `stores/instancedMeshStore.ts` |
| 프로젝트 열기·저장·복구              | `lib/file-handler.ts`, `lib/formats/`, `lib/services/autosave.service.ts`                                                                    |
| 마인크래프트 내보내기                | `components/dialog/ExportToMinecraftDialog.tsx`, `workers/exportedNbtGenerator.worker.ts`, `lib/nbt.ts`, `constants.ts`                      |
| 리소스 조회와 렌더링 데이터          | `fetcher.ts`, `lib/queries/`, `lib/resources/`, `stores/cacheStore.ts`                                                                       |

## 변경 시 확인할 동작

- 엔티티 변경에는 기존 store 액션을 사용합니다. 계층 구조나 변환을 건드렸다면 중첩 그룹에서 선택, 변환, 실행 취소·다시 실행을 확인합니다. 렌더링 변경은 관련 일반 메시 및 인스턴스 메시 경로를 함께 살핍니다.
- 프로젝트 필드나 엔티티 속성을 바꿀 때는 이전 `.depl` 파일의 기본값, 저장 후 다시 열기, 자동 저장 복구에 미치는 영향을 확인합니다. BDEngine 교환에 해당하는 필드는 양방향 변환을 확인합니다. 저장 형식이 바뀌면 [형식 변경 이력](docs/savefile_changelog.md)을 함께 갱신합니다.
- 대상 게임 버전이나 NBT 출력이 바뀌면 `GameVersions`의 데이터 팩 버전, 버전별 NBT 분기, 명령 길이 제한을 확인한다. 소환·제거 명령과 데이터 팩은 영향받는 버전에서 각각 검증한다.
- 사용자에게 보이는 문자열은 i18next 패턴을 따르고 `public/locales/en/translation.json`과 `public/locales/ko/translation.json`을 함께 갱신한다.
