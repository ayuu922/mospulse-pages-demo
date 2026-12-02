import type { RegionOptionVM } from '@/types/viewModels/common'

/** 由 grid_base.csv 的实际 district/district_code 生成，请勿手工维护区县列表。 */
export const processedRiskRegionOptions = [
  {
    "id": "guangzhou",
    "label": "广州市"
  },
  {
    "id": "district-440103",
    "label": "荔湾区"
  },
  {
    "id": "district-440104",
    "label": "越秀区"
  },
  {
    "id": "district-440105",
    "label": "海珠区"
  },
  {
    "id": "district-440106",
    "label": "天河区"
  },
  {
    "id": "district-440111",
    "label": "白云区"
  },
  {
    "id": "district-440112",
    "label": "黄埔区"
  },
  {
    "id": "district-440113",
    "label": "番禺区"
  },
  {
    "id": "district-440114",
    "label": "花都区"
  },
  {
    "id": "district-440115",
    "label": "南沙区"
  },
  {
    "id": "district-440117",
    "label": "从化区"
  },
  {
    "id": "district-440118",
    "label": "增城区"
  }
] as const satisfies readonly RegionOptionVM[]

export const processedRiskAssetManifestUrl = '/processed-data/risk/manifest.json'
