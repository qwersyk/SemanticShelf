"""Regression examples from the CPU reference, independent of production data."""
from concurrent.futures import ThreadPoolExecutor

import pytest

from app.ml import predictor
from app.ml.native import NativeGenreModel, load_tensors


ZERO = [0.0] * 384
RAMP = [((i % 19) - 9) / 128 for i in range(384)]
REFERENCE = [
    (ZERO, [
        (5, 0.6029), (1, 0.1079), (2, 0.0905), (9, 0.0717), (6, 0.0534),
        (4, 0.0323), (3, 0.0241), (10, 0.0084), (7, 0.0066), (8, 0.0023),
    ]),
    (RAMP, [
        (9, 0.8865), (3, 0.0441), (1, 0.0220), (4, 0.0180), (6, 0.0121),
        (5, 0.0099), (2, 0.0023), (10, 0.0020), (7, 0.0016), (8, 0.0015),
    ]),
]


@pytest.mark.parametrize("values,expected", REFERENCE)
def test_ranking_and_limits(values, expected):
    result = predictor.predict_book_genres(values, limit=10)
    assert [(r["id"], r["probability"]) for r in result] == expected
    assert [r["name"] for r in result] == [predictor.GENRES[i - 1] for i, _ in expected]
    assert predictor.predict_book_genres(str(values)) == result[:5]


def test_checkpoint_pin(tmp_path):
    load_tensors(predictor.MODEL_PATH)
    bad = tmp_path / "model.pt"
    bad.write_bytes(predictor.MODEL_PATH.read_bytes() + b"changed")
    with pytest.raises(ValueError, match="checkpoint"):
        load_tensors(bad)


@pytest.fixture()
def native():
    if not predictor.NATIVE_PATH.is_file():
        pytest.skip("Compile libgenre.so to exercise the native runtime")
    assert isinstance(predictor.MODEL, NativeGenreModel)
    return predictor.MODEL


def test_bad_input(native):
    for values in (ZERO[:-1], ZERO + [1], [float("inf")] * 384, [float("nan")] * 384):
        with pytest.raises(ValueError):
            native.predict_probabilities(values)
    with pytest.raises(ValueError, match="different sizes"):
        NativeGenreModel(predictor.NATIVE_PATH, predictor.MODEL_PATH, 9)


def test_native_is_reentrant(native):
    examples = [ZERO, RAMP] * 12
    expected = [native.predict_probabilities(x) for x in examples]
    with ThreadPoolExecutor(max_workers=4) as executor:
        assert list(executor.map(native.predict_probabilities, examples)) == expected
