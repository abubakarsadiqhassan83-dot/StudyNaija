import {newToken,normalizeEmail,sessionHash} from './auth-core.mjs';

const categories=['Login or account','Exam practice','Study Pass','Other platform issue'];

export function createSupport({db,shell,escape,respond,json}){
  const recent=new Map();
  return async function handle(req,res,url,user,origin){
    const owner=url.pathname==='/api/admin/support';
    if(owner&&user?.role!=='owner')return json(res,user?403:401,{error:'Owner access required.'});
    const show=(status,body)=>respond(res,status,shell('Contact support',body),{'referrer-policy':'no-referrer'});
    if(req.method==='GET'){
      if(owner){
        const tickets=db.prepare('SELECT id,email,category,message,reply,resolved,created_at FROM support_requests ORDER BY resolved,id DESC LIMIT 100').all();
        return json(res,200,{tickets});
      }
      return show(200,`<h1>Contact support</h1><p>Get help with your account or using StudyNaija. Leave out passwords, reset codes and payment details.</p>
        <form method="post" action="/support">
          <label>Reply email<input name="email" type="email" required maxlength="254" autocomplete="email"></label>
          <label>Issue category<select name="category">${categories.map(item=>`<option>${item}</option>`).join('')}</select></label>
          <label>What happened?<textarea class="input" name="message" rows="5" required maxlength="2000"></textarea></label>
          <button name="action" value="create">Send request</button>
        </form>
        <h2>Check a reply</h2><form method="post" action="/support">
          <label>Private support code<input name="receipt" required maxlength="64"></label>
          <button name="action" value="check">Check reply</button>
        </form><p><a href="/login">Back to login</a></p>`);
    }
    if(req.method!==(owner?'PUT':'POST'))return json(res,405,{error:'Method unavailable.'});
    if(req.headers.origin&&req.headers.origin!==origin)return json(res,403,{error:'Invalid request origin.'});
    let raw='';
    for await(const chunk of req){
      raw+=chunk;
      if(raw.length>24000)return json(res,413,{error:'Request is too large.'});
    }
    if(owner){
      let data;
      try{data=JSON.parse(raw)}catch{return json(res,400,{error:'Invalid request.'})}
      if(!Number.isSafeInteger(data?.id)||typeof data.reply!=='string'||data.reply.length>2000||typeof data.resolved!=='boolean'){
        return json(res,400,{error:'Enter a reply of up to 2,000 characters.'});
      }
      const result=db.prepare('UPDATE support_requests SET reply=?,resolved=? WHERE id=?').run(data.reply.trim(),Number(data.resolved),data.id);
      return result.changes?json(res,200,{ok:true}):json(res,404,{error:'Request not found.'});
    }
    const data=new URLSearchParams(raw);
    const back='<p><a href="/support">Back to support</a></p>';
    if(data.get('action')==='check'){
      const receipt=data.get('receipt')?.trim();
      const ticket=/^[a-f0-9]{64}$/.test(receipt||'')&&db.prepare('SELECT reply,resolved FROM support_requests WHERE receipt_hash=?').get(sessionHash(receipt));
      return ticket?show(200,`<h1>Support request</h1><p>${ticket.resolved?'Resolved':'Open'}</p><p style="white-space:pre-wrap">${escape(ticket.reply||'A reply is pending.')}</p>${back}`)
        :show(404,'<h1>Support code not found</h1>'+back);
    }
    const email=normalizeEmail(data.get('email')), category=data.get('category'), message=data.get('message')?.trim();
    if(data.get('action')!=='create'||email.length>254||!/^\S+@\S+\.\S+$/.test(email)||!categories.includes(category)||!message||message.length>2000){
      return show(400,'<h1>Check your request</h1><p>Enter a valid email, category and description.</p>'+back);
    }
    const now=Date.now();
    for(const [key,time] of recent)if(time<=now-60000)recent.delete(key);
    if(recent.has(email)||recent.size>=20)return show(429,'<h1>Try again in a minute</h1>'+back);
    recent.set(email,now);
    const receipt=newToken();
    db.prepare('INSERT INTO support_requests(receipt_hash,email,category,message) VALUES(?,?,?,?)').run(sessionHash(receipt),email,category,message);
    return show(201,`<h1>Request sent</h1><p>Copy this private code. Use it to check the Owner’s reply on the support page.</p>
      <label>Private support code<input readonly value="${receipt}"></label>${back}`);
  };
}
