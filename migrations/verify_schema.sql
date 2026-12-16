-- Read-only preflight for the Cloudflare D1 database.
-- Run in D1 Console. This query does not modify data or schema.
WITH required(table_name, column_name) AS (
  VALUES
    ('state','id'),
    ('state','phase'),
    ('state','q'),
    ('state','deadline'),
    ('state','top'),
    ('state','player_count'),
    ('state','answer_count'),
    ('state','question_answer_count'),
    ('state','final_leaders'),
    ('players','id'),
    ('players','name'),
    ('players','norm'),
    ('answers','player_id'),
    ('answers','q'),
    ('answers','answer'),
    ('answers','elapsed'),
    ('question_keys','q'),
    ('question_keys','correct'),
    ('admin_sessions','token'),
    ('admin_sessions','expires')
),
actual(table_name, column_name) AS (
  SELECT 'state', name FROM pragma_table_info('state')
  UNION ALL SELECT 'players', name FROM pragma_table_info('players')
  UNION ALL SELECT 'answers', name FROM pragma_table_info('answers')
  UNION ALL SELECT 'question_keys', name FROM pragma_table_info('question_keys')
  UNION ALL SELECT 'admin_sessions', name FROM pragma_table_info('admin_sessions')
)
SELECT required.table_name, required.column_name,
       CASE WHEN actual.column_name IS NULL THEN 'MISSING' ELSE 'OK' END AS status
FROM required
LEFT JOIN actual
  ON actual.table_name = required.table_name
 AND actual.column_name = required.column_name
ORDER BY required.table_name, required.column_name;
