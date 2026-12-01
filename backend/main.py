
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi import File, UploadFile, HTTPException
from pydantic import BaseModel, Field

from services.hand_detector import detect_hands
from services.dataset_collector import save_sample
from services.predictor import predict_gesture, is_model_loaded


app = FastAPI(title="BISINDO Vision API")


app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ],
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["*"],
)


@app.get("/")
def home():
    return {
        "message": "BISINDO Vision API",
        "status": "running"
    }


@app.get("/health")
def health():
    return {
        "status": "ok",
        "model_loaded": is_model_loaded()
    }


@app.post("/detect")
async def detect(file: UploadFile = File(...)):
    try:
        image_bytes = await file.read()
        return detect_hands(image_bytes)

    except ValueError as error:
        raise HTTPException(
            status_code=400,
            detail=str(error)
        )


class LandmarkData(BaseModel):
    x: float
    y: float
    z: float


class HandData(BaseModel):
    handedness: str
    landmarks: list[LandmarkData] = Field(
        min_length=21,
        max_length=21
    )


class CollectRequest(BaseModel):
    label: str
    participant_id: str
    session_id: str
    hands: list[HandData] = Field(
        min_length=1,
        max_length=2
    )


@app.post("/collect")
async def collect_dataset(request: CollectRequest):
    try:
        result = save_sample(
            label=request.label,
            participant_id=request.participant_id,
            session_id=request.session_id,
            hands=[
                hand.model_dump()
                for hand in request.hands
            ],
        )

        return result

    except ValueError as error:
        raise HTTPException(
            status_code=400,
            detail=str(error),
        )


@app.post("/predict")
async def predict(file: UploadFile = File(...)):
    if not is_model_loaded():
        raise HTTPException(
            status_code=503,
            detail="Model Random Forest belum dimuat"
        )

    try:
        image_bytes = await file.read()

        detection = detect_hands(image_bytes)

        prediction = predict_gesture(
            detection["hands"]
        )

        return {
            **detection,
            **prediction,
        }

    except ValueError as error:
        raise HTTPException(
            status_code=400,
            detail=str(error)
        )
