// Generated from presets/*.json by scripts/generate-presets.js.
export default [
  {
    "$schema": "./schema.json",
    "id": "commerce-sku",
    "name": "Commerce identifiers (상품·주문)",
    "kind": "sku",
    "locale": "ko-KR",
    "currency": null,
    "dateFormats": [],
    "columns": {
      "sku": [
        "SKU",
        "Seller SKU",
        "상품코드",
        "상품 코드",
        "품목코드",
        "옵션코드",
        "Product ID",
        "Product code",
        "Variant SKU",
        "상품번호"
      ],
      "barcode": [
        "바코드",
        "Barcode",
        "EAN",
        "UPC",
        "GTIN"
      ],
      "tracking": [
        "운송장",
        "운송장번호",
        "운송장 번호",
        "송장번호",
        "Tracking number",
        "Tracking ID"
      ],
      "phone": [
        "전화번호",
        "연락처",
        "휴대폰번호",
        "수취인전화번호",
        "Phone",
        "Phone number"
      ],
      "orderId": [
        "주문번호",
        "주문 번호",
        "Order ID",
        "Order number"
      ]
    }
  },
  {
    "$schema": "./schema.json",
    "id": "meta-en",
    "name": "Meta Ads Manager (English)",
    "kind": "ad",
    "locale": "en-US",
    "currency": "USD",
    "dateFormats": [
      "YYYY-MM-DD",
      "MM/DD/YYYY"
    ],
    "columns": {
      "date": [
        "Day",
        "Date",
        "Reporting starts"
      ],
      "endDate": [
        "Reporting ends"
      ],
      "campaign": [
        "Campaign name",
        "Campaign"
      ],
      "campaignId": [
        "Campaign ID"
      ],
      "spend": [
        "Amount spent (USD)",
        "Amount spent",
        "Spend (USD)"
      ],
      "purchases": [
        "Purchases",
        "Website purchases"
      ],
      "revenue": [
        "Purchases conversion value",
        "Purchase conversion value",
        "Purchases conversion value (USD)",
        "Website purchases conversion value"
      ],
      "currency": [
        "Currency"
      ]
    }
  },
  {
    "$schema": "./schema.json",
    "id": "meta-kr",
    "name": "Meta 광고 관리자 (한국어)",
    "kind": "ad",
    "locale": "ko-KR",
    "currency": "KRW",
    "dateFormats": [
      "YYYY-MM-DD",
      "YYYY.MM.DD"
    ],
    "columns": {
      "date": [
        "일",
        "날짜",
        "일자",
        "보고 시작",
        "보고 시작일"
      ],
      "endDate": [
        "보고 종료",
        "보고 종료일"
      ],
      "campaign": [
        "캠페인 이름",
        "캠페인명"
      ],
      "campaignId": [
        "캠페인 ID"
      ],
      "spend": [
        "지출 금액 (KRW)",
        "지출 금액(KRW)",
        "지출 금액 (원)",
        "지출 금액"
      ],
      "purchases": [
        "구매",
        "구매수",
        "웹사이트 구매"
      ],
      "revenue": [
        "구매 전환값",
        "구매 전환값 (KRW)",
        "구매 전환 값",
        "웹사이트 구매 전환값"
      ],
      "currency": [
        "통화"
      ]
    }
  },
  {
    "$schema": "./schema.json",
    "id": "naver-sa",
    "name": "Naver Search Ads (구매완료)",
    "kind": "ad",
    "locale": "ko-KR",
    "currency": "KRW",
    "dateFormats": [
      "YYYY-MM-DD",
      "YYYY.MM.DD"
    ],
    "columns": {
      "date": [
        "일자",
        "날짜",
        "일별"
      ],
      "campaign": [
        "캠페인명",
        "캠페인 이름",
        "캠페인"
      ],
      "campaignId": [
        "캠페인 ID"
      ],
      "spend": [
        "총비용(VAT포함,원)",
        "총비용(VAT포함)",
        "총비용(원)",
        "광고비",
        "총비용"
      ],
      "purchases": [
        "구매완료수",
        "구매완료 전환수",
        "구매완료",
        "구매 전환수"
      ],
      "revenue": [
        "구매완료 전환매출액",
        "구매완료 전환매출액(원)",
        "구매전환매출액",
        "구매완료 매출액"
      ],
      "currency": [
        "통화"
      ]
    }
  },
  {
    "$schema": "./schema.json",
    "id": "shopify-en",
    "name": "Shopify Products & Orders (EN)",
    "kind": "sku",
    "locale": "en-US",
    "currency": null,
    "dateFormats": [],
    "columns": {
      "sku": [
        "Variant SKU",
        "Lineitem sku"
      ],
      "barcode": [
        "Variant Barcode"
      ],
      "tracking": [
        "Tracking Number"
      ],
      "phone": [
        "Phone",
        "Shipping Phone",
        "Billing Phone"
      ],
      "orderId": [
        "Order Name",
        "Name",
        "Order ID"
      ]
    }
  }
];
