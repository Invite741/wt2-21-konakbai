-- Variant 21: Coworking and Meeting Rooms.
-- The script can be run again: it recreates its own tables from scratch.
DROP TABLE IF EXISTS bookings, room_amenities, amenities, rooms, api_cache CASCADE;

CREATE TABLE rooms (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name           text NOT NULL CHECK (char_length(name) BETWEEN 2 AND 80),
  type           text NOT NULL,
  capacity       integer NOT NULL,
  hourly_rate    numeric(10, 2) NOT NULL,
  floor          integer NOT NULL,
  description    text NOT NULL DEFAULT '' CHECK (char_length(description) <= 300),
  is_active      boolean NOT NULL DEFAULT false,
  bookings_count integer NOT NULL DEFAULT 0,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT rooms_type_check CHECK (type IN ('meeting', 'boardroom', 'coworking', 'phone-booth', 'event')),
  CONSTRAINT rooms_capacity_check CHECK (capacity BETWEEN 1 AND 50),
  CONSTRAINT rooms_hourly_rate_check CHECK (hourly_rate BETWEEN 100 AND 100000),
  CONSTRAINT rooms_floor_check CHECK (floor BETWEEN -2 AND 40),
  CONSTRAINT rooms_bookings_count_check CHECK (bookings_count >= 0),
  CONSTRAINT rooms_phone_booth_check CHECK (type <> 'phone-booth' OR capacity <= 4)
);

CREATE TABLE amenities (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name       text NOT NULL CONSTRAINT amenities_name_unique UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Link table: M:N between rooms and amenities.
CREATE TABLE room_amenities (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  room_id    uuid NOT NULL REFERENCES rooms (id) ON DELETE CASCADE,
  amenity_id bigint NOT NULL REFERENCES amenities (id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT room_amenities_pair_unique UNIQUE (room_id, amenity_id)
);

CREATE TABLE bookings (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id     uuid NOT NULL REFERENCES rooms (id) ON DELETE RESTRICT,
  user_email  text NOT NULL CONSTRAINT bookings_email_check CHECK (user_email LIKE '%_@_%'),
  starts_at   timestamptz NOT NULL,
  ends_at     timestamptz NOT NULL,
  member_type text NOT NULL DEFAULT 'guest',
  projector   boolean NOT NULL DEFAULT false,
  total_price numeric(12, 2) NOT NULL,
  status      text NOT NULL DEFAULT 'confirmed',
  created_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT bookings_period_check CHECK (ends_at >= starts_at + interval '1 hour'),
  CONSTRAINT bookings_member_type_check CHECK (member_type IN ('guest', 'member', 'resident')),
  CONSTRAINT bookings_total_price_check CHECK (total_price >= 0),
  CONSTRAINT bookings_status_check CHECK (status IN ('confirmed', 'cancelled'))
);

-- Successful answers of the external API. They survive a restart of the server.
CREATE TABLE api_cache (
  key        text PRIMARY KEY,
  payload    jsonb NOT NULL,
  fetched_at timestamptz NOT NULL DEFAULT now()
);

-- The room name is unique ignoring case. The same index is used to sort by name.
CREATE UNIQUE INDEX rooms_name_unique ON rooms (lower(name));
CREATE INDEX rooms_type_idx ON rooms (type);
-- room_amenities.room_id is the first column of room_amenities_pair_unique, so it is already indexed.
CREATE INDEX room_amenities_amenity_id_idx ON room_amenities (amenity_id);
-- Foreign key room_id and the search for overlapping bookings of one room.
CREATE INDEX bookings_room_id_starts_at_idx ON bookings (room_id, starts_at);
