INSERT OR IGNORE INTO contexts (name, instructions, is_active) VALUES
    ('Restaurant', 'The conversation takes place at a restaurant, cafe or food stall in Malaysia. Interpret menu items, ordering, dietary and halal needs, bills and local food expressions naturally.', 1),
    ('Shopping', 'The conversation takes place in a shop, market or mall in Malaysia. Interpret prices, bargaining, sizes, payment methods, returns and local retail expressions naturally.', 1),
    ('Transportation', 'The conversation concerns public transport, e-hailing or taxis in Malaysia. Interpret directions, fares, stations, schedules and local travel expressions naturally.', 1),
    ('Casual conversation', 'The conversation is informal everyday chat. Preserve the speakers’ casual tone, friendliness, humor and personal names without inventing context.', 1);

INSERT OR IGNORE INTO languages (code, name) VALUES
    ('en', 'English'),
    ('ms', 'Malay'),
    ('zh', 'Chinese (Mandarin)'),
    ('ta', 'Tamil'),
    ('id', 'Indonesian'),
    ('th', 'Thai'),
    ('hi', 'Hindi'),
    ('ar', 'Arabic'),
    ('vi', 'Vietnamese'),
    ('ja', 'Japanese'),
    ('ko', 'Korean'),
    ('fr', 'French'),
    ('es', 'Spanish');