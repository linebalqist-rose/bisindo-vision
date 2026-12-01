
from pathlib import Path
import json

import joblib
import numpy as np
import pandas as pd

from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import (
    accuracy_score,
    classification_report,
    confusion_matrix,
)

from services.feature_engineering import (
    FEATURE_COLUMNS,
    ENHANCED_FEATURE_COLUMNS,
    enhance_dataset,
)

from train_model_v2 import load_dataset


BASE_DIR = Path(__file__).resolve().parent

DATASET_PATH = (
    BASE_DIR / "data" / "bisindo_dataset.csv"
)

BASELINE_DIR = BASE_DIR / "backup" / "v1"

BASELINE_DATASET_PATH = (
    BASELINE_DIR / "bisindo_dataset.csv"
)

MODEL_DIR = BASE_DIR / "models"
MODEL_DIR.mkdir(exist_ok=True)

MODEL_V1_PATH = (
    BASELINE_DIR / "bisindo_random_forest.joblib"
)

MODEL_V2_PATH = (
    MODEL_DIR / "bisindo_random_forest_v2.joblib"
)

MODEL_V3_PATH = (
    MODEL_DIR / "bisindo_random_forest_v3.joblib"
)

REPORT_PATH = (
    MODEL_DIR / "training_report_v3.json"
)

LABELS = ["A", "B", "C", "D", "E"]

TRAIN_SESSIONS = ["S01", "S03"]
TEST_SESSION = "S02"


def evaluate(model, X_test, y_test):

    predictions = model.predict(X_test)

    accuracy = accuracy_score(
        y_test,
        predictions,
    )

    report = classification_report(
        y_test,
        predictions,
        labels=LABELS,
        output_dict=True,
        zero_division=0,
    )

    matrix = confusion_matrix(
        y_test,
        predictions,
        labels=LABELS,
    )

    return {
        "accuracy": float(accuracy),
        "classification_report": report,
        "confusion_matrix": matrix.tolist(),
    }


def load_previous_model(path):

    if not path.exists():
        raise FileNotFoundError(
            f"Model tidak ditemukan: {path}"
        )

    bundle = joblib.load(path)

    if bundle["feature_columns"] != list(
        FEATURE_COLUMNS
    ):
        raise ValueError(
            f"Urutan fitur tidak sesuai: {path}"
        )

    return bundle["model"]


def main():

    print("=" * 60)
    print("TRAINING BISINDO RANDOM FOREST V3")
    print("FEATURE ENGINEERING")
    print("=" * 60)

    # ========================================
    # 1. MEMBACA DATASET
    # ========================================

    df = load_dataset(DATASET_PATH)

    baseline_df = load_dataset(
        BASELINE_DATASET_PATH
    )

    print(f"\nDataset final: {len(df)}")

    print("\nDistribusi dataset:")

    print(pd.crosstab(
        df["label"],
        df["session_id"],
        margins=True,
    ))

    # ========================================
    # 2. PEMBAGIAN TRAINING DAN TESTING
    # ========================================

    train_df = df[
        (df["participant_id"] == "P01")
        & df["session_id"].isin(TRAIN_SESSIONS)
    ].copy()

    test_df = baseline_df[
        (baseline_df["participant_id"] == "P01")
        & (baseline_df["session_id"] == TEST_SESSION)
    ].copy()

    if train_df.empty or test_df.empty:
        raise ValueError(
            "Data training atau testing kosong."
        )

    if set(train_df["label"]) != set(LABELS):
        raise ValueError(
            "Training tidak mencakup semua label."
        )

    if set(test_df["label"]) != set(LABELS):
        raise ValueError(
            "Testing tidak mencakup semua label."
        )

    X_train_raw = train_df[
        FEATURE_COLUMNS
    ].to_numpy(dtype=np.float64)

    X_test_raw = test_df[
        FEATURE_COLUMNS
    ].to_numpy(dtype=np.float64)

    y_train = train_df[
        "label"
    ].astype(str).to_numpy()

    y_test = test_df[
        "label"
    ].astype(str).to_numpy()

    print("\n=== PEMBAGIAN DATASET ===")

    print(f"Training sessions: {TRAIN_SESSIONS}")
    print(f"Testing session: {TEST_SESSION}")

    print(f"Data training: {len(X_train_raw)}")
    print(f"Data testing: {len(X_test_raw)}")

    # ========================================
    # 3. FEATURE ENGINEERING
    # ========================================

    print("\n=== FEATURE ENGINEERING ===")

    print("Menghitung fitur geometris...")

    X_train = enhance_dataset(X_train_raw)
    X_test = enhance_dataset(X_test_raw)

    print(f"Training awal : {X_train_raw.shape}")
    print(f"Training baru : {X_train.shape}")

    print(f"Testing awal  : {X_test_raw.shape}")
    print(f"Testing baru  : {X_test.shape}")

    print(f"Fitur lama    : {len(FEATURE_COLUMNS)}")

    print(
        f"Fitur tambahan: "
        f"{len(ENHANCED_FEATURE_COLUMNS) - len(FEATURE_COLUMNS)}"
    )

    print(
        f"Total fitur   : "
        f"{len(ENHANCED_FEATURE_COLUMNS)}"
    )

    if not np.isfinite(X_train).all():
        raise ValueError(
            "Fitur training tidak valid."
        )

    if not np.isfinite(X_test).all():
        raise ValueError(
            "Fitur testing tidak valid."
        )

    # ========================================
    # 4. EVALUASI MODEL V1 DAN V2
    # ========================================

    print("\n=== EVALUASI MODEL SEBELUMNYA ===")

    model_v1 = load_previous_model(
        MODEL_V1_PATH
    )

    model_v2 = load_previous_model(
        MODEL_V2_PATH
    )

    result_v1 = evaluate(
        model_v1,
        X_test_raw,
        y_test,
    )

    result_v2 = evaluate(
        model_v2,
        X_test_raw,
        y_test,
    )

    print(
        f"Accuracy V1: "
        f"{result_v1['accuracy'] * 100:.2f}%"
    )

    print(
        f"Accuracy V2: "
        f"{result_v2['accuracy'] * 100:.2f}%"
    )

    # ========================================
    # 5. TRAINING RANDOM FOREST V3
    # ========================================

    model_v3 = RandomForestClassifier(
        n_estimators=200,
        max_depth=15,
        min_samples_leaf=2,
        class_weight="balanced",
        random_state=42,
        n_jobs=-1,
    )

    print("\nMelatih Random Forest V3...")

    model_v3.fit(
        X_train,
        y_train,
    )

    result_v3 = evaluate(
        model_v3,
        X_test,
        y_test,
    )

    # ========================================
    # 6. HASIL EVALUASI V3
    # ========================================

    print("\n=== HASIL EVALUASI V3 ===")

    print(
        f"Accuracy V3: "
        f"{result_v3['accuracy'] * 100:.2f}%"
    )

    predictions = model_v3.predict(
        X_test
    )

    print(classification_report(
        y_test,
        predictions,
        labels=LABELS,
        zero_division=0,
    ))

    matrix_v3 = np.array(
        result_v3["confusion_matrix"]
    )

    print("Confusion Matrix V3:")

    print(pd.DataFrame(
        matrix_v3,
        index=LABELS,
        columns=LABELS,
    ))

    # ========================================
    # 7. PERBANDINGAN AKURASI
    # ========================================

    print("\n=== PERBANDINGAN AKURASI ===")

    results = {
        "V1": result_v1,
        "V2": result_v2,
        "V3": result_v3,
    }

    for version, result in results.items():

        print(
            f"{version}: "
            f"{result['accuracy'] * 100:.2f}%"
        )

    improvement_v1 = (
        result_v3["accuracy"]
        - result_v1["accuracy"]
    ) * 100

    improvement_v2 = (
        result_v3["accuracy"]
        - result_v2["accuracy"]
    ) * 100

    print(
        f"\nV3 vs V1: "
        f"{improvement_v1:+.2f} poin persentase"
    )

    print(
        f"V3 vs V2: "
        f"{improvement_v2:+.2f} poin persentase"
    )

    # ========================================
    # 8. PERBANDINGAN RECALL
    # ========================================

    print("\n=== PERBANDINGAN RECALL ===")

    recall_comparison = []

    for label in LABELS:

        recall_v1 = result_v1[
            "classification_report"
        ][label]["recall"]

        recall_v2 = result_v2[
            "classification_report"
        ][label]["recall"]

        recall_v3 = result_v3[
            "classification_report"
        ][label]["recall"]

        print(
            f"{label}: "
            f"V1={recall_v1 * 100:.2f}% | "
            f"V2={recall_v2 * 100:.2f}% | "
            f"V3={recall_v3 * 100:.2f}%"
        )

        recall_comparison.append({
            "label": label,
            "recall_v1": float(recall_v1),
            "recall_v2": float(recall_v2),
            "recall_v3": float(recall_v3),
        })

    # ========================================
    # 9. ANALISIS KESALAHAN DOMINAN
    # ========================================

    print("\n=== ANALISIS KESALAHAN ===")

    matrix_v1 = np.array(
        result_v1["confusion_matrix"]
    )

    matrix_v2 = np.array(
        result_v2["confusion_matrix"]
    )

    index = {
        label: i
        for i, label in enumerate(LABELS)
    }

    error_comparison = []

    for actual, predicted in [
        ("B", "E"),
        ("A", "D"),
        ("D", "A"),
        ("B", "D"),
        ("D", "C"),
    ]:

        i = index[actual]
        j = index[predicted]

        count_v1 = int(matrix_v1[i, j])
        count_v2 = int(matrix_v2[i, j])
        count_v3 = int(matrix_v3[i, j])

        print(
            f"{actual} -> {predicted}: "
            f"V1={count_v1} | "
            f"V2={count_v2} | "
            f"V3={count_v3}"
        )

        error_comparison.append({
            "actual": actual,
            "predicted": predicted,
            "errors_v1": count_v1,
            "errors_v2": count_v2,
            "errors_v3": count_v3,
        })

    # ========================================
    # 10. FEATURE IMPORTANCE
    # ========================================

    print("\n=== FEATURE IMPORTANCE ===")

    importance = model_v3.feature_importances_

    feature_ranking = sorted(
        zip(
            ENHANCED_FEATURE_COLUMNS,
            importance,
        ),
        key=lambda item: item[1],
        reverse=True,
    )

    print("\nTop 15 fitur:")

    for rank, (name, score) in enumerate(
        feature_ranking[:15],
        start=1,
    ):

        print(
            f"{rank:02d}. "
            f"{name}: {score:.6f}"
        )

    raw_importance = float(
        importance[:126].sum()
    )

    geometry_importance = float(
        importance[126:].sum()
    )

    print(
        f"\nKontribusi fitur koordinat: "
        f"{raw_importance * 100:.2f}%"
    )

    print(
        f"Kontribusi fitur geometris: "
        f"{geometry_importance * 100:.2f}%"
    )

    # ========================================
    # 11. SIMPAN MODEL V3
    # ========================================

    joblib.dump(
        {
            "version": "v3",
            "model": model_v3,
            "feature_columns": list(
                ENHANCED_FEATURE_COLUMNS
            ),
            "raw_feature_columns": list(
                FEATURE_COLUMNS
            ),
            "feature_engineering": True,
            "labels": LABELS,
        },
        MODEL_V3_PATH,
    )

    # ========================================
    # 12. SIMPAN LAPORAN TRAINING
    # ========================================

    training_report = {
        "version": "v3",
        "accuracy": result_v3["accuracy"],
        "train_samples": int(len(X_train)),
        "test_samples": int(len(X_test)),
        "labels": LABELS,
        "feature_count": len(
            ENHANCED_FEATURE_COLUMNS
        ),
        "raw_feature_count": len(
            FEATURE_COLUMNS
        ),
        "geometric_feature_count": (
            len(ENHANCED_FEATURE_COLUMNS)
            - len(FEATURE_COLUMNS)
        ),
        "train_sessions": TRAIN_SESSIONS,
        "test_sessions": [TEST_SESSION],
        "classification_report": (
            result_v3["classification_report"]
        ),
        "confusion_matrix": (
            result_v3["confusion_matrix"]
        ),
        "model_comparison": results,
        "recall_comparison": recall_comparison,
        "error_comparison": error_comparison,
        "feature_importance": {
            "raw_total": raw_importance,
            "geometric_total": geometry_importance,
            "ranking": [
                {
                    "feature": name,
                    "importance": float(score),
                }
                for name, score in feature_ranking
            ],
        },
    }

    REPORT_PATH.write_text(
        json.dumps(
            training_report,
            indent=2,
        ),
        encoding="utf-8",
    )

    print("\n=== FILE HASIL TRAINING ===")

    print(f"Model V3 : {MODEL_V3_PATH}")
    print(f"Report V3: {REPORT_PATH}")

    print("\nTraining V3 selesai!")
    print("Model V1 dan V2 tidak diubah.")
    print("Dataset asli tidak diubah.")


if __name__ == "__main__":
    main()
