# Genre prediction

The API image builds the CPU classifier from `app/ml/genre.rs` with Rust and
loads it via Python's `ctypes`. It reuses the repository's trained weights
and genre labels. The final image runs as UID 10001 and needs neither Rust
nor PyTorch. Database access, text search and the embedding provider are
independent of this classifier.

## Testing locally

From this directory, in a Python virtual environment with Python 3.12 and Rust
installed, run the reference tests before compiling the native library.

```sh
python -m pip install -r requirements.txt
python -m pytest -q
build=$(mktemp -d)
rustc --edition 2021 --test app/ml/genre.rs -o "$build/genre-test"
"$build/genre-test"
rustc --edition 2021 --crate-type cdylib -C opt-level=3 -C panic=abort \
  app/ml/genre.rs -o app/ml/libgenre.so
python -m pytest -q
```

With no local `libgenre.so`, development uses the PyTorch reference
and skips the native-only tests. The Docker build always compiles a fresh
library and performs a smoke test with the runtime user.

## Updating the model

The native reader expects little-endian float32 tensors in the exact storage
order of the checked-in model. A different checkpoint will fail validation.
When retraining, check the layer dimensions, tensor order, normalization,
labels and checkpoint digest in `app/ml/native.py`. Compare the complete
four-decimal probability list, tie order and top five genres with the CPU
reference on the full catalogue before releasing a change. The two example
vectors in the tests contain no user data.
