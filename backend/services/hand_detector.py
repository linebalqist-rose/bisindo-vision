
import cv2
import mediapipe as mp
import numpy as np

from pathlib import Path
from mediapipe.tasks import python
from mediapipe.tasks.python import vision

MODEL_PATH = (
    Path(__file__).resolve().parent.parent
    / "models"
    / "hand_landmarker.task"
)

base_options = python.BaseOptions(
    model_asset_path=str(MODEL_PATH)
)

options = vision.HandLandmarkerOptions(
    base_options=base_options,
    running_mode=vision.RunningMode.IMAGE,
    num_hands=2,
    min_hand_detection_confidence=0.5,
    min_hand_presence_confidence=0.5,
)

detector = vision.HandLandmarker.create_from_options(options)


def detect_hands(image_bytes):
    image_array = np.frombuffer(image_bytes, np.uint8)
    frame = cv2.imdecode(image_array, cv2.IMREAD_COLOR)

    if frame is None:
        raise ValueError("Gambar tidak valid")

    rgb_frame = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)

    mp_image = mp.Image(
        image_format=mp.ImageFormat.SRGB,
        data=rgb_frame
    )

    result = detector.detect(mp_image)

    hands = []

    for index, landmarks in enumerate(result.hand_landmarks):
        points = []

        for landmark in landmarks:
            points.append({
                "x": landmark.x,
                "y": landmark.y,
                "z": landmark.z
            })

        handedness = "Unknown"

        if index < len(result.handedness):
            handedness = result.handedness[index][0].category_name

        hands.append({
            "handedness": handedness,
            "landmarks": points
        })

    return {
        "detected": len(hands) > 0,
        "num_hands": len(hands),
        "hands": hands
    }
