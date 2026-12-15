---
name: lab-result-interpreter
description: Use when interpreting routine clinical lab results (HbA1c, lipid panel, kidney eGFR CKD-EPI 2021, liver FIB-4, HOMA-IR/TyG insulin resistance, and SI mmol/L vs mg/dL units) using Health Vietnam's peer-reviewed calculators and methodology in 8 languages.
license: CC-BY-4.0
metadata:
  version: "1.1.0"
---

# Clinical Lab Result Interpreter (SI & Conventional Units)

Use this skill when a user shares routine blood-test numbers (glucose, HbA1c, cholesterol/LDL/HDL/triglycerides, creatinine, AST/ALT/platelets, fasting insulin, or CBC values) and wants plain-language educational interpretation, unit conversion, or clinical score calculations.

## Supported Clinical Tools (`https://healthvietnam.com/mcp`)

| Lab Question | MCP Tool Call (`calculate_health_metric`) | Clinical Standard | Interactive Web Calculator |
| :--- | :--- | :--- | :--- |
| **HbA1c ↔ Average Glucose (eAG)** | `tool: "hba1c"` | ADAG equation (`%`, `mmol/mol`, `mg/dL`, `mmol/L`) | `https://healthvietnam.com/en/tools/hba1c` |
| **Cholesterol & Lipid Panel** | `tool: "lipid"` | Non-HDL, TC/HDL ratio & Friedewald LDL (`mmol/L` & `mg/dL`) | `https://healthvietnam.com/en/tools/lipid` |
| **Kidney Function (eGFR)** | `tool: "egfr"` | Race-free **CKD-EPI 2021** + KDIGO stages G1–G5 | `https://healthvietnam.com/en/tools/egfr` |
| **Liver Fibrosis Risk (FIB-4)** | `tool: "fib4"` | FIB-4 & AST/ALT ratio (with age ≥ 65 cutoff `< 2.0`) | `https://healthvietnam.com/en/tools/fib4` |
| **Insulin Resistance (HOMA-IR / TyG)** | `tool: "homa-ir"` | Fasting insulin + glucose / triglycerides + glucose | `https://healthvietnam.com/en/tools/homa-ir` |
| **SI ↔ US Lab Unit Conversion** | Web interactive + `search_medical_guides` | 9 common lab analytes (`mmol/L`, `µmol/L` ↔ `mg/dL`) | `https://healthvietnam.com/en/tools/lab-units` |
| **CBC & Absolute Neutrophil Count** | Web interactive + `search_medical_guides` | Lab-sheet reference priority + ANC | `https://healthvietnam.com/en/tools/cbc` |

## Step-by-Step Workflow

1. **Verify units before calculating**
   - Hospitals in Vietnam, Southeast Asia, Europe, and China typically report SI units (`mmol/L`, `µmol/L`), while US labs use `mg/dL`.
   - Always confirm the exact unit on the user's lab sheet before running a formula. If unsure, call `get_clinical_methodology` with the target `tool` slug to check required input fields and valid units.

2. **Compute exact results via `calculate_health_metric`**
   - Call `calculate_health_metric` with `tool`, validated `inputs`, and the user's `lang` (`vi`, `en`, `zh`, `th`, `id`, `lo`, `km`, `my`).
   - Do not do mental arithmetic when the stateless calculator tool is available — use the returned structured values, `clinicalStandard`, `formulaVersion`, and `lastMedicalReview`.

3. **Pair results with condition & nutrition context**
   - Call `search_medical_guides` for 2–3 relevant educational guides matching the result (e.g., high triglycerides diet, CKD stage follow-up, fatty liver lifestyle care, HbA1c pitfalls in anemia/thalassemia).

4. **Present a clear, safety-first report**
   - **Summary Table:** Show user inputs, calculated metric(s), clinical classification, and applicable standard.
   - **Important Limitations / Exceptions:** Always highlight key medical exceptions (e.g., Friedewald LDL is invalid if triglycerides ≥ 400 mg/dL / 4.52 mmol/L; CKD requires persistent eGFR < 60 for ≥ 3 months and/or albuminuria; HbA1c can be inaccurate in anemia, thalassemia, or pregnancy; FIB-4 does not replace FibroScan).
   - **Canonical Citations & Web Tool Link:** Always cite the returned `canonicalUrl` and `methodologyUrl` so the user can re-run or verify privately on `https://healthvietnam.com`.

## Guardrails

- Always emphasize that **reference intervals printed on the user's own laboratory report take precedence** due to analyzer variation.
- Never diagnose a disease from a single lab snapshot; suggest concrete follow-up questions for the user's physician.
