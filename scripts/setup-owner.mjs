import {DatabaseSync} from 'node:sqlite';
import {mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {createInterface} from 'node:readline/promises';
import {stdin,stdout} from 'node:process';
import {randomUUID} from 'node:crypto';
import {initializeAccounts,normalizeEmail,passwordHash} from './auth-core.mjs';
const root=resolve(import.meta.dirname,'..');mkdirSync(resolve(root,'.local'),{recursive:true});
const db=new DatabaseSync(resolve(root,'.local','studynaija-standalone.sqlite'));
initializeAccounts(db);
if(db.prepare("SELECT id FROM standalone_users WHERE role='owner'").get()){
  console.log('Owner account already exists. No changes were made.');process.exit(0);
}
const rl=createInterface({input:stdin,output:stdout});
try{
  const email=normalizeEmail(await rl.question('Owner email address: '));
  const password=await rl.question('Choose a strong owner password (input visible): ');
  const repeated=await rl.question('Repeat owner password (input visible): ');
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||password.length<12||password.length>128||password!==repeated)throw Error('Email invalid, passwords differ, or password shorter than 12 characters.');
  db.prepare('INSERT INTO standalone_users(id,email,password_hash,role,full_name) VALUES(?,?,?,?,?)').run(randomUUID(),email,passwordHash(password),'owner','StudyNaija Owner');
  console.log('Owner account created for local testing. Keep the password private.');
}catch(err){console.error(err.message);process.exitCode=1}finally{rl.close();db.close()}
