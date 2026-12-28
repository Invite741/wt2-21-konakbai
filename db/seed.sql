-- 12 rooms, 8 amenities, 11 bookings. All emails are invented (example.com).
INSERT INTO amenities (name) VALUES
  ('projector'),
  ('whiteboard'),
  ('tv-screen'),
  ('video-conference'),
  ('wifi'),
  ('air-conditioning'),
  ('coffee'),
  ('standing-desks');

INSERT INTO rooms (id, name, type, capacity, hourly_rate, floor, description, is_active) VALUES
  ('8ee89d57-8dd9-4fa1-8848-fc34f8c0703a', 'Alatau Boardroom', 'boardroom', 16, 9000, 5, 'Large boardroom with a panoramic view for board meetings and client presentations.', true),
  ('52957d33-cdcb-47b8-bd1f-53ca2d352b03', 'Baiterek Meeting Room', 'meeting', 8, 4500, 3, 'Mid-size meeting room for team planning and workshops.', true),
  ('c75a0d66-e705-414b-84be-50548299f513', 'Charyn Meeting Room', 'meeting', 6, 3500, 3, 'Quiet room with a wall TV for screen sharing.', true),
  ('dc813268-4585-4a7c-89ee-9d87fbff7816', 'Focus Booth 1', 'phone-booth', 2, 1200, 1, 'Soundproof phone booth for calls and quick video meetings.', true),
  ('d03e9991-f20c-47cf-bf02-aeaca0b81c6b', 'Focus Booth 2', 'phone-booth', 1, 1000, 1, 'Single-seat soundproof booth.', true),
  ('79d266c2-7b17-41c3-8ae5-f4615ee26405', 'Open Space Alpha', 'coworking', 30, 2000, 2, 'Hot desks in a bright open space with a free coffee corner.', true),
  ('80a6b151-6cd2-4d5c-b3ef-0a0aad9c4ce9', 'Tengri Event Hall', 'event', 50, 15000, 0, 'Ground-floor hall for meetups, lectures and small conferences.', true),
  ('1ca70c33-530e-4411-a17f-4874cdaba907', 'Yerassyl Konakbai Studio (ID 252721)', 'meeting', 4, 3000, 4, 'Demo room created by Konakbai Yerassyl, student ID 252721, group SE-2524.', true),
  ('35127917-1c38-4a59-938b-559f5460177e', 'Old Archive Room', 'meeting', 10, 2500, -1, 'Basement room closed for renovation.', false),
  ('4b0c4e0e-3f5d-4c39-9a53-6d1c2f7a8e10', 'Kaindy Meeting Room', 'meeting', 10, 5000, 4, 'Meeting room with video conferencing for hybrid teams.', true),
  ('9f2d7c61-58aa-4e0b-8b1f-2a6e3d9c4f22', 'Medeu Boardroom', 'boardroom', 12, 7500, 5, 'Boardroom with a round table and acoustic panels.', true),
  ('c1a8e5d4-7b36-4f92-a0de-5e8b1c3f6a33', 'Steppe Open Desk Area', 'coworking', 20, 1800, 2, 'Quiet desk area for focused individual work.', true);

INSERT INTO room_amenities (room_id, amenity_id)
SELECT r.id, a.id
FROM (VALUES
  ('Alatau Boardroom', 'projector'),
  ('Alatau Boardroom', 'whiteboard'),
  ('Alatau Boardroom', 'video-conference'),
  ('Alatau Boardroom', 'wifi'),
  ('Alatau Boardroom', 'air-conditioning'),
  ('Alatau Boardroom', 'coffee'),
  ('Baiterek Meeting Room', 'projector'),
  ('Baiterek Meeting Room', 'whiteboard'),
  ('Baiterek Meeting Room', 'wifi'),
  ('Baiterek Meeting Room', 'air-conditioning'),
  ('Charyn Meeting Room', 'tv-screen'),
  ('Charyn Meeting Room', 'whiteboard'),
  ('Charyn Meeting Room', 'wifi'),
  ('Focus Booth 1', 'wifi'),
  ('Focus Booth 1', 'air-conditioning'),
  ('Focus Booth 2', 'wifi'),
  ('Open Space Alpha', 'wifi'),
  ('Open Space Alpha', 'coffee'),
  ('Open Space Alpha', 'standing-desks'),
  ('Open Space Alpha', 'air-conditioning'),
  ('Tengri Event Hall', 'projector'),
  ('Tengri Event Hall', 'video-conference'),
  ('Tengri Event Hall', 'wifi'),
  ('Tengri Event Hall', 'air-conditioning'),
  ('Tengri Event Hall', 'tv-screen'),
  ('Yerassyl Konakbai Studio (ID 252721)', 'whiteboard'),
  ('Yerassyl Konakbai Studio (ID 252721)', 'tv-screen'),
  ('Yerassyl Konakbai Studio (ID 252721)', 'wifi'),
  ('Yerassyl Konakbai Studio (ID 252721)', 'standing-desks'),
  ('Old Archive Room', 'whiteboard'),
  ('Kaindy Meeting Room', 'tv-screen'),
  ('Kaindy Meeting Room', 'video-conference'),
  ('Kaindy Meeting Room', 'wifi'),
  ('Kaindy Meeting Room', 'coffee'),
  ('Medeu Boardroom', 'projector'),
  ('Medeu Boardroom', 'video-conference'),
  ('Medeu Boardroom', 'wifi'),
  ('Medeu Boardroom', 'air-conditioning'),
  ('Steppe Open Desk Area', 'wifi'),
  ('Steppe Open Desk Area', 'standing-desks')
) AS link (room_name, amenity_name)
JOIN rooms r ON r.name = link.room_name
JOIN amenities a ON a.name = link.amenity_name
ORDER BY r.name, a.id;

-- Prices follow the A1 calculator: peak time +20%, member -20%, resident -40%, projector +1000 KZT.
INSERT INTO bookings (room_id, user_email, starts_at, ends_at, member_type, projector, total_price, status) VALUES
  ('8ee89d57-8dd9-4fa1-8848-fc34f8c0703a', 'aigerim.s@example.com', '2026-11-10 10:00+05', '2026-11-10 12:00+05', 'member', true, 18280, 'confirmed'),
  ('8ee89d57-8dd9-4fa1-8848-fc34f8c0703a', 'daniyar.k@example.com', '2026-11-10 14:00+05', '2026-11-10 17:00+05', 'guest', true, 33400, 'confirmed'),
  ('52957d33-cdcb-47b8-bd1f-53ca2d352b03', 'aigerim.s@example.com', '2026-11-12 09:00+05', '2026-11-12 11:30+05', 'member', false, 10800, 'confirmed'),
  ('52957d33-cdcb-47b8-bd1f-53ca2d352b03', 'timur.a@example.com', '2026-11-20 16:00+05', '2026-11-20 19:00+05', 'resident', true, 10180, 'confirmed'),
  ('c75a0d66-e705-414b-84be-50548299f513', 'madina.o@example.com', '2026-11-25 10:00+05', '2026-11-25 11:00+05', 'guest', false, 4200, 'confirmed'),
  ('dc813268-4585-4a7c-89ee-9d87fbff7816', 'timur.a@example.com', '2026-12-03 12:00+05', '2026-12-03 13:00+05', 'resident', false, 864, 'confirmed'),
  ('80a6b151-6cd2-4d5c-b3ef-0a0aad9c4ce9', 'events@example.com', '2026-12-05 18:00+05', '2026-12-05 22:00+05', 'guest', true, 61000, 'confirmed'),
  ('1ca70c33-530e-4411-a17f-4874cdaba907', 'student252721@example.com', '2026-12-08 15:00+05', '2026-12-08 17:00+05', 'member', false, 5760, 'confirmed'),
  ('8ee89d57-8dd9-4fa1-8848-fc34f8c0703a', 'madina.o@example.com', '2027-02-09 10:00+05', '2027-02-09 12:00+05', 'guest', false, 21600, 'cancelled'),
  ('52957d33-cdcb-47b8-bd1f-53ca2d352b03', 'daniyar.k@example.com', '2027-02-10 13:00+05', '2027-02-10 15:00+05', 'guest', true, 11800, 'confirmed'),
  ('1ca70c33-530e-4411-a17f-4874cdaba907', 'aigerim.s@example.com', '2027-02-11 09:00+05', '2027-02-11 10:30+05', 'member', false, 4320, 'confirmed');

UPDATE rooms r
SET bookings_count = (SELECT count(*) FROM bookings b WHERE b.room_id = r.id);
