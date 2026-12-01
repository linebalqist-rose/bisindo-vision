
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
from sklearn.model_selection import GroupShuffleSplit

BASE_DIR = Path(__file__).resolve().parent
DATASET_PATH = BASE_DIR / "data" / "bisindo_dataset.csv"
MODEL_DIR = BASE_DIR / "models"
MODEL_DIR.mkdir(exist_ok=True)

MODEL_PATH = MODEL_DIR / "bisindo_random_forest.joblib"
REPORT_PATH = MODEL_DIR / "training_report.json"

FEATURE_COLUMNS = [
    f"h{hand}_{axis}{i}"
    for hand in range(2)
    for i in range(21)
    for axis in ("x", "y", "z")
]


def main():
    print("=== TRAINING BISINDO RANDOM FOREST ===")

    if not DATASET_PATH.exists():
        print("Dataset belum ditemukan.")
        return

    df = pd.read_csv(DATASET_PATH)

    required = [
        "label",
        "participant_id",
        "session_id",
        *FEATURE_COLUMNS,
    ]

    missing = [col for col in required if col not in df.columns]

    if missing:
        print(f"Kolom tidak ditemukan: {missing}")
        return

    # Jangan gunakan data percobaan.
    df = df[
        ~df["session_id"].astype(str).str.startswith("TEST")
    ].copy()

    if df.empty:
        print(
            "Belum ada dataset final. "
            "Data TEST01/TEST02 tidak digunakan."
        )
        return

    df[FEATURE_COLUMNS] = df[FEATURE_COLUMNS].apply(
        pd.to_numeric, errors="coerce"
    )

    df = df.dropna(subset=required)

    X = df[FEATURE_COLUMNS].to_numpy(dtype=np.float64)
    y = df["label"].astype(str).to_numpy()

    if not np.isfinite(X).all():
        print("Dataset memiliki nilai tidak valid.")
        return

    labels = sorted(set(y))

    print(f"Jumlah sampel: {len(df)}")
    print(f"Jumlah fitur: {X.shape[1]}")
    print(f"Jumlah kelas: {len(labels)}")
    print(f"Label: {labels}")

    if len(labels) < 2:
        print(
            "Training belum dapat dilakukan. "
            "Minimal diperlukan dua kelas alfabet."
        )
        return

    # Pisahkan berdasarkan partisipan.
    groups = df["participant_id"].astype(str)

    if groups.nunique() < 2:
        # Alternatif: pisahkan berdasarkan sesi.
        groups = (
            df["participant_id"].astype(str)
            + "_"
            + df["session_id"].astype(str)
        )

    if groups.nunique() < 2:
        print(
            "Diperlukan minimal dua kelompok data "
            "untuk pemisahan training/testing."
        )
        return

    splitter = GroupShuffleSplit(
        n_splits=20,
        test_size=0.2,
        random_state=42,
    )

    split_found = False

    for train_idx, test_idx in splitter.split(
        X, y, groups=groups
    ):
        train_labels = set(y[train_idx])
        test_labels = set(y[test_idx])

        if (
            train_labels == set(labels)
            and test_labels == set(labels)
        ):
            split_found = True
            break

    if not split_found:
        print(
            "Tidak ditemukan pembagian training/testing "
            "yang mencakup semua kelas pada kedua bagian. "
            "Tambahkan data dari sesi atau partisipan berbeda."
        )
        return

    X_train = X[train_idx]
    X_test = X[test_idx]
    y_train = y[train_idx]
    y_test = y[test_idx]

    print(f"Data training: {len(X_train)}")
    print(f"Data testing: {len(X_test)}")

    model = RandomForestClassifier(
        n_estimators=200,
        max_depth=15,
        min_samples_leaf=2,
        class_weight="balanced",
        random_state=42,
        n_jobs=-1,
    )

    print("Melatih Random Forest...")
    model.fit(X_train, y_train)

    predictions = model.predict(X_test)

    accuracy = accuracy_score(y_test, predictions)

    report = classification_report(
        y_test,
        predictions,
        labels=labels,
        output_dict=True,
        zero_division=0,
    )

    matrix = confusion_matrix(
        y_test,
        predictions,
        labels=labels,
    )

    result = {
        "accuracy": float(accuracy),
        "train_samples": int(len(X_train)),
        "test_samples": int(len(X_test)),
        "labels": labels,
        "feature_count": len(FEATURE_COLUMNS),
        "classification_report": report,
        "confusion_matrix": matrix.tolist(),
    }

    joblib.dump(
        {
            "model": model,
            "feature_columns": FEATURE_COLUMNS,
            "labels": labels,
        },
        MODEL_PATH,
    )

    REPORT_PATH.write_text(
        json.dumps(result, indent=2),
        encoding="utf-8",
    )

    print("\n=== HASIL EVALUASI ===")
    print(f"Accuracy: {accuracy * 100:.2f}%")
    print(classification_report(
        y_test,
        predictions,
        labels=labels,
        zero_division=0,
    ))

    print(f"Model disimpan: {MODEL_PATH}")
    print(f"Laporan disimpan: {REPORT_PATH}")


if __name__ == "__main__":
    main()
