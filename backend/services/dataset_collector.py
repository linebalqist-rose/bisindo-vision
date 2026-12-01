
import csv
from datetime import datetime, timezone
from pathlib import Path

DATA_DIR = Path(__file__).resolve().parent.parent / "data"
DATA_DIR.mkdir(parents=True, exist_ok=True)

DATASET_PATH = DATA_DIR / "bisindo_dataset.csv"

ALLOWED_LABELS = {"A", "B", "C", "D", "E"}

FEATURE_COLUMNS = [
    f"{axis}{i}"
    for hand in range(2)
    for i in range(21)
    for axis in (f"h{hand}_x", f"h{hand}_y", f"h{hand}_z")
]

HEADER = [
    "label",
    "participant_id",
    "session_id",
    "recorded_at",
    "num_hands",
    *FEATURE_COLUMNS,
]


def extract_features(hands):
    """
    Menghasilkan 126 fitur:
    2 tangan x 21 landmark x 3 koordinat.

    Slot tangan:
    0 = Left
    1 = Right

    Tangan yang tidak terdeteksi diisi 0.
    """

    slots = {
        "Left": [0.0] * 63,
        "Right": [0.0] * 63,
    }

    for hand in hands:
        side = hand["handedness"]

        if side not in slots:
            continue

        landmarks = hand["landmarks"]

        if len(landmarks) != 21:
            continue

        wrist = landmarks[0]

        # Normalisasi relatif terhadap pergelangan tangan.
        scale = max(
            (
                (point["x"] - wrist["x"]) ** 2
                + (point["y"] - wrist["y"]) ** 2
            ) ** 0.5
            for point in landmarks
        )

        scale = max(scale, 1e-6)

        features = []

        for point in landmarks:
            features.extend([
                (point["x"] - wrist["x"]) / scale,
                (point["y"] - wrist["y"]) / scale,
                (point["z"] - wrist["z"]) / scale,
            ])

        slots[side] = features

    return slots["Left"] + slots["Right"]


def save_sample(label, participant_id, session_id, hands):
    label = label.upper().strip()
    participant_id = participant_id.strip()
    session_id = session_id.strip()

    if label not in ALLOWED_LABELS:
        raise ValueError("Label harus A, B, C, D, atau E")

    if not participant_id or not session_id:
        raise ValueError("Participant ID dan Session ID wajib diisi")

    if not hands:
        raise ValueError("Tidak ada tangan yang terdeteksi")

    if len(hands) > 2:
        raise ValueError("Maksimal dua tangan")

    features = extract_features(hands)

    file_exists = DATASET_PATH.exists()

    with DATASET_PATH.open(
        "a",
        newline="",
        encoding="utf-8"
    ) as file:
        writer = csv.writer(file)

        if not file_exists or DATASET_PATH.stat().st_size == 0:
            writer.writerow(HEADER)

        writer.writerow([
            label,
            participant_id,
            session_id,
            datetime.now(timezone.utc).isoformat(),
            len(hands),
            *features,
        ])

    return {
        "success": True,
        "label": label,
        "num_hands": len(hands),
        "feature_count": len(features),
    }
