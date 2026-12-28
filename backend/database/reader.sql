-- Run with psql as the catalogue owner after the schema and catalogue migration.
-- Read the password from the container environment. Never pass it on the CLI.
\set ON_ERROR_STOP on
\getenv api_password SHELF_API_PASSWORD
BEGIN;
CREATE ROLE shelf_api LOGIN PASSWORD :'api_password' NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION;
\unset api_password
ALTER ROLE shelf_api SET default_transaction_read_only = on;
ALTER ROLE shelf_api SET statement_timeout = '30s';
ALTER ROLE shelf_api SET idle_in_transaction_session_timeout = '30s';
GRANT USAGE ON SCHEMA semanticshelf TO shelf_api;
GRANT SELECT ON
    semanticshelf.author, semanticshelf.book, semanticshelf.book_author,
    semanticshelf.embedding, semanticshelf.genre, semanticshelf.book_description_version,
    semanticshelf.book_enrichment, semanticshelf.book_search_document
TO shelf_api;
COMMIT;
