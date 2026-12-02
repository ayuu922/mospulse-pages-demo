# M8.1 Formal Data Resource and Quality Center Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the `/data` mock management page with a truthful, read-only catalog of MosquitoAI's formal processed resources, metadata, quality checks, and available GIS capabilities.

**Architecture:** A build-time Node generator reads the root project's formal `data/processed` metadata and lightweight file statistics, then emits ignored browser assets under `public/processed-data/data-center/`. A repository loads only those small JSON assets, a mapper converts DTOs to Chinese page ViewModels, and `processedAdapter.loadDataCenter()` supplies the page without inheriting mock data. The existing visual language is retained while upload, fake processing, and fake service-health interactions are removed.

**Tech Stack:** Vue 3 + TypeScript + Pinia-compatible adapter boundary + Vite/Vitest + Node ESM asset scripts + Element Plus.

## Global Constraints

- Do not modify the root MosquitoAI repository, formal processed CSV/GeoJSON, M2–M7 algorithms, or Decision Assistant behavior.
- Do not add dependencies, call DeepSeek, upload data, run ETL queues, publish to IGServer, or create database/report features.
- `public/processed-data/` and `src/generated/` remain generated and ignored.
- Processed mode must never fall back to `mockAdapter`; mock data remains available only under explicit `VITE_DATA_SOURCE=mock`.
- Use official `data_dictionary.csv`, `data_quality_report.md`, and `reproducibility_manifest.json`; never invent quality scores or absolute disk paths.
- Preserve temporal semantics: 2022–2025 historical reconstruction/monitoring, 2026 future outlook, static backgrounds, and pooled Q1–Q4 attribution.

---

### Task 1: Define the catalog contracts and failing mapper tests

**Files:**
- Create: `src/types/processedDataCatalog.ts`
- Create: `src/types/viewModels/dataCenter.ts`
- Create: `src/adapters/processedDataCatalogMapper.ts`
- Test: `src/__tests__/processedDataCatalogMapper.test.ts`

**Interfaces:**
- DTOs model catalog resources, official dictionary rows, quality checks, and system capabilities.
- `mapProcessedDataCatalog(dto): DataCenterPageVM` maps raw DTOs to page labels without recalculating Root rules.

- [ ] **Step 1: Write failing tests** for resource-id uniqueness, role/time-role mapping, `fvc`/`precipitation` naming, population count semantics, official quality status, and capability wording.
- [ ] **Step 2: Run the focused Vitest file** and confirm it fails because the contracts/mapper do not exist.
- [ ] **Step 3: Implement the smallest DTO, VM, and mapper definitions** required by the failing assertions; preserve exact source values and use explicit unavailable/limitation labels.
- [ ] **Step 4: Re-run the focused file** and confirm it passes.

### Task 2: Add the build-time formal catalog generator and validator

**Files:**
- Create: `scripts/generate-processed-data-catalog.mjs`
- Create: `scripts/validate-processed-data-catalog.mjs`
- Modify: `package.json`
- Test: `src/__tests__/processedDataCatalogAssets.test.ts`

**Interfaces:**
- Generator reads root `data/processed` relative to the frontend project, counts actual CSV/JSON/GeoJSON records, parses official dictionary/quality/manifest, and writes `public/processed-data/data-center/{catalog,dictionary,quality,manifest}.json`.
- Validator verifies resource IDs, record-count contracts, primary-key declarations, time semantics, dictionary naming, quality PASS/FAIL values, and generated manifest references.

- [ ] **Step 1: Write failing asset-contract tests** for 7,866 grids, 11 districts, 2022–2025 reconstruction, 2026 outlook only, 20 hotspot periods, 11,820 scene POIs, no `FCV`/`precip_sum`, and no absolute path exposure.
- [ ] **Step 2: Run the focused tests** and confirm failure before generator implementation.
- [ ] **Step 3: Implement generator definitions and streaming file statistics** using relative source resolution, official metadata parsing, deterministic capability declarations, and explicit missing-source errors.
- [ ] **Step 4: Implement validator checks** with non-zero exit on missing files, invalid roles, duplicate IDs, or contradictory counts.
- [ ] **Step 5: Add `data:prepare:data-center` and `data:validate:data-center` to the existing scripts** without changing existing M2–M7 commands.
- [ ] **Step 6: Run data preparation and validation** and confirm generated assets are ignored and checks pass.

### Task 3: Implement repository and adapter boundaries

**Files:**
- Create: `src/repositories/processedDataCatalogRepository.ts`
- Create: `src/generated/processedDataCatalogManifest.ts`
- Modify: `src/adapters/dataAdapter.ts`
- Modify: `src/adapters/processedAdapter.ts`
- Modify: `src/adapters/mockAdapter.ts`
- Modify: `src/adapters/apiAdapter.ts`
- Modify: `src/adapters/index.ts` only if source typing requires it
- Test: `src/__tests__/processedDataCatalogRepository.test.ts`

**Interfaces:**
- `createProcessedDataCatalogRepository(baseUrl)` loads the four small JSON assets once, validates shape, caches successful reads, and exposes an error/empty result rather than mock data.
- `DataAdapter.loadDataCenter()` is required for all adapters; processed uses the formal repository, mock remains an explicit mock implementation, and API returns an explicit offline/unconfigured result.

- [ ] **Step 1: Write failing repository tests** for one-time loading, current asset paths, malformed/missing asset errors, and no invocation of `mockAdapter` in processed mode.
- [ ] **Step 2: Run the focused tests** and confirm failure.
- [ ] **Step 3: Implement repository caching and adapter methods** with typed `AdapterResult<DataCenterPageVM>` handling.
- [ ] **Step 4: Re-run repository/adapter tests** and confirm they pass.

### Task 4: Replace `/data` interactions with a read-only data center

**Files:**
- Modify: `src/views/DataManagementView.vue`
- Modify or create: `src/components/data/DataOverviewCard.vue`, `src/components/data/DataResourcePanel.vue`, `src/components/data/MapServicePanel.vue`, `src/components/data/ProcessingTaskPanel.vue` as needed
- Create if needed: `src/components/data/DataQualityPanel.vue`, `src/components/data/DataDictionaryPanel.vue`
- Test: `src/__tests__/dataCenterView.test.ts`

**Interfaces:**
- View consumes only `DataCenterPageVM`; it does not read CSV/JSON fields, calculate risk/hotspot rules, or call services directly.

- [ ] **Step 1: Write failing component tests** for formal summary, category/filter, resource details, dictionary, quality, historical/outlook semantics, truthful capability states, no upload controls, and no fake task progress/health timers.
- [ ] **Step 2: Run the component tests** and confirm expected failures.
- [ ] **Step 3: Implement the smallest read-only view changes** while retaining existing card/header styling; remove upload dialog, simulated tasks, and simulated health-check actions.
- [ ] **Step 4: Add explicit loading/empty/error states** and ensure stale resources clear when the query changes.
- [ ] **Step 5: Run focused component tests** and confirm they pass.

### Task 5: Regression verification and documentation alignment

**Files:**
- Modify: `docs/PROJECT_CONTEXT.md` or a focused frontend data-center README only if the existing documentation needs the new `/data` contract
- No root files or formal data outputs may be modified

- [ ] **Step 1: Run `npm run data:prepare` and `npm run data:validate`.**
- [ ] **Step 2: Run `npm run test:unit -- --run`, `npm run type-check`, `npm run lint`, `npm run build`, and `git diff --check`.**
- [ ] **Step 3: Inspect Git status** to confirm only the intended frontend source/tests/scripts/plan are changed and generated assets remain ignored.
- [ ] **Step 4: Perform browser checks at 1920×1080, 1440×900, and 1366×900** for resource filtering, details, dictionary, quality, capability cards, no fake upload/task/service behavior, no old field names, no console errors, and no horizontal overflow.
