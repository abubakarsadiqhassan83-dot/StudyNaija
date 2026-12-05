import {randomBytes,scryptSync,timingSafeEqual,createHash} from 'node:crypto';

export const normalizeEmail = value => String(value||'').trim().toLowerCase();
export function passwordHash(password){
  const salt=randomBytes(16);
  return `scrypt:${salt.toString('hex')}:${scryptSync(password,salt,64).toString('hex')}`;
}
export function passwordMatches(password,stored){
  if(typeof stored!=='string')return false;
  const [scheme,saltHex,hashHex]=stored.split(':');
  if(scheme!=='scrypt'||!/^[a-f0-9]{32}$/.test(saltHex||'')||!/^[a-f0-9]{128}$/.test(hashHex||''))return false;
  const original=Buffer.from(hashHex,'hex');const attempt=scryptSync(password,Buffer.from(saltHex,'hex'),original.length);
  return timingSafeEqual(original,attempt);
}
export const sessionHash = token => createHash('sha256').update(token).digest('hex');
export const newToken=()=>randomBytes(32).toString('hex');
export function initializeAccounts(db){
  db.exec(`CREATE TABLE IF NOT EXISTS standalone_users(
    id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK(role IN ('student','teacher','owner')),
    full_name TEXT NOT NULL, school_name TEXT, class_level TEXT,
    city TEXT, state TEXT, exam_types TEXT NOT NULL DEFAULT '[]',
    subjects TEXT NOT NULL DEFAULT '[]', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS standalone_sessions(
    token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL,
    expires_at INTEGER NOT NULL,
    FOREIGN KEY(user_id) REFERENCES standalone_users(id)
  );`);
}
