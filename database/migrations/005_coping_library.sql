-- Coping Library: curated self-help techniques, chunked for retrieval.
-- Hybrid search combines vector similarity (embedding) with full-text (tsv).
CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE aura_library_chunks (
  id text PRIMARY KEY,
  slug text NOT NULL,
  title text NOT NULL,
  heading text NOT NULL,
  position integer NOT NULL,
  content text NOT NULL,
  source_name text NOT NULL,
  content_hash text NOT NULL,
  embedding vector(1536) NOT NULL,
  tsv tsvector GENERATED ALWAYS AS (
    setweight(to_tsvector('english', title), 'A') || setweight(to_tsvector('english', content), 'B')
  ) STORED,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT aura_library_chunks_position_valid CHECK (position >= 0),
  CONSTRAINT aura_library_chunks_hash_valid CHECK (content_hash ~ '^[0-9a-f]{64}$')
);

CREATE INDEX aura_library_chunks_slug_idx ON aura_library_chunks (slug);
CREATE INDEX aura_library_chunks_tsv_idx ON aura_library_chunks USING gin (tsv);
CREATE INDEX aura_library_chunks_embedding_idx
  ON aura_library_chunks USING hnsw (embedding vector_cosine_ops);
