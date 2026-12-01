
from pathlib import Path
import json

import numpy as np
import matplotlib.pyplot as plt
import seaborn as sns

BASE_DIR = Path(__file__).resolve().parent

REPORT_PATH = (
    BASE_DIR / "models" / "training_report.json"
)

OUTPUT_DIR = BASE_DIR / "evaluation"

OUTPUT_DIR.mkdir(parents=True, exist_ok=True)


def main():
    print("=== EVALUASI MODEL BISINDO ===")

    if not REPORT_PATH.exists():
        print("Training report belum ditemukan.")
        return

    # Membaca hasil evaluasi model sebelumnya
    with open(REPORT_PATH, "r", encoding="utf-8") as file:
        report = json.load(file)

    labels = report["labels"]

    matrix = np.array(
        report["confusion_matrix"],
        dtype=int,
    )

    accuracy = report["accuracy"]

    classification = report["classification_report"]

    print(f"\nJumlah kelas: {len(labels)}")
    print(f"Label: {labels}")
    print(f"Data training: {report['train_samples']}")
    print(f"Data testing: {report['test_samples']}")
    print(f"Accuracy: {accuracy * 100:.2f}%")

    # ========================================
    # 1. CONFUSION MATRIX
    # ========================================

    plt.figure(figsize=(8, 6))

    sns.heatmap(
        matrix,
        annot=True,
        fmt="d",
        cmap="Blues",
        xticklabels=labels,
        yticklabels=labels,
        linewidths=0.5,
        cbar=True,
    )

    plt.title(
        "Confusion Matrix - BISINDO Random Forest"
    )

    plt.xlabel("Predicted Label")
    plt.ylabel("Actual Label")

    plt.tight_layout()

    matrix_path = OUTPUT_DIR / "confusion_matrix.png"

    plt.savefig(
        matrix_path,
        dpi=300,
        bbox_inches="tight",
    )

    plt.close()

    # ========================================
    # 2. NORMALIZED CONFUSION MATRIX
    # ========================================

    row_sums = matrix.sum(axis=1, keepdims=True)

    normalized = np.divide(
        matrix,
        row_sums,
        out=np.zeros_like(matrix, dtype=float),
        where=row_sums != 0,
    ) * 100

    plt.figure(figsize=(8, 6))

    sns.heatmap(
        normalized,
        annot=True,
        fmt=".1f",
        cmap="Blues",
        xticklabels=labels,
        yticklabels=labels,
        vmin=0,
        vmax=100,
        linewidths=0.5,
        cbar_kws={"label": "Percentage (%)"},
    )

    plt.title(
        "Normalized Confusion Matrix (%)"
    )

    plt.xlabel("Predicted Label")
    plt.ylabel("Actual Label")

    plt.tight_layout()

    normalized_path = (
        OUTPUT_DIR / "normalized_confusion_matrix.png"
    )

    plt.savefig(
        normalized_path,
        dpi=300,
        bbox_inches="tight",
    )

    plt.close()

    # ========================================
    # 3. CLASSIFICATION METRICS
    # ========================================

    precision = [
        classification[label]["precision"]
        for label in labels
    ]

    recall = [
        classification[label]["recall"]
        for label in labels
    ]

    f1_scores = [
        classification[label]["f1-score"]
        for label in labels
    ]

    x = np.arange(len(labels))
    width = 0.25

    fig, ax = plt.subplots(figsize=(10, 6))

    ax.bar(
        x - width,
        precision,
        width,
        label="Precision",
        color="#3b82f6",
    )

    ax.bar(
        x,
        recall,
        width,
        label="Recall",
        color="#22c55e",
    )

    ax.bar(
        x + width,
        f1_scores,
        width,
        label="F1-Score",
        color="#f59e0b",
    )

    ax.set_title(
        "Classification Performance per Alphabet"
    )

    ax.set_xlabel("Alphabet")
    ax.set_ylabel("Score")

    ax.set_xticks(x)
    ax.set_xticklabels(labels)

    ax.set_ylim(0, 1.1)

    ax.legend()

    ax.grid(
        axis="y",
        linestyle="--",
        alpha=0.3,
    )

    for container in ax.containers:
        ax.bar_label(
            container,
            fmt="%.2f",
            padding=3,
            fontsize=9,
        )

    plt.tight_layout()

    metrics_path = (
        OUTPUT_DIR / "classification_metrics.png"
    )

    plt.savefig(
        metrics_path,
        dpi=300,
        bbox_inches="tight",
    )

    plt.close()

    # ========================================
    # 4. ANALISIS KESALAHAN KLASIFIKASI
    # ========================================

    print("\n=== ANALISIS SETIAP ALFABET ===")

    analysis = []

    for i, actual_label in enumerate(labels):
        total = int(matrix[i].sum())
        correct = int(matrix[i, i])
        incorrect = total - correct

        recall_percentage = (
            correct / total * 100
            if total > 0
            else 0
        )

        print(f"\nHuruf {actual_label}")
        print(f"  Total sampel : {total}")
        print(f"  Benar        : {correct}")
        print(f"  Salah        : {incorrect}")
        print(f"  Recall       : {recall_percentage:.2f}%")

        mistakes = []

        for j, predicted_label in enumerate(labels):

            if i == j:
                continue

            count = int(matrix[i, j])

            if count > 0:
                percentage = (
                    count / total * 100
                    if total > 0
                    else 0
                )

                mistakes.append({
                    "predicted_as": predicted_label,
                    "count": count,
                    "percentage": round(percentage, 2),
                })

        mistakes.sort(
            key=lambda item: item["count"],
            reverse=True,
        )

        if mistakes:
            print("  Kesalahan prediksi:")

            for mistake in mistakes:
                print(
                    f"    {actual_label} -> "
                    f"{mistake['predicted_as']}: "
                    f"{mistake['count']} sampel "
                    f"({mistake['percentage']:.2f}%)"
                )

        else:
            print("  Tidak ada kesalahan prediksi.")

        analysis.append({
            "label": actual_label,
            "total_samples": total,
            "correct": correct,
            "incorrect": incorrect,
            "recall_percentage": round(
                recall_percentage, 2
            ),
            "mistakes": mistakes,
        })

    # ========================================
    # 5. KESALAHAN PALING DOMINAN
    # ========================================

    all_mistakes = []

    for item in analysis:
        for mistake in item["mistakes"]:
            all_mistakes.append({
                "actual": item["label"],
                "predicted": mistake["predicted_as"],
                "count": mistake["count"],
                "percentage": mistake["percentage"],
            })

    all_mistakes.sort(
        key=lambda item: item["count"],
        reverse=True,
    )

    print("\n=== KESALAHAN PALING DOMINAN ===")

    if all_mistakes:
        for index, mistake in enumerate(
            all_mistakes[:5], start=1
        ):
            print(
                f"{index}. "
                f"{mistake['actual']} -> "
                f"{mistake['predicted']}: "
                f"{mistake['count']} sampel "
                f"({mistake['percentage']:.2f}%)"
            )

    else:
        print("Tidak ditemukan kesalahan klasifikasi.")

    # ========================================
    # 6. SIMPAN LAPORAN ANALISIS
    # ========================================

    evaluation_report = {
        "accuracy": accuracy,
        "train_samples": report["train_samples"],
        "test_samples": report["test_samples"],
        "labels": labels,
        "confusion_matrix": matrix.tolist(),
        "normalized_confusion_matrix": (
            normalized.round(2).tolist()
        ),
        "per_class_analysis": analysis,
        "dominant_misclassifications": all_mistakes,
    }

    analysis_path = (
        OUTPUT_DIR / "evaluation_analysis.json"
    )

    analysis_path.write_text(
        json.dumps(evaluation_report, indent=2),
        encoding="utf-8",
    )

    print("\n=== FILE HASIL EVALUASI ===")

    print(f"Confusion Matrix : {matrix_path}")
    print(f"Normalized Matrix: {normalized_path}")
    print(f"Metrics Chart    : {metrics_path}")
    print(f"Analysis Report  : {analysis_path}")

    print("\nEvaluasi selesai!")
    print("Model dan dataset asli tidak diubah.")


if __name__ == "__main__":
    main()
