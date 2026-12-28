# SemanticShelf production

Deploy the root `docker-compose.yml` from `main` as one Compose service.
Attach the HTTPS domain to `web` on port 3000 with path `/`. In Dokploy,
enable environment file generation and disable volume name randomization.
Nginx resolves the private alias `semanticshelf-catalog-api` to avoid
collisions with other apps on the shared proxy network. The API resolves `database` through the private storage network. Only
the web service needs access to the reverse proxy. Keep administrative
credentials in protected settings and out of the image build contexts.

## Configuration

| Variable | Value |
|---|---|
| `SHELF_VOLUME` | Exact name of a dedicated external Docker volume for the PostgreSQL 17 data directory |
| `POSTGRES_DB` | Catalogue database name using letters, digits and underscores |
| `POSTGRES_USER` | Database owner, distinct from `shelf_api` |
| `POSTGRES_PASSWORD` | Owner password, sent only to PostgreSQL |
| `SHELF_API_PASSWORD` | Separate random 32-byte password encoded as 64 hex characters |
| `OPENAI_API_KEY` | Secret used by the API to embed free-text search queries |
| `OPENAI_EMBEDDING_MODEL` | Model used by the search index, normally `text-embedding-3-large` at 1536 dimensions |

For a new installation, create the volume first with `docker volume create`
and configure its name. Run `docker compose config --quiet` and
`docker compose up --build -d --wait` in the project root. With an empty
volume the database initializes the schema, search migration and read-only
role. Import a catalogue and populate its index separately using the owner
account. There are no automatic paid indexing jobs.

On a populated PostgreSQL volume, initialization scripts do not run again.
A settings change alone does not rotate either database password. Update
the corresponding PostgreSQL role and protected runtime settings together.
The API only needs SELECT on the eight tables listed in
`backend/database/reader.sql`. It cannot read the catalogue request ledger.
Keep the default 384-dimensional E5 vectors for genre predictions.

## Moving an existing catalogue

1. Stop catalogue writers. Take a custom-format `pg_dump` as the owner.
   Keep the dump outside the repository. Check it with `pg_restore --list`.
2. Initialize an isolated PostgreSQL 17 instance with pgvector in a new
   volume. For a full schema restore use the base pgvector image from the
   database Dockerfile without the application initialization scripts.
   Use the same database and owner as the source.
3. Restore into the empty database with `pg_restore --exit-on-error`.
   Confirm the schema and catalogue migration are present. Apply any
   missing migrations using the owner account.
4. Database dumps do not include cluster roles. For a dump with existing
   grants to `shelf_api`, restore with `--no-acl` in the isolated cluster.
   Apply `backend/database/reader.sql` once with `psql -X -v ON_ERROR_STOP=1`
   as the owner and `SHELF_API_PASSWORD` available to the psql process.
   Restore any separate administrative grants explicitly.
5. Compare table counts, row fingerprints, sequences and index coverage
   against the source. Stop the isolated instance before mounting the
   volume in Compose. Only one PostgreSQL server may use a data directory.
6. Start the new stack. Before retiring the old one, verify deep links,
   an exact ISBN lookup, the details and genres of a known book, and
   `POST /api/books/relevant` with and without history. A free-text query
   can incur an embedding charge. ISBN lookups do not call the provider.

## Health and recovery

- `/api/health` checks the HTTP process. `/api/ready` also reads the
  catalogue using the runtime role. The internal API schema and Swagger UI
  are not published by the web service.
- Check `docker compose ps` and the health of all three services.
  A database or API container replacement does not require a fixed IP.
- Roll back by routing the domain to the previous verified stack, or deploy
  a known-good revision with the matching restored volume. Verify readiness
  and data checks before reopening writes. Keep the recovery dump protected.
- The storage volume is external. Treat it as production data during cleanup.
