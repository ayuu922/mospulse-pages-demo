"""Prepare a two-district MosPulse build input for GitHub Pages."""

import argparse
from collections import Counter
import json
from pathlib import Path
import re
import shutil
import tempfile
from zipfile import ZIP_DEFLATED, ZipFile


DISTRICTS = {"440104": "越秀区", "440105": "海珠区"}
ROOT = Path(__file__).resolve().parents[1]
FRONTEND = ROOT / "mosquito-ai-frontend"
FRONTEND_FILES = ("index.html", "package.json", "package-lock.json", "vite.config.ts",
                  "tsconfig.json", "tsconfig.app.json", "tsconfig.node.json",
                  "tsconfig.vitest.json", "env.d.ts")
COUNTS = {
    "risk": {"observationCount": "observationFiles",
             "historicalReconstructionCount": "historicalReconstructionFiles",
             "futureOutlookCount": "futureOutlookFiles"},
    "hotspot": {"gistarCount": "gistarFiles", "lisaCount": "lisaFiles",
                "migrationCount": "migrationFile", "exposureCount": "exposureFile"},
    "microhabitat": {"globalAttributionCount": "globalAttributionFiles",
                     "gridAttributionCount": "gridAttributionFiles", "profileCount": "profileFile",
                     "districtSummaryCount": "districtSummaryFile",
                     "hotspotComparisonCount": "hotspotComparisonFiles",
                     "annualDominantDriverCount": "annualDominantDriverFile"},
    "scene": {"poiCount": "poiFile"},
}


def read_json(path):
    return json.loads(path.read_text(encoding="utf-8-sig"))


def write_json(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":"), allow_nan=False),
                    encoding="utf-8")


def filter_table(table, grid_ids):
    columns = table["columns"]
    checks = {"grid_id": grid_ids, "district_code": DISTRICTS, "district": DISTRICTS.values()}
    constraints = [(columns.index(key), values) for key, values in checks.items() if key in columns]
    return {**table, "rows": [row for row in table["rows"]
                              if all(str(row[index]) in allowed for index, allowed in constraints)]}


def report_shards(shards):
    return {period: {code: by_district[code] for code in DISTRICTS}
            for period, by_district in shards.items()}


def manifest_paths(value):
    if isinstance(value, str):
        yield value
    elif isinstance(value, dict):
        for entry in value.values():
            yield from manifest_paths(entry)


def data_files(manifest):
    return {path for key, value in manifest.items() if key.endswith(("File", "Files"))
            for path in manifest_paths(value) if not path.startswith("/processed-data/")}


def update_counts(module, manifest, sizes, source_counts, priority_counts):
    for key, field in COUNTS.get(module, {}).items():
        manifest[key] = sum(sizes[path] for path in manifest_paths(manifest[field]))
    if module == "decision":
        manifest["priorityCounts"] = {key: priority_counts[key] for key in manifest["priorityCounts"]}
    if module == "risk":
        manifest["reconstructionObservedCount"] = source_counts["observed"]
        manifest["reconstructionSpatialEstimationCount"] = source_counts["spatial_estimation"]
    if module == "scene":
        manifest["poiTypeCounts"] = dict(source_counts)


def decision_examples(root, manifest):
    examples = {}
    for period, file in manifest["districtFiles"].items():
        table = read_json(root / file)
        for row in table["rows"]:
            item = dict(zip(table["columns"], row))
            code = str(item["district_code"])
            year, quarter = item["year"], item["quarter"]
            examples[f"{period}:{code}"] = {
                "question": f"{item['district']}{year}年Q{quarter}的风险概况如何？",
                "answer": (
                    f"该时段覆盖 {item['grid_count']} 个分析网格，"
                    f"平均 Rmax 为 {item['risk_mean']:.3f}，最高为 {item['risk_max']:.3f}。"
                    f"正式热点共 {item['formal_hotspot_count']} 格。"
                    f"指标来源：{'风险展望' if item['risk_source'] == 'future_outlook' else '历史重建'}。"
                ),
            }
    if len(examples) != len(manifest["districtFiles"]) * len(DISTRICTS):
        raise ValueError("Decision examples do not cover all district/period pairs")
    return examples


def crop_data(source, output):
    geometry = read_json(source / "risk/grid-base.geojson")
    grids = {str(feature["properties"]["grid_id"]): str(feature["properties"]["district_code"])
             for feature in geometry["features"]
             if str(feature["properties"]["district_code"]) in DISTRICTS}
    if set(grids.values()) != set(DISTRICTS):
        raise ValueError("Missing demo district in grid geometry")
    regions = None
    catalog_counts = {}
    catalog_fields = {
        "grid_base": ("risk", "gridCount"), "grid_base_geometry": ("risk", "gridCount"),
        "district_boundaries": ("scene", "districtCount"), "grid_features": ("risk", "featureFiles"),
        "monitoring_grid_quarter": ("risk", "observationCount"),
        "risk_reconstruction_grid_quarter": ("risk", "historicalReconstructionCount"),
        "risk_outlook_2026_quarter": ("risk", "futureOutlookCount"),
        "hotspot_gistar_grid_quarter": ("hotspot", "gistarCount"),
        "hotspot_lisa_grid_quarter": ("hotspot", "lisaCount"),
        "hotspot_exposure_quarter": ("hotspot", "exposureCount"),
        "environment_attribution_grid_quarter": ("microhabitat", "gridAttributionCount"),
        "microhabitat_grid_profile": ("microhabitat", "profileCount"),
        "microhabitat_district_summary": ("microhabitat", "districtSummaryCount"),
        "grid_decision_facts": ("decision", "gridFiles"),
        "district_decision_summary": ("decision", "districtFiles"),
        "scene_poi": ("scene", "poiCount"),
    }
    for module in ("risk", "hotspot", "microhabitat", "decision", "report", "scene", "data-center"):
        input_dir, output_dir = source / module, output / module
        manifest = read_json(input_dir / "manifest.json")
        if "gridCount" in manifest:
            manifest["gridCount"] = len(grids)
        if "districtCount" in manifest:
            manifest["districtCount"] = len(DISTRICTS)
        if "regions" in manifest:
            manifest["regions"] = [
                {**region, "label": "演示范围" if region["districtCode"] is None else region["label"]}
                for region in manifest["regions"]
                if region["districtCode"] is None or str(region["districtCode"]) in DISTRICTS
            ]
            if module == "risk":
                regions = manifest["regions"]
        if module == "report":
            manifest["gridFiles"] = report_shards(manifest["gridFiles"])
        sizes = {}
        source_counts, priority_counts = Counter(), Counter()
        for file in sorted(data_files(manifest)):
            data = read_json(input_dir / file)
            if isinstance(data, dict) and "rows" in data:
                data = filter_table(data, grids)
                sizes[file] = len(data["rows"])
                columns = data["columns"]
                if file in manifest.get("historicalReconstructionFiles", {}).values():
                    source_counts.update(row[columns.index("value_source")] for row in data["rows"])
                if module == "scene" and file == manifest["poiFile"]:
                    source_counts.update(row[columns.index("poi_type")] for row in data["rows"])
                if module == "decision" and "recommendation" in columns:
                    for row in data["rows"]:
                        rec = row[columns.index("recommendation")] or {}
                        priority_counts[(rec.get("decision_priority") or {}).get("key")] += 1
                if "top_priority_grids" in columns:
                    index = columns.index("top_priority_grids")
                    for row in data["rows"]:
                        row[index] = [grid for grid in row[index] if grid["grid_id"] in grids]
            elif file == "grid-base.geojson":
                data["features"] = [f for f in data["features"] if f["properties"]["grid_id"] in grids]
            elif file == "district-boundaries.geojson":
                data["features"] = [f for f in data["features"]
                                    if f["properties"]["districtId"].removeprefix("district-") in DISTRICTS]
            elif file == "grid-index.json":
                data = {grid: row for grid, row in data.items() if grid in grids}
                if set(data) != set(grids):
                    raise ValueError("Report index is missing demo grids")
            elif file == "catalog.json":
                for item in data["resources"]:
                    if item["resourceId"] in catalog_counts:
                        item["recordCount"] = catalog_counts[item["resourceId"]]
                        item["spatialScope"] = "演示范围（越秀区、海珠区）"
                    else:
                        item["spatialScope"] = "原始全市数据目录（参考）"
                data["summary"].update(gridCount=len(grids), districtCount=len(DISTRICTS),
                                       totalRecords=sum(item["recordCount"] for item in data["resources"]))
            write_json(output_dir / file, data)
        update_counts(module, manifest, sizes, source_counts, priority_counts)
        for resource, (owner, field) in catalog_fields.items():
            if owner == module:
                value = manifest[field]
                catalog_counts[resource] = (value if isinstance(value, int) else
                                            sum(sizes[path] for path in manifest_paths(value)))
        write_json(output_dir / "manifest.json", manifest)
        if module == "decision":
            write_json(output_dir / "demo-examples.json", decision_examples(output_dir, manifest))
    return regions


def patch(frontend, file, old, new, expected=1):
    path = frontend / file
    content = path.read_text(encoding="utf-8")
    if content.count(old) != expected:
        raise ValueError(f"{file}: frontend source no longer matches the Pages adaptation")
    path.write_text(content.replace(old, new), encoding="utf-8")


def adapt_frontend(frontend, regions):
    patch(frontend, "src/main.ts",
          "import { installAuthGuard, startSessionRevalidation } from './router/authGuard'\n", "")
    patch(frontend, "src/main.ts", "installAuthGuard(router)\n", "")
    patch(frontend, "src/main.ts", "startSessionRevalidation(router)\n", "")
    patch(frontend, "src/router/index.ts", "createWebHistory", "createWebHashHistory", 2)
    router = "src/router/index.ts"
    patch(frontend, router, "    component: () => import('@/views/LoginView.vue'),", "    redirect: '/',")
    header = "src/components/layout/AppHeader.vue"
    patch(frontend, header, '<div class="header-actions">', '<div class="header-actions" v-if="false">')
    patch(frontend, header, "{{ productBrand.subtitle }}", "静态演示 · 越秀区、海珠区")
    patch(frontend, "src/adapters/processedDecisionMapper.ts",
          "districtCode === null ? '广州市'", "districtCode === null ? '演示范围'")
    for file in ("src/config/globalSearchCatalog.ts", "src/config/navigation.ts"):
        patch(frontend, file, "全市风险总览", "演示范围风险总览")
    patch(frontend, "src/map/mapGisWebClientSceneRuntime.ts",
          "globalObject.CESIUM_BASE_URL = '/cesium/'",
          "globalObject.CESIUM_BASE_URL = import.meta.env.BASE_URL + 'cesium/'")
    patch(frontend, "src/services/mosquitoRiskService.ts",
          "'/mock-data/mosquito-risk-grid-2023-2025.csv'",
          "import.meta.env.BASE_URL + 'mock-data/mosquito-risk-grid-2023-2025.csv'")
    for path in (frontend / "src/generated").glob("processed*Manifest.ts"):
        content = path.read_text(encoding="utf-8")
        content = content.replace("= '/processed-data/", "= import.meta.env.BASE_URL + 'processed-data/")
        if path.name == "processedRiskManifest.ts":
            replacement = json.dumps([{k: v for k, v in item.items() if k != "districtCode"}
                                      for item in regions], ensure_ascii=False)
            content, count = re.subn(r"(?s)(processedRiskRegionOptions[^=]*= )\[.*?\]",
                                     lambda match: match[1] + replacement, content)
            if count != 1:
                raise ValueError("Could not replace generated risk region options")
        path.write_text(content, encoding="utf-8")
    scene_repo = "src/repositories/processedSceneRepository.ts"
    patch(frontend, scene_repo, "if (filename.startsWith('/')) return filename",
          "if (filename.startsWith('/')) return import.meta.env.BASE_URL + filename.slice(1)")
    view = "src/views/AiDecisionView.vue"
    patch(frontend, view, "const assistant = useDecisionAssistant",
          "const examples = ref<Record<string, { question: string; answer: string }>>({})\n"
          "const demoExamplesUrl = import.meta.env.BASE_URL + 'processed-data/decision/demo-examples.json'\n"
          "void fetch(demoExamplesUrl).then((response) => {\n"
          "  if (!response.ok) throw new Error('演示示例暂不可用')\n"
          "  return response.json()\n"
          "}).then((data) => { examples.value = data }).catch(() => undefined)\n"
          "const visibleExamples = computed(() => {\n"
          "  const code = selectedRegionId.value.replace('district-', '')\n"
          "  const codes = code === 'guangzhou' ? ['440104', '440105'] : [code]\n"
          "  return codes.map((item) => examples.value[`${selectedQuarterId.value}:${item}`]).filter(Boolean)\n"
          "})\n"
          "const assistant = useDecisionAssistant")
    path = frontend / view
    content = path.read_text(encoding="utf-8")
    start = content.index("      <DecisionConversation ")
    stop = content.index("      <DecisionSupportPanel ", start)
    content = content[:start] + """      <section aria-label="演示示例" class="decision-context-line" style="height:100%; overflow:auto">
        <h2>演示示例</h2>
        <p>根据所选季度的区县决策摘要预生成。公开演示采用固定问答。</p>
        <p v-if="!visibleExamples.length">当前时段的演示示例暂不可用。</p>
        <article v-for="example in visibleExamples" :key="example.question">
          <h3>{{ example.question }}</h3>
          <p>{{ example.answer }}</p>
        </article>
      </section>
""" + content[stop:]
    path.write_text(content, encoding="utf-8")
    for file in ("src/views/HotspotAnalysisView.vue", "src/views/MicrohabitatView.vue"):
        path = frontend / file
        content = path.read_text(encoding="utf-8")
        match = re.search(r"<template>\s*<div[^>]*>", content)
        if not match:
            raise ValueError(f"{file}: could not insert a scope note")
        note = '<p role="note">演示地图为越秀区、海珠区。全市热点迁移及模型归因为原始全市参考。</p>'
        path.write_text(content[:match.end()] + "\n    " + note + content[match.end():], encoding="utf-8")


def prepare(source, output):
    if output == source or source in output.parents or output in source.parents:
        raise ValueError("Choose a separate output directory outside the frontend")
    output.mkdir(parents=True, exist_ok=False)
    for name in FRONTEND_FILES:
        shutil.copy2(source / name, output / name)
    shutil.copytree(source / "src", output / "src",
                    ignore=shutil.ignore_patterns("*.test.ts", "*.spec.ts", ".env*", "*.pem", "*.key", "*.pfx"))
    (output / "public").mkdir()
    shutil.copy2(source / "public/favicon.ico", output / "public/favicon.ico")
    # The processed adapter does not require the full-city legacy mock dataset.
    regions = crop_data(source / "public/processed-data", output / "public/processed-data")
    adapt_frontend(output, regions)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path, help="New output directory, or new .zip archive")
    parser.add_argument("--source", type=Path, default=FRONTEND)
    args = parser.parse_args()
    source, output = args.source.resolve(), args.output.resolve()
    if output.exists():
        parser.error(f"Output already exists: {output}")
    if output == source or source in output.parents or output in source.parents:
        parser.error("Choose a separate output path outside the frontend.")
    if output.suffix.lower() == ".zip":
        output.parent.mkdir(parents=True, exist_ok=True)
        with tempfile.TemporaryDirectory(dir=output.parent) as stage:
            frontend = Path(stage) / "frontend"
            prepare(source, frontend)
            archive_path = Path(stage) / "input.zip"
            with ZipFile(archive_path, "w", ZIP_DEFLATED, compresslevel=3) as archive:
                for path in sorted(frontend.rglob("*")):
                    if path.is_file():
                        archive.write(path, path.relative_to(frontend).as_posix())
            archive_path.replace(output)
    else:
        prepare(source, output)
    print(output)


if __name__ == "__main__":
    main()
