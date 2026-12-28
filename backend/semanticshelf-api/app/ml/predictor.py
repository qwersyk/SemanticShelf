"""Genre ranking shared by the native container and the local reference model."""
import json
from pathlib import Path


ML_DIR = Path(__file__).resolve().parent
GENRES_PATH = ML_DIR / "genres.json"
MODEL_PATH = ML_DIR / "model.pt"
NATIVE_PATH = ML_DIR / "libgenre.so"
GENRES = json.loads(GENRES_PATH.read_text(encoding="utf-8")) if GENRES_PATH.exists() else []


def _load_model():
    if not GENRES or not MODEL_PATH.is_file():
        return None

    if NATIVE_PATH.is_file():
        from .native import NativeGenreModel

        return NativeGenreModel(NATIVE_PATH, MODEL_PATH, len(GENRES))

    # Developers can run the Python reference with requirements.txt.
    import torch
    from .model import BookGenreLMHead

    model = BookGenreLMHead(input_dim=384, num_classes=len(GENRES), hidden_dim=128)
    model.load_state_dict(torch.load(MODEL_PATH, map_location="cpu", weights_only=True))
    model.eval()
    return model


MODEL = _load_model()


def predict_book_genres(vec_input, limit=5):
    if not MODEL or not vec_input:
        return []

    if isinstance(vec_input, str):
        vec = [float(x) for x in vec_input.strip("[]").split(",") if x.strip()]
    else:
        vec = vec_input

    probs = MODEL.predict_probabilities(vec)

    results = []
    for idx, (genre_name, prob) in enumerate(zip(GENRES, probs)):
        results.append({
            "id": idx + 1,
            "name": genre_name,
            "probability": round(prob, 4)
        })

    results.sort(key=lambda x: x["probability"], reverse=True)
    return results[:limit]
