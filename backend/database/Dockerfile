FROM pgvector/pgvector:pg17@sha256:5b07d56d9dff59b4dcfa6bb385f1870c9c4a2f30389bab4444e8d361e0739061
COPY --chmod=0644 schema.sql /docker-entrypoint-initdb.d/10-schema.sql
COPY --chmod=0644 migrations/001_openai_catalog.sql /docker-entrypoint-initdb.d/20-catalog.sql
COPY --chmod=0644 reader.sql /docker-entrypoint-initdb.d/30-reader.sql
