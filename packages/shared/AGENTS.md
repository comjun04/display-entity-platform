# shared 작업 가이드

`@depl/shared`는 워크스페이스 패키지들이 사용하는 TypeScript 타입 계약을 제공합니다. 패키지의 진입점은 `src/index.ts`이며 소스가 직접 노출됩니다.

## 변경 지점과 소비자

- `src/types.ts`의 블록 상태, 모델, 버전 메타데이터와 파일 경로 매핑 타입은 추출기와 앱·아이콘 생성기의 리소스 로더에서 사용합니다. 필드 추가나 변경 시 기존 CDN JSON에 해당 필드가 있는지와 소비자의 기본값 처리를 확인합니다.
- `src/icon-atlas-generator.types.ts`의 `IconAtlasGeneratorConfig`는 순차 추출기와 아이콘 생성기의 설정 계약입니다. `IconAtlasMetadata`를 바꾸면 아이콘 생성기의 출력과 앱의 `src/hooks/useIconAtlas.ts`를 함께 확인합니다.
- `src/types.ts`의 `TextureValue`와 `BackendAPIV1GetPlayerSkinResponse`는 스킨 조회에 사용합니다. Mojang에서 받은 데이터와 브라우저에 반환하는 데이터의 계약을 각각 확인합니다.
- 공용 타입은 기존 진입점인 `@depl/shared`를 통해 가져옵니다. 타입만 사용하는 곳에서는 `import type`을 사용합니다.

## 검증

- 루트에서 `pnpm shared exec tsc --noEmit`을 실행합니다. 공유 타입 자체의 검사에 더해 변경된 계약을 사용하는 패키지도 검증합니다. 앱은 `pnpm app build`로 검사하고, 서버나 CLI는 해당 패키지의 가이드에 따라 검사합니다.
