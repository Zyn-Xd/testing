/** Conditions used in more than one query. `i` is always team_invites. */

/** An invite works until it's used, cancelled or out of date, and only while the person who made it could still make it. */
export const OPEN_INVITE = `i.used_at IS NULL AND i.cancelled_at IS NULL AND i.expires_at > unixepoch() * 1000 AND EXISTS (
  SELECT 1 FROM members b WHERE b.org_id = i.org_id AND b.user_id = i.created_by AND (b.role = 'owner' OR (b.role = 'manager' AND i.role <> 'owner')))`;

/** Changes one role. The roles the rules were checked against must still be true, and an owner must be left. */
export const CHANGE_ROLE = `UPDATE members SET role = ?6 WHERE org_id = ?1 AND user_id = ?2 AND role = ?3
  AND EXISTS (SELECT 1 FROM members a WHERE a.org_id = ?1 AND a.user_id = ?4 AND a.role = ?5)
  AND (?3 <> 'owner' OR (SELECT count(*) FROM members o WHERE o.org_id = ?1 AND o.role = 'owner') > 1)`;

export const REMOVE_PERSON = `DELETE FROM members WHERE org_id = ?1 AND user_id = ?2 AND role = ?3
  AND EXISTS (SELECT 1 FROM members a WHERE a.org_id = ?1 AND a.user_id = ?4 AND a.role = ?5)
  AND (?3 <> 'owner' OR (SELECT count(*) FROM members o WHERE o.org_id = ?1 AND o.role = 'owner') > 1)`;

/** Swaps two people's roles in one statement, so there's never a moment with no owner. */
export const HAND_OVER = `UPDATE members SET role = CASE user_id WHEN ?2 THEN 'owner' ELSE 'manager' END WHERE org_id = ?1 AND user_id IN (?2, ?3)
  AND EXISTS (SELECT 1 FROM members a WHERE a.org_id = ?1 AND a.user_id = ?3 AND a.role = 'owner')
  AND EXISTS (SELECT 1 FROM members t WHERE t.org_id = ?1 AND t.user_id = ?2 AND t.role <> 'owner')`;

/** Workspaces where ?1 is the only owner, with whether anyone else is in them. */
export const LAST_OWNER_OF = `SELECT m.org_id, (SELECT count(*) FROM members p WHERE p.org_id = m.org_id) AS people FROM members m
  WHERE m.user_id = ?1 AND m.role = 'owner' AND NOT EXISTS (SELECT 1 FROM members o WHERE o.org_id = m.org_id AND o.role = 'owner' AND o.user_id <> ?1)`;
