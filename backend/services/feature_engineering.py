
from itertools import combinations

import numpy as np

from services.dataset_collector import FEATURE_COLUMNS


EPSILON = 1e-8

FINGER_NAMES = [
    "thumb",
    "index",
    "middle",
    "ring",
    "pinky",
]

FINGERS = [
    [1, 2, 3, 4],
    [5, 6, 7, 8],
    [9, 10, 11, 12],
    [13, 14, 15, 16],
    [17, 18, 19, 20],
]

FINGERTIPS = [4, 8, 12, 16, 20]

JOINT_TRIPLETS = [
    (0, 1, 2),
    (1, 2, 3),
    (2, 3, 4),

    (0, 5, 6),
    (5, 6, 7),
    (6, 7, 8),

    (0, 9, 10),
    (9, 10, 11),
    (10, 11, 12),

    (0, 13, 14),
    (13, 14, 15),
    (14, 15, 16),

    (0, 17, 18),
    (17, 18, 19),
    (18, 19, 20),
]

TIP_PAIRS = list(
    combinations(FINGERTIPS, 2)
)

GEOMETRIC_COLUMNS = []

for hand in range(2):

    GEOMETRIC_COLUMNS.append(
        f"h{hand}_present"
    )

    for a, b, c in JOINT_TRIPLETS:
        GEOMETRIC_COLUMNS.append(
            f"h{hand}_angle_{a}_{b}_{c}"
        )

    for a, b in TIP_PAIRS:
        GEOMETRIC_COLUMNS.append(
            f"h{hand}_tip_distance_{a}_{b}"
        )

    for name in FINGER_NAMES:
        GEOMETRIC_COLUMNS.append(
            f"h{hand}_extension_{name}"
        )

    for tip in FINGERTIPS:
        GEOMETRIC_COLUMNS.append(
            f"h{hand}_wrist_distance_{tip}"
        )


ENHANCED_FEATURE_COLUMNS = (
    list(FEATURE_COLUMNS)
    + GEOMETRIC_COLUMNS
)


def distance(a, b):
    return float(
        np.linalg.norm(a - b)
    )


def joint_angle(a, b, c):
    """
    Menghitung sudut ABC dalam radian,
    kemudian dinormalisasi ke rentang 0-1.
    """

    vector_a = a - b
    vector_c = c - b

    norm_a = np.linalg.norm(vector_a)
    norm_c = np.linalg.norm(vector_c)

    denominator = norm_a * norm_c

    if denominator < EPSILON:
        return 0.0

    cosine = np.dot(
        vector_a,
        vector_c,
    ) / denominator

    cosine = np.clip(
        cosine,
        -1.0,
        1.0,
    )

    angle = np.arccos(cosine)

    return float(angle / np.pi)


def finger_extension(points, finger):
    """
    Rasio jarak pangkal ke ujung jari
    terhadap panjang seluruh segmen jari.
    """

    base = points[finger[0]]
    tip = points[finger[-1]]

    direct_distance = distance(
        base,
        tip,
    )

    total_length = 0.0

    for i in range(len(finger) - 1):

        total_length += distance(
            points[finger[i]],
            points[finger[i + 1]],
        )

    if total_length < EPSILON:
        return 0.0

    ratio = direct_distance / total_length

    return float(
        np.clip(ratio, 0.0, 1.0)
    )


def extract_hand_geometry(points):
    """
    Menghasilkan 36 fitur geometris
    untuk satu tangan.
    """

    if points.shape != (21, 3):
        raise ValueError(
            "Shape landmark harus (21, 3)"
        )

    if not np.isfinite(points).all():
        raise ValueError(
            "Landmark mengandung nilai tidak valid"
        )

    # Slot tangan kosong.
    if not np.any(points):
        return [0.0] * 36

    features = [1.0]

    # 1. Joint angles: 15 fitur.
    for a, b, c in JOINT_TRIPLETS:

        features.append(
            joint_angle(
                points[a],
                points[b],
                points[c],
            )
        )

    # 2. Fingertip distances: 10 fitur.
    for a, b in TIP_PAIRS:

        features.append(
            distance(
                points[a],
                points[b],
            )
        )

    # 3. Finger extension: 5 fitur.
    for finger in FINGERS:

        features.append(
            finger_extension(
                points,
                finger,
            )
        )

    # 4. Wrist-to-fingertip: 5 fitur.
    for tip in FINGERTIPS:

        features.append(
            distance(
                points[0],
                points[tip],
            )
        )

    return features


def enhance_features(raw_features):
    """
    Input:
        126 fitur landmark lama.

    Output:
        198 fitur gabungan.
    """

    raw = np.asarray(
        raw_features,
        dtype=np.float64,
    )

    if raw.shape != (126,):
        raise ValueError(
            f"Expected 126 features, "
            f"got {raw.shape}"
        )

    if not np.isfinite(raw).all():
        raise ValueError(
            "Fitur mengandung nilai tidak valid"
        )

    hands = raw.reshape(2, 21, 3)

    enhanced = raw.tolist()

    for hand_points in hands:

        geometry = extract_hand_geometry(
            hand_points
        )

        enhanced.extend(geometry)

    if len(enhanced) != len(
        ENHANCED_FEATURE_COLUMNS
    ):
        raise ValueError(
            "Jumlah enhanced features tidak sesuai"
        )

    if not np.isfinite(enhanced).all():
        raise ValueError(
            "Enhanced features tidak valid"
        )

    return enhanced


def enhance_dataset(X):
    """
    Transformasi seluruh dataset
    dari 126 menjadi 198 fitur.
    """

    X = np.asarray(
        X,
        dtype=np.float64,
    )

    if X.ndim != 2 or X.shape[1] != 126:
        raise ValueError(
            "Dataset harus memiliki 126 fitur"
        )

    if len(X) == 0:
        return np.empty(
            (0, len(ENHANCED_FEATURE_COLUMNS)),
            dtype=np.float64,
        )

    return np.asarray(
        [
            enhance_features(row)
            for row in X
        ],
        dtype=np.float64,
    )
