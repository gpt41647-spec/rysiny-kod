-- Run once in Cloudflare D1 Console before using the updated Worker.
ALTER TABLE state ADD COLUMN player_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE state ADD COLUMN answer_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE state ADD COLUMN question_answer_count INTEGER NOT NULL DEFAULT 0;
