-- Run once in Cloudflare D1 before deploying the Worker that caches final results.
ALTER TABLE state ADD COLUMN final_leaders TEXT;
