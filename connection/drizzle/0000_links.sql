CREATE TABLE device_links (
 owner TEXT PRIMARY KEY, device TEXT NOT NULL, challenge TEXT, until_ms INTEGER NOT NULL,
 linked INTEGER, synced INTEGER, snapshot TEXT
);