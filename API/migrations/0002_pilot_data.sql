INSERT INTO stops (id, name, description, sort_order) VALUES
  (1, 'Sports Complex', 'Sports Complex', 1),
  (2, 'CSM', 'College of Science and Mathematics', 2),
  (3, 'Carim', 'Center for the Advancement of Research in Mindanao', 3),
  (4, 'Cultural Complex', 'Cultural Complex', 4),
  (5, 'CHSS/Admin', 'College of Humanities and Social Sciences or Admin Building', 5),
  (6, 'Kalimudan', 'Kalimudan', 6),
  (7, 'Basak', 'Basak', 7),
  (8, 'Mintal', 'Mintal', 8);

-- Tricycles stay in the system but are switched off for the ikot-only pilot.
INSERT INTO vehicles (id, plate_number, body_number, type, is_active) VALUES
  (1, 'VFK307', '01', 'ikot', 1),
  (2, 'GAP670', '02', 'ikot', 1),
  (3, 'ABX123', 'T1', 'toda', 0),
  (4, 'TDA456', 'T2', 'toda', 0);
