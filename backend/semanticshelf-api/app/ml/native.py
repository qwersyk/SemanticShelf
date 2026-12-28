"""Read the pinned state dict as raw tensor storage, without unpickling it."""
import ctypes
import hashlib
import math
from pathlib import Path
import sys
import zipfile


CHECKPOINT_SHA256 = "de98dee0bf819b9938235b42a53427ace18f7b0f13a44f469624245dd980f256"
# Linear, normalisation, linear, linear. Each stores weights then biases.
TENSOR_SIZES = (128 * 384, 128, 128, 128, 64 * 128, 64, 10 * 64, 10)
INPUT_SIZE = 384
CLASSES = 10
PARAMETERS = sum(TENSOR_SIZES)
Float = ctypes.c_float


def load_tensors(path):
    # Storage order is specific to the checked-in model. A retrained checkpoint
    # must be validated against its PyTorch reference before changing this pin.
    with Path(path).open("rb") as source:
        if hashlib.sha256(source.read()).hexdigest() != CHECKPOINT_SHA256:
            raise ValueError("Unrecognised genre checkpoint. Verify storage layout and parity.")
        with zipfile.ZipFile(source) as archive:
            if archive.read("model/byteorder") != b"little" or sys.byteorder != "little":
                raise ValueError("The genre checkpoint requires a little-endian host")
            data = bytearray()
            for index, n in enumerate(TENSOR_SIZES):
                item = archive.getinfo(f"model/data/{index}")
                if item.file_size != n * ctypes.sizeof(Float):
                    raise ValueError("Unexpected genre tensor dimensions")
                data.extend(archive.read(item))
    return (Float * PARAMETERS).from_buffer_copy(data)


class NativeGenreModel:
    def __init__(self, library, checkpoint, classes):
        if classes != CLASSES:
            raise ValueError("The genre labels and classifier have different sizes")
        self._weights = load_tensors(checkpoint)
        self._predict = ctypes.CDLL(str(library)).book_genres
        self._predict.argtypes = [ctypes.POINTER(Float), ctypes.c_size_t] * 3
        self._predict.restype = ctypes.c_int

    def predict_probabilities(self, values):
        if len(values) != INPUT_SIZE or not all(math.isfinite(x) for x in values):
            raise ValueError("Expected 384 finite numbers")
        x = (Float * INPUT_SIZE)(*values)
        scores = (Float * CLASSES)()
        status = self._predict(x, len(x), self._weights, len(self._weights), scores, len(scores))
        if status:
            raise ValueError("The genre classifier rejected the input")
        return list(scores)
