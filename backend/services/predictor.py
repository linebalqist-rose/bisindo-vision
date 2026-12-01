
from pathlib import Path

import joblib
import numpy as np
import pandas as pd

from services.dataset_collector import (
    extract_features,
    FEATURE_COLUMNS,
)

from services.feature_engineering import (
    enhance_features,
    ENHANCED_FEATURE_COLUMNS,
)


# ========================================
# KONFIGURASI MODEL
# ========================================

MODEL_VERSION = "v3"

MODEL_DIR = (
    Path(__file__).resolve().parent.parent
    / "models"
)

MODEL_FILES = {
    "v1": "bisindo_random_forest.joblib",
    "v2": "bisindo_random_forest_v2.joblib",
    "v3": "bisindo_random_forest_v3.joblib",
}

MODEL_PATH = MODEL_DIR / MODEL_FILES[MODEL_VERSION]

CONFIDENCE_THRESHOLD = 0.70

model = None

model_feature_columns = []

use_feature_engineering = False


# ========================================
# LOAD MODEL
# ========================================

def load_model():

    global model
    global model_feature_columns
    global use_feature_engineering

    model = None
    model_feature_columns = []
    use_feature_engineering = False

    if not MODEL_PATH.exists():

        print("[BISINDO] Model belum tersedia")
        print("[BISINDO] Path:", MODEL_PATH)

        return False

    model_bundle = joblib.load(MODEL_PATH)

    if isinstance(model_bundle, dict):

        loaded_model = model_bundle["model"]

        model_feature_columns = list(
            model_bundle.get(
                "feature_columns",
                FEATURE_COLUMNS,
            )
        )

    else:

        loaded_model = model_bundle

        model_feature_columns = list(
            FEATURE_COLUMNS
        )

    if hasattr(
        loaded_model,
        "feature_names_in_",
    ):

        model_feature_columns = list(
            loaded_model.feature_names_in_
        )

    if not hasattr(
        loaded_model,
        "predict_proba",
    ):

        raise ValueError(
            "Model tidak mendukung predict_proba"
        )

    # ========================================
    # IDENTIFIKASI JENIS FITUR
    # ========================================

    raw_columns = list(FEATURE_COLUMNS)

    enhanced_columns = list(
        ENHANCED_FEATURE_COLUMNS
    )

    if (
        len(model_feature_columns)
        == len(enhanced_columns)
        and set(model_feature_columns)
        == set(enhanced_columns)
    ):

        use_feature_engineering = True

    elif (
        len(model_feature_columns)
        == len(raw_columns)
        and set(model_feature_columns)
        == set(raw_columns)
    ):

        use_feature_engineering = False

    else:

        raise ValueError(
            "Kolom fitur model tidak sesuai"
        )

    if (
        loaded_model.n_features_in_
        != len(model_feature_columns)
    ):

        raise ValueError(
            "Jumlah fitur model tidak sesuai"
        )

    model = loaded_model

    print("=" * 50)

    print(
        "[BISINDO] Random Forest berhasil dimuat"
    )

    print(
        "[BISINDO] Model version:",
        MODEL_VERSION.upper(),
    )

    print(
        "[BISINDO] Label:",
        list(model.classes_),
    )

    print(
        "[BISINDO] Jumlah fitur:",
        len(model_feature_columns),
    )

    print(
        "[BISINDO] Feature engineering:",
        use_feature_engineering,
    )

    print(
        "[BISINDO] Confidence threshold:",
        CONFIDENCE_THRESHOLD,
    )

    print("=" * 50)

    return True


# ========================================
# MODEL STATUS
# ========================================

def is_model_loaded():

    return model is not None


# ========================================
# PREDIKSI GESTUR
# ========================================

def predict_gesture(hands):

    if model is None:

        raise ValueError(
            "Model belum dimuat"
        )

    if not hands:

        return {
            "detected": False,
            "prediction": None,
            "confidence": 0.0,
            "accepted": False,
            "message": "Tangan tidak terdeteksi",
        }

    # ========================================
    # 1. EKSTRAKSI FITUR DASAR
    # ========================================

    raw_features = extract_features(hands)

    if len(raw_features) != 126:

        raise ValueError(
            "Jumlah fitur dasar tidak valid"
        )

    if not np.isfinite(raw_features).all():

        raise ValueError(
            "Fitur mengandung nilai tidak valid"
        )

    if not np.any(raw_features):

        return {
            "detected": True,
            "prediction": None,
            "confidence": 0.0,
            "accepted": False,
            "message": "Landmark tangan tidak valid",
        }

    # ========================================
    # 2. FEATURE ENGINEERING
    # ========================================

    if use_feature_engineering:

        features = enhance_features(
            raw_features
        )

        columns = ENHANCED_FEATURE_COLUMNS

    else:

        features = raw_features

        columns = FEATURE_COLUMNS

    if len(features) != len(columns):

        raise ValueError(
            "Jumlah fitur prediksi tidak sesuai"
        )

    if not np.isfinite(features).all():

        raise ValueError(
            "Fitur prediksi tidak valid"
        )

    # ========================================
    # 3. PERSIAPAN INPUT MODEL
    # ========================================

    input_data = pd.DataFrame(
        [features],
        columns=columns,
    )

    input_data = input_data[
        model_feature_columns
    ]

    if not hasattr(
        model,
        "feature_names_in_",
    ):

        input_data = input_data.to_numpy(
            dtype=float
        )

    # ========================================
    # 4. RANDOM FOREST PREDICTION
    # ========================================

    probabilities = model.predict_proba(
        input_data
    )[0]

    best_index = int(
        np.argmax(probabilities)
    )

    prediction = str(
        model.classes_[best_index]
    )

    confidence = float(
        probabilities[best_index]
    )

    accepted = (
        confidence >= CONFIDENCE_THRESHOLD
    )

    # ========================================
    # 5. RESPONSE
    # ========================================

    return {
        "detected": True,

        "prediction": (
            prediction if accepted else None
        ),

        "candidate": prediction,

        "confidence": round(
            confidence,
            4,
        ),

        "accepted": accepted,

        "message": (
            "Gestur berhasil dikenali"
            if accepted
            else "Gestur belum cukup meyakinkan"
        ),

        "probabilities": {
            str(label): round(
                float(probability),
                4,
            )

            for label, probability in zip(
                model.classes_,
                probabilities,
            )
        },
    }


load_model()
