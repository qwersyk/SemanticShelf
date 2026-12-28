FROM rust:1.94.1-slim-bookworm AS classifier
WORKDIR /build
COPY app/ml/genre.rs ./
RUN rustc --edition 2021 --test genre.rs -o genre-test && ./genre-test \
    && rustc --edition 2021 --crate-type cdylib -C opt-level=3 -C strip=symbols \
       -C panic=abort genre.rs -o libgenre.so

FROM python:3.12-slim
WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
COPY requirements-runtime.txt ./
RUN pip install --no-cache-dir -r requirements-runtime.txt && pip check
COPY app ./app
COPY --from=classifier /build/libgenre.so ./app/ml/libgenre.so
RUN chmod -R a+rX /app/app
USER 10001:10001
RUN python -c "from app.ml.predictor import predict_book_genres; assert len(predict_book_genres([0.0]*384)) == 5"

EXPOSE 8000
HEALTHCHECK --interval=60s --timeout=5s --start-period=15s --start-interval=3s --retries=3 \
    CMD ["python", "-c", "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/api/ready',timeout=4).close()"]
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--no-access-log"]
