-- Community skill attribution metadata (author, upstream source URL, license)
ALTER TABLE skills ADD COLUMN author_name TEXT;
ALTER TABLE skills ADD COLUMN source_url TEXT;
ALTER TABLE skills ADD COLUMN license TEXT;
