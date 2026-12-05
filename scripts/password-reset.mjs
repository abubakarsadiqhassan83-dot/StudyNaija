import {newToken, normalizeEmail, passwordHash, sessionHash} from './auth-core.mjs';

export const resetEmailAvailable=()=>Boolean(process.env.STUDYNAIJA_EMAIL_KEY&&process.env.STUDYNAIJA_EMAIL_FROM);

export async function sendResetEmail(email,token){
  const response=await fetch('https://api.resend.com/emails',{
    method:'POST',signal:AbortSignal.timeout(10000),
    headers:{authorization:'Bearer '+process.env.STUDYNAIJA_EMAIL_KEY,'content-type':'application/json'},
    body:JSON.stringify({from:process.env.STUDYNAIJA_EMAIL_FROM,to:[email],subject:'StudyNaija password reset',
      text:'Paste this code on the StudyNaija password reset page: '+token+'\nIt expires in 30 minutes. If you did not request it, ignore this email.'})
  });
  if(!response.ok)throw Error('Reset email delivery failed');
}

export function createPasswordReset(db,deliver=sendResetEmail){
  const requests=new Map();
  return {
    async request(email,owner){
      const address=normalizeEmail(email), now=Date.now();
      if(address.length>254||!/^\S+@\S+\.\S+$/.test(address))return;
      for(const [key,time] of requests)if(time<=now-60000)requests.delete(key);
      if(requests.has(address)||requests.size>=20)return;
      requests.set(address,now);
      const user=db.prepare("SELECT id FROM standalone_users WHERE email=? AND (role='owner')=?").get(address,Number(owner));
      if(!user)return;
      const token=newToken(), hash=sessionHash(token);
      db.prepare('INSERT INTO password_resets VALUES(?,?,?) ON CONFLICT(user_id) DO UPDATE SET token_hash=excluded.token_hash,expires_at=excluded.expires_at')
        .run(user.id,hash,now+1800000);
      try{await deliver(address,token)}catch{
        db.prepare('DELETE FROM password_resets WHERE token_hash=?').run(hash);
      }
    },
    reset(token,password,owner){
      if(typeof token!=='string'||!/^[a-f0-9]{64}$/.test(token))return false;
      const hash=sessionHash(token);
      const account=db.prepare("SELECT u.id FROM password_resets r JOIN standalone_users u ON u.id=r.user_id WHERE r.token_hash=? AND r.expires_at>? AND (u.role='owner')=?")
        .get(hash,Date.now(),Number(owner));
      if(!account)return false;
      const hashed=passwordHash(password);
      db.exec('BEGIN IMMEDIATE');
      try{
        const consumed=db.prepare('DELETE FROM password_resets WHERE token_hash=? AND expires_at>?').run(hash,Date.now());
        if(consumed.changes){
          db.prepare('UPDATE standalone_users SET password_hash=? WHERE id=?').run(hashed,account.id);
          db.prepare('DELETE FROM standalone_sessions WHERE user_id=?').run(account.id);
        }
        db.exec('COMMIT');
        return Boolean(consumed.changes);
      }catch(error){db.exec('ROLLBACK');throw error}
    }
  };
}
