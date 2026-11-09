-- Additive bootstrap for a fresh PostgreSQL database. No DROP, data replacement,
-- or automatic destructive schema synchronization is performed.
CREATE TABLE IF NOT EXISTS users (
  id serial PRIMARY KEY, username text NOT NULL UNIQUE, password text NOT NULL,
  created_at timestamp NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS user_sessions (
  id serial PRIMARY KEY, user_id integer NOT NULL REFERENCES users(id),
  session_token text NOT NULL UNIQUE, expires_at timestamp NOT NULL,
  created_at timestamp NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS documents (
  id serial PRIMARY KEY, filename text NOT NULL, original_name text NOT NULL,
  file_type text NOT NULL, file_size integer NOT NULL, content text NOT NULL,
  is_chunked boolean NOT NULL DEFAULT false, chunk_count integer NOT NULL DEFAULT 1,
  total_words integer NOT NULL, user_id integer REFERENCES users(id),
  uploaded_at timestamp NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS document_chunks (
  id serial PRIMARY KEY, document_id integer NOT NULL REFERENCES documents(id),
  chunk_index integer NOT NULL, content text NOT NULL, word_count integer NOT NULL,
  start_position integer NOT NULL, end_position integer NOT NULL,
  is_modified boolean NOT NULL DEFAULT false, timestamp timestamp NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS chat_sessions (
  id serial PRIMARY KEY, document_id integer NOT NULL REFERENCES documents(id),
  user_id integer REFERENCES users(id), created_at timestamp NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS chat_messages (
  id serial PRIMARY KEY, session_id integer NOT NULL REFERENCES chat_sessions(id),
  role text NOT NULL, content text NOT NULL, timestamp timestamp NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS comparison_sessions (
  id serial PRIMARY KEY, document_a_id integer REFERENCES documents(id),
  document_b_id integer REFERENCES documents(id), user_id integer REFERENCES users(id),
  created_at timestamp NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS comparison_messages (
  id serial PRIMARY KEY, session_id integer NOT NULL REFERENCES comparison_sessions(id),
  role text NOT NULL, content text NOT NULL, timestamp timestamp NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS question_sets (
  id serial PRIMARY KEY, user_id integer NOT NULL REFERENCES users(id),
  name text NOT NULL, questions text[] NOT NULL,
  answer_length text NOT NULL DEFAULT 'medium', depth_level text NOT NULL DEFAULT 'moderate',
  sophistication_level text NOT NULL DEFAULT 'general',
  created_at timestamp NOT NULL DEFAULT now(), updated_at timestamp NOT NULL DEFAULT now()
);
