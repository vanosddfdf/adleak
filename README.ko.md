# adleak

**한 주 전체 ROAS가 275%여도 구매가 한 건도 없는 캠페인 두 곳에서 광고비 155,100원이 나갈 수 있습니다.** 가상 리포트를 열면 어떤 캠페인에서 얼마를 썼는지 바로 확인할 수 있습니다.

[라이브 대시보드](https://vanosddfdf.github.io/adleak/) · [English](README.md) · [새 플랫폼 프리셋 기여하기](CONTRIBUTING.md)

adleak은 **씨오(CCIO)**의 이커머스 브랜드 런칭·광고 실무 코호트(1~9기, 누적 약 400명 규모) 운영 경험에서 출발한 MIT 오픈소스 툴킷입니다. 기존 구글 통합시트·Apps Script 수동 취합 과정에서 반복되던 광고비 누수 착시, 엑셀 SKU 앞자리 0 소실, 지수 표기, EUC-KR 한글 깨짐을 서버 업로드 없이 로컬에서 진단합니다. 브라우저, CLI, GitHub Action, Claude MCP가 런타임 외부 의존성 없는 같은 엔진을 사용합니다. [CCIO 개발 배경](https://vanosddfdf.github.io/adleak/origin.html)

## 리포트 한 장 읽어보기

Meta KR 샘플은 캠페인 5개를 14일간 관찰한 가상 자료입니다. 파일의 마지막 날짜를 기준으로 최근 7일과 직전 7일을 나눕니다. ROAS는 총 구매 매출 ÷ 총 광고비 × 100, CPA는 총 광고비 ÷ 총 구매 건수입니다.

| 지표 | 2026년 11월 2~8일 | 2026년 11월 9~15일 | 전주 대비 |
| --- | ---: | ---: | ---: |
| 광고비 | 900,000원 | 990,000원 | +10.00% |
| 구매 매출 | 3,150,000원 | 2,722,500원 | −13.57% |
| 구매 | 120건 | 100건 | −16.67% |
| ROAS | 350% | 275% | −21.43% |
| CPA | 7,500원 | 9,900원 | +32.00% |
| 구매 0건 캠페인 광고비 | 63,000원 | 155,100원 | +146.19% |
| 전체 광고비 중 해당 비중 | 7.00% | 15.67% | +8.67%p |

최근 주 구매 0건 캠페인은 **신규 탐색 · 머그**(98,700원)와 **관심사 · 유리**(56,400원)입니다. 누수액은 각 캠페인의 7일 구매 건수를 먼저 합친 뒤 계산합니다. 주중 하루에 구매가 없었더라도 같은 주에 구매가 발생한 캠페인의 지출은 누수액에서 제외됩니다. 광고를 조정할 때는 캠페인의 목적과 구매 기여 기간도 함께 확인하세요. [계산에 사용한 원본 행](samples/meta-kr-14d.csv)

## 바로 실행하기

### 브라우저

대시보드에는 가상 샘플이 미리 열립니다. KR / EN을 바꾸거나 CSV를 끌어다 놓으면 주간 비교와 캠페인별 지출을 확인할 수 있습니다. 카카오톡, Slack, Markdown 중 원하는 형식으로 보고서를 복사하세요. CSV 실험실의 첫 샘플에서 숫자 자동변환과 문자열 보존을 번갈아 선택하면 머그와 유리컵의 수입 결과가 어떻게 달라지는지 볼 수 있습니다. 웹사이트는 정적 파일과 샘플을 내려주며, 선택한 CSV는 브라우저 메모리에서 읽습니다. [대시보드 열기](https://vanosddfdf.github.io/adleak/)

### CLI

Node.js 20 이상을 사용합니다. 저장소를 내려받아 해당 디렉터리에서 실행하세요.

```sh
node bin/adleak.js demo
node bin/adleak.js presets
node bin/adleak.js audit samples/meta-kr-14d.csv --format kakao
node bin/adleak.js audit samples/meta-en-14d.csv --preset meta-en --format markdown
node bin/adleak.js audit samples/sku-edge-cases/01-leading-zero-collision.csv --format json
node bin/adleak.js init-preset samples/naver-sa-14d.csv --id naver-custom --name "네이버 커스텀"
npm test
```

기본 프리셋은 `auto`입니다. 출력은 `terminal`, `kakao`, `slack`, `markdown`, `json`을 지원합니다. `init-preset`(또는 웹 대시보드의 **프리셋 제보 · 생성기** 탭)은 실제 데이터 행을 로컬에서 100% 폐기하고 열 이름만으로 프리셋 JSON과 가상 샘플 CSV를 만들어 줍니다. 로컬에서 `npm link`를 한 번 실행하면 다른 디렉터리에서도 `adleak demo`, `adleak-mcp` 명령을 쓸 수 있습니다.

### GitHub Action

CI 파이프라인에서 상품코드 앞자리 0 소실, 지수표기 손상, 구매 0건 광고비 누수를 자동 검사할 수 있습니다.

```yaml
- uses: vanosddfdf/adleak@v0.1.0
  with:
    files: data/catalog.csv reports/weekly-ads.csv
    fail-on-collision: 'true'
    fail-on-leak: 'false'
```

### Claude MCP

MCP 클라이언트의 로컬 stdio 서버 설정에 아래 항목을 추가하고, 두 경로를 내 컴퓨터의 절대 경로로 바꾸세요. 데스크톱 앱이 Node를 찾지 못하면 `command`에 Node 실행 파일의 절대 경로를 넣으세요.

```json
{
  "mcpServers": {
    "adleak": {
      "command": "node",
      "args": ["/absolute/path/to/adleak/bin/adleak-mcp.js"],
      "env": { "ADLEAK_ROOT": "/absolute/path/to/adleak/samples" }
    }
  }
}
```

클라이언트를 재시작하고 도구 목록에서 아래 가상 파일을 검사하세요. 두 검사 도구에는 CSV 본문(`csv`)이나 파일명(`path`) 중 하나를 전달합니다. 상대 경로의 기준은 `ADLEAK_ROOT`이고 기본값은 서버 작업 디렉터리입니다. MCP 서버는 파일을 로컬에서 읽고 결과를 클라이언트에 반환합니다. 클라우드 모델을 사용하는 클라이언트에서는 도구 인수와 결과가 해당 서비스에 전달될 수 있습니다. 보고서가 기기 안에 있어야 한다면 독립 웹앱 또는 CLI를 사용하세요.

| 도구 | 호출 인수 예시 | 확인할 내용 |
| --- | --- | --- |
| `list_presets` | `{}` | 지원 프리셋 목록 |
| `audit_ad_csv` | `{"path":"meta-kr-14d.csv","locale":"ko"}` | 주간 누수·CPA와 복사용 보고서 |
| `inspect_sku_csv` | `{"csv":"SKU,상품명\n000123,머그\n123,유리컵"}` | 두 문자열이 숫자 키 하나로 합쳐지는 과정 |

### 자바스크립트

```js
import { readFile } from 'node:fs/promises';
import { auditAdCsv, auditSkuCsv } from './src/index.js';

const weekly = auditAdCsv(await readFile('samples/meta-kr-14d.csv'));
console.log(weekly.current.roas, weekly.current.leakSpend); // 275, 155100
const catalog = auditSkuCsv('SKU,상품명\n000123,머그\n123,유리컵');
console.log(catalog.columns[0].simulation.lostCount); // 1
```

파일 인코딩을 진단하려면 바이트를 직접 전달하세요. 파서는 셀 문자열, 따옴표 내부 콤마·줄바꿈·겹따옴표를 보존하고 UTF-8 BOM을 인식합니다. 엄격한 UTF-8 디코딩이 실패하면 EUC-KR/CP949 디코더로 한국어 레거시 파일을 읽습니다. 이미 `123`만 남은 CSV에서는 원래 앞자리 0의 개수를 알 수 없습니다. 지수 표기나 깨짐 경고가 나오면 원본 시스템의 식별자와 대조하세요.

## 프리셋과 기여

| 프리셋 | 가상 샘플 | 기여 예시 |
| --- | --- | --- |
| `meta-kr` | [한국어 Meta 광고 관리자 · 원](samples/meta-kr-14d.csv) | 구매 전환값의 한국어 헤더 별칭 |
| `meta-en` | [영문 Meta Ads Manager · 달러](samples/meta-en-14d.csv) | 구매만 집계하는 대체 열 |
| `naver-sa` | [네이버 검색광고 · 원 · EUC-KR](samples/naver-sa-14d.csv) | 구매완료 열과 날짜 표기 |
| `commerce-sku` | [상품·주문 CSV 6종](samples/sku-edge-cases/) | 플랫폼별 상품코드·바코드·운송장 열 |

광고 CSV는 날짜, 캠페인, 광고비, 구매수, 구매 매출을 포함하는 일별 자료로 한 통화씩 내보내세요. 전환에 장바구니·가입 등이 포함되면 구매완료 전용 지표를 선택하세요. 엔진은 달력 기준 두 기간의 관측일 수를 보고하며 어느 쪽이든 7일치가 부족하거나 전주 기준값이 0이면 상대 증감률을 계산하지 않습니다.

상품 CSV 실험실에서는 같은 키가 들어오면 마지막 행으로 덮어쓰는 수입 방식을 재현합니다. `000123`(도자기 머그)와 `123`(유리컵)을 숫자로 바꾸면 서로 다른 두 상품이 키 하나를 공유합니다. 샘플 6종은 앞자리 0 충돌, 지수 표기, UTF-8 BOM, 실제 EUC-KR 바이트, 따옴표 속 줄바꿈·콤마, 전화번호·운송장 앞자리 0을 각각 보여 줍니다. 샘플의 모든 캠페인·상품·주문 및 전화번호 형태의 값은 가상입니다.

평소 사용하는 광고 플랫폼이나 쇼핑몰의 헤더를 아신다면 JSON 프리셋과 짧은 가상 파일, 기대 결과 하나로 기여할 수 있습니다. 기여한 매핑은 웹, CLI, MCP에 함께 적용됩니다. [10분 프리셋 기여 가이드](CONTRIBUTING.md) · [JSON 스키마](presets/schema.json)

## 로컬 개발

```sh
npm run sync:docs
npm test
python3 -m http.server 8000 --bind 127.0.0.1 --directory docs
```

`http://127.0.0.1:8000/`에서 번들러 없이 웹앱을 확인하세요. 엔진은 `src/`, 프리셋은 `presets/`, 샘플은 `samples/`에서 수정합니다. 동기화 명령은 웹앱이 사용할 복사본을 생성합니다. [타입 선언](types/index.d.ts) · [MIT 라이선스](LICENSE)
