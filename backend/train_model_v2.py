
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

BASE_DIR = Path(__file__).resolve().parent

DATASET_PATH = (
    BASE_DIR / "data" / "bisindo_dataset.csv"
)

BASELINE_DIR = BASE_DIR / "backup" / "v1"

BASELINE_DATASET_PATH = (
    BASELINE_DIR / "bisindo_dataset.csv"
)

BASELINE_MODEL_PATH = (
    BASELINE_DIR / "bisindo_random_forest.joblib"
)

MODEL_DIR = BASE_DIR / "models"
MODEL_DIR.mkdir(exist_ok=True)

MODEL_PATH = (
    MODEL_DIR / "bisindo_random_forest_v2.joblib"
)

REPORT_PATH = (
    MODEL_DIR / "training_report_v2.json"
)

FEATURE_COLUMNS = [
    f"h{hand}_{axis}{i}"
    for hand in range(2)
    for i in range(21)
    for axis in ("x", "y", "z")
]

LABELS = ["A", "B", "C", "D", "E"]

TRAIN_SESSIONS = ["S01", "S03"]
TEST_SESSION = "S02"


def load_dataset(path):
    if not path.exists():
        raise FileNotFoundError(
            f"File tidak ditemukan: {path}"
        )

    df = pd.read_csv(path)

    required = [
        "label",
        "participant_id",
        "session_id",
        *FEATURE_COLUMNS,
    ]

    missing = [
        col for col in required
        if col not in df.columns
    ]

    if missing:
        raise ValueError(
            f"Kolom tidak ditemukan: {missing}"
        )

    # Hapus data percobaan
    df = df[
        ~df["session_id"]
        .astype(str)
        .str.startswith("TEST")
    ].copy()

    # Validasi fitur numerik
    df[FEATURE_COLUMNS] = df[
        FEATURE_COLUMNS
    ].apply(
        pd.to_numeric,
        errors="coerce",
    )

    if df[required].isna().any().any():
        raise ValueError(
            "Dataset memiliki nilai kosong "
            "atau fitur tidak valid."
        )

    features = df[FEATURE_COLUMNS].to_numpy(
        dtype=np.float64
    )

    if not np.isfinite(features).all():
        raise ValueError(
            "Dataset memiliki nilai non-finite."
        )

    if np.any(np.all(features == 0, axis=1)):
        raise ValueError(
            "Dataset memiliki sampel all-zero."
        )

    if not set(df["label"]).issubset(LABELS):
        raise ValueError(
            "Dataset memiliki label di luar A-E."
        )

    return df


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


def main():
    print("=" * 55)
    print("TRAINING BISINDO RANDOM FOREST V2")
    print("=" * 55)

    # ========================================
    # 1. MEMBACA DATASET
    # ========================================

    df = load_dataset(DATASET_PATH)

    baseline_df = load_dataset(
        BASELINE_DATASET_PATH
    )

    print(f"\nDataset final V2: {len(df)}")
    print(f"Jumlah fitur: {len(FEATURE_COLUMNS)}")

    print("\nDistribusi dataset:")

    print(pd.crosstab(
        df["label"],
        df["session_id"],
        margins=True,
    ))

    # ========================================
    # 2. PEMISAHAN TRAINING DAN TESTING
    # ========================================

    train_df = df[
        (df["participant_id"] == "P01")
        & df["session_id"].isin(TRAIN_SESSIONS)
    ].copy()

    # Gunakan S02 dari backup V1 agar data
    # testing tetap sama persis.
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
            "Data training tidak mencakup A-E."
        )

    if set(test_df["label"]) != set(LABELS):
        raise ValueError(
            "Data testing tidak mencakup A-E."
        )

    X_train = train_df[
        FEATURE_COLUMNS
    ].to_numpy(dtype=np.float64)

    y_train = train_df[
        "label"
    ].astype(str).to_numpy()

    X_test = test_df[
        FEATURE_COLUMNS
    ].to_numpy(dtype=np.float64)

    y_test = test_df[
        "label"
    ].astype(str).to_numpy()

    print("\n=== PEMBAGIAN DATASET ===")

    print(f"Training sessions: {TRAIN_SESSIONS}")
    print(f"Testing session: {TEST_SESSION}")

    print(f"Data training: {len(X_train)}")
    print(f"Data testing: {len(X_test)}")

    print("\nDistribusi training:")
    print(train_df["label"].value_counts().sort_index())

    print("\nDistribusi testing:")
    print(test_df["label"].value_counts().sort_index())

    # ========================================
    # 3. EVALUASI BASELINE V1
    # ========================================

    if not BASELINE_MODEL_PATH.exists():
        raise FileNotFoundError(
            "Backup model V1 tidak ditemukan."
        )

    baseline_bundle = joblib.load(
        BASELINE_MODEL_PATH
    )

    if (
        baseline_bundle["feature_columns"]
        != FEATURE_COLUMNS
    ):
        raise ValueError(
            "Urutan fitur model V1 tidak sesuai."
        )

    baseline_model = baseline_bundle["model"]

    baseline_result = evaluate(
        baseline_model,
        X_test,
        y_test,
    )

    print("\n=== BASELINE V1 ===")

    print(
        f"Accuracy V1: "
        f"{baseline_result['accuracy'] * 100:.2f}%"
    )

    # ========================================
    # 4. TRAINING MODEL V2
    # ========================================

    model = RandomForestClassifier(
        n_estimators=200,
        max_depth=15,
        min_samples_leaf=2,
        class_weight="balanced",
        random_state=42,
        n_jobs=-1,
    )

    print("\nMelatih Random Forest V2...")

    model.fit(X_train, y_train)

    result = evaluate(
        model,
        X_test,
        y_test,
    )

    # ========================================
    # 5. HASIL EVALUASI V2
    # ========================================

    print("\n=== HASIL EVALUASI V2 ===")

    print(
        f"Accuracy V2: "
        f"{result['accuracy'] * 100:.2f}%"
    )

    predictions = model.predict(X_test)

    print(classification_report(
        y_test,
        predictions,
        labels=LABELS,
        zero_division=0,
    ))

    matrix = np.array(
        result["confusion_matrix"]
    )

    print("Confusion Matrix:")

    print(pd.DataFrame(
        matrix,
        index=LABELS,
        columns=LABELS,
    ))

    # ========================================
    # 6. PERBANDINGAN V1 DAN V2
    # ========================================

    accuracy_v1 = baseline_result["accuracy"]
    accuracy_v2 = result["accuracy"]

    improvement = (
        accuracy_v2 - accuracy_v1
    ) * 100

    print("\n=== PERBANDINGAN MODEL ===")

    print(f"Accuracy V1 : {accuracy_v1 * 100:.2f}%")
    print(f"Accuracy V2 : {accuracy_v2 * 100:.2f}%")

    print(
        f"Perubahan   : "
        f"{improvement:+.2f} poin persentase"
    )

    comparison = []

    print("\nRecall setiap alfabet:")

    for label in LABELS:

        recall_v1 = baseline_result[
            "classification_report"
        ][label]["recall"]

        recall_v2 = result[
            "classification_report"
        ][label]["recall"]

        difference = (
            recall_v2 - recall_v1
        ) * 100

        print(
            f"{label}: "
            f"{recall_v1 * 100:.2f}% -> "
            f"{recall_v2 * 100:.2f}% "
            f"({difference:+.2f} poin)"
        )

        comparison.append({
            "label": label,
            "recall_v1": float(recall_v1),
            "recall_v2": float(recall_v2),
            "difference_percentage_points": (
                float(difference)
            ),
        })

    # ========================================
    # 7. ANALISIS KESALAHAN DOMINAN
    # ========================================

    matrix_v1 = np.array(
        baseline_result["confusion_matrix"]
    )

    index = {
        label: i
        for i, label in enumerate(LABELS)
    }

    print("\n=== ANALISIS KESALAHAN ===")

    error_comparison = []

    for actual, predicted in [
        ("B", "E"),
        ("A", "D"),
        ("D", "A"),
        ("B", "D"),
    ]:

        i = index[actual]
        j = index[predicted]

        old_count = int(matrix_v1[i, j])
        new_count = int(matrix[i, j])

        print(
            f"{actual} -> {predicted}: "
            f"{old_count} -> {new_count} sampel"
        )

        error_comparison.append({
            "actual": actual,
            "predicted": predicted,
            "errors_v1": old_count,
            "errors_v2": new_count,
        })

    # ========================================
    # 8. SIMPAN MODEL V2
    # ========================================

    joblib.dump(
        {
            "model": model,
            "feature_columns": FEATURE_COLUMNS,
            "labels": LABELS,
        },
        MODEL_PATH,
    )

    # ========================================
    # 9. SIMPAN LAPORAN TRAINING
    # ========================================

    training_report = {
        "version": "v2",
        "accuracy": accuracy_v2,
        "train_samples": int(len(X_train)),
        "test_samples": int(len(X_test)),
        "labels": LABELS,
        "feature_count": len(FEATURE_COLUMNS),
        "train_sessions": TRAIN_SESSIONS,
        "test_sessions": [TEST_SESSION],
        "classification_report": (
            result["classification_report"]
        ),
        "confusion_matrix": (
            result["confusion_matrix"]
        ),
        "baseline": baseline_result,
        "accuracy_improvement_percentage_points": (
            float(improvement)
        ),
        "recall_comparison": comparison,
        "error_comparison": error_comparison,
    }

    REPORT_PATH.write_text(
        json.dumps(
            training_report,
            indent=2,
        ),
        encoding="utf-8",
    )

    print("\n=== FILE HASIL TRAINING ===")

    print(f"Model V2: {MODEL_PATH}")
    print(f"Report V2: {REPORT_PATH}")

    print("\nTraining V2 selesai!")
    print("Model V1 tidak diubah.")


if __name__ == "__main__":
    main()
