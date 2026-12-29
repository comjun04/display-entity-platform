# asset-utils 작업 가이드

## 실행 및 검증

- 실제 추출에는 인터넷 연결과 대상 버전에 맞는 Java가 필요합니다. 필요한 정보는 [README](README.md)를 확인합니다.
- 루트에서 `pnpm asset-utils generate <버전>`으로 한 버전을 추출하거나, `pnpm asset-utils generate:incremental <버전>`으로 1.19.4부터 대상 버전까지 순차 추출합니다. 순차 추출은 기존 메타데이터를 보고 생성된 버전을 건너뛸 수 있습니다. 재생성이 필요한 경우 출력 범위를 확인한 뒤 `--force`를 사용합니다.
- 아틀라스까지 생성하려면 [아이콘 생성기 설정 및 빌드](../icon-atlas-generator/README.md)를 먼저 완료합니다. 아틀라스와 무관한 추출을 확인할 때는 순차 추출에 `--skip-icon-atlas`를 사용할 수 있습니다.
- 타입 검사는 `pnpm asset-utils exec tsc --noEmit`으로 실행합니다. 생성 결과는 `pnpm asset-utils serve`로 제공한 뒤 앱의 `VITE_CDN_BASE_URL`을 연결해 확인합니다. 기본 로컬 CDN 주소는 `http://localhost:3000`입니다.

## 변경 지점

- `src/generate.ts`는 일반 추출, `src/generateIncremental.ts`는 순차 추출과 아이콘 생성기 호출을 담당합니다. 공통 다운로드 경로와 버전 매니페스트는 `src/cdn.ts`, 버전별 리소스 보정 파일은 `hardcoded/`에서 확인합니다.
- 산출물은 `output/<버전>`, 공통 리소스는 `output/shared/<assetIndex>`에 생성됩니다. 경로나 형식을 바꾸면 `metadata.json`과 파일 참조가 일치하는지, 이전 버전 파일을 재사용하는 모델과 텍스처가 앱에서 열리는지 확인합니다.
