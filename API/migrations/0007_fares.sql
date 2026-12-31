-- What a ride costs, in whole pesos. The limits are also in SHARED/rules.ts.
-- One row, for every pair of stops without its own price.
CREATE TABLE regular_fare (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  pesos INTEGER NOT NULL CHECK (typeof(pesos) = 'integer' AND pesos BETWEEN 1 AND 1000)
);

-- Pairs with their own price. It is the same in both directions, so the lower stop id always comes first:
-- a pair can then never have two prices.
CREATE TABLE special_fares (
  stop_a INTEGER NOT NULL REFERENCES stops (id),
  stop_b INTEGER NOT NULL REFERENCES stops (id),
  pesos INTEGER NOT NULL CHECK (typeof(pesos) = 'integer' AND pesos BETWEEN 1 AND 1000),
  PRIMARY KEY (stop_a, stop_b),
  CHECK (stop_a < stop_b)
) WITHOUT ROWID;

INSERT INTO regular_fare (id, pesos) VALUES (1, 10);
-- Sports Complex and Mintal
INSERT INTO special_fares (stop_a, stop_b, pesos) VALUES (1, 8, 15);
