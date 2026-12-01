
import csv
from collections import Counter
from pathlib import Path

DATASET_PATH = Path(__file__).resolve().parent / "data" / "bisindo_dataset.csv"

with DATASET_PATH.open("r", encoding="utf-8", newline="") as file:
    reader = csv.DictReader(file)
    rows = list(reader)
    columns = reader.fieldnames or []

feature_columns = [
    column for column in columns
    if column.startswith(("h0_", "h1_"))
]

print("=== PEMERIKSAAN DATASET BISINDO ===")
print(f"Jumlah sampel: {len(rows)}")
print(f"Jumlah fitur: {len(feature_columns)}")
print(f"Jumlah kolom total: {len(columns)}")

print("\nDistribusi label:")
for label, count in Counter(row["label"] for row in rows).items():
    print(f"  {label}: {count} sampel")

print("\nDistribusi sesi:")
for session, count in Counter(row["session_id"] for row in rows).items():
    print(f"  {session}: {count} sampel")

print("\nPemeriksaan fitur:")
invalid_rows = 0
empty_features = 0

for index, row in enumerate(rows, start=1):
    try:
        values = [float(row[col]) for col in feature_columns]

        if len(values) != 126:
            invalid_rows += 1
            print(f"Baris {index}: jumlah fitur tidak sesuai")

        if all(value == 0 for value in values):
            empty_features += 1

    except (ValueError, TypeError, KeyError):
        invalid_rows += 1
        print(f"Baris {index}: data tidak valid")

print(f"Baris bermasalah: {invalid_rows}")
print(f"Sampel seluruh fitur nol: {empty_features}")

if len(feature_columns) == 126 and invalid_rows == 0 and empty_features == 0:
    print("\nHASIL: Struktur dataset lolos pemeriksaan dasar.")
else:
    print("\nHASIL: Dataset perlu diperiksa kembali.")
