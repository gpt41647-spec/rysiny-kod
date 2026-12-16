const QUESTIONS = [
["В 2017 году у «Рысей» существовали четыре отдельные команды: Игнис, Тэрра, Аква и Каэли. Позже они объединились в одну. Как называлась новая общая команда?",["Костяк","Тэмпус","Визион","Фортис"],1,"Четыре первые команды объединились в Тэмпус."],
["В 2019 году у «Рысей» существовали две команды. Какие именно?",["Костяк и Визион","Визион и Вечные","Кога и Скифы","Настрой и Кэрри"],1,"Визион и Вечные относятся к 2019 году."],
["У «Рысей» было мероприятие на довольно необычной площадке. Где оно проходило?",["В яхт-клубе","На загородной базе","В арт-пространстве","На территории спортивного комплекса"],0,"ОМВС проводил мероприятие в яхт-клубе."],
["АртКэп собрал больше 20 человек на творческое мероприятие с названием, будто обещающим неожиданный сюжетный поворот. Как оно называлось?",["Арт-баттл","ЧБД Арт","Рысий вернисаж","Креативный беспредел"],1,"Мероприятие называлось ЧБД Арт."],
["С каким внешним проектом «Рыси» провели три совместных мероприятия?",["One Price Coffee by Kagramanov","ART Богема","Рысиный патруль","Кофе с рысью"],1,"Три мероприятия прошли совместно с ART Богема."],
["У ОМВС был проект с названием, которое звучит как название специального поискового отряда. Как он назывался?",["Северный дозор","Рысиный патруль","Рысий рейд","Лесной контроль"],1,"Рысиный патруль — проект ОМВС."],
["На сезон 2025/26 АртКэп запланировал серию мастер-классов, организацию QuizCap и необычный выезд. Куда собирались отправиться ребята?",["На Пахру и «Неигры»","В яхт-клуб и ART Богему","На Маёвку и спортивные сборы","В Санкт-Петербург и загородный лагерь"],0,"Пахра и «Неигры» были в планах сезона."],
["В фирменной палитре «Рысей» есть золотой цвет. Но он используется не просто как декоративный элемент. Что он символизирует?",["Принадлежность к старшему поколению","Спортивные достижения факультета","Руководящие роли и дополнительную ответственность","Особый статус выпускников"],2,"Золотой обозначает ответственность, а не превосходство."],
["По итогам сезона 2025/26 участники «Рысей» показали отличные результаты в соревнованиях по карате. Сколько первых мест удалось завоевать?",["4","5","6","7"],2,"6 первых, 5 вторых и 2 третьих места."],
["У «Рысей» есть две песни — «Метель» и «На Север». Они связаны между собой общей идеей, но каждая отвечает за свой этап. Как правильно распределены их смыслы?",["«Метель» — о честном принятии своих трудностей, «На Север» — о движении к личной цели.","«Метель» — о единстве команды, «На Север» — о победах факультета.","«Метель» — о движении к мечте, «На Север» — о преодолении прошлого.","«Метель» — о посвящении, «На Север» — о наставничестве."],0,"Сначала честность перед собой, затем движение к цели."]
];
const json=(x,s=200)=>new Response(JSON.stringify(x),{status:s,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
const norm=s=>s.trim().replace(/\s+/g," ").toLocaleLowerCase("ru");
async function readBody(request){
 const declared=Number(request.headers.get("Content-Length")||0);
 if(Number.isFinite(declared)&&declared>8192)return null;
 const reader=request.body?.getReader();
 if(!reader)return null;
 const chunks=[];let size=0;
 try{
  while(true){
   const {done,value}=await reader.read();
   if(done)break;
   size+=value.byteLength;
   if(size>8192){await reader.cancel();return null;}
   chunks.push(value);
  }
 }catch{return null;}
 const bytes=new Uint8Array(size);let offset=0;
 for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}
 try{const value=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(bytes));return value&&typeof value==="object"&&!Array.isArray(value)?value:null;}catch{return null;}
}
function constantTimeEqual(left,right){
 const a=new TextEncoder().encode(String(left)),b=new TextEncoder().encode(String(right));
 let diff=a.length^b.length;
 for(let i=0;i<Math.max(a.length,b.length);i++)diff|=(a[i]||0)^(b[i]||0);
 return diff===0;
}
function csvField(value){
 let text=String(value??"");
 if(/^[\s\uFEFF]*[=+\-@]/u.test(text))text="'"+text;
 return '"'+text.replace(/"/g,'""')+'"';
}
async function state(env){
 let s=await env.DB.prepare("SELECT * FROM state WHERE id=1").first();
 if(s.phase==="question" && Date.now()/1000>=s.deadline){await env.DB.prepare("UPDATE state SET phase='stats' WHERE id=1").run();s.phase="stats";}
 return s;
}
async function leaders(env){
 const {results}=await env.DB.prepare("SELECT p.id,p.name,COALESCE(SUM(CASE WHEN a.answer=q.correct THEN 1000 ELSE 0 END),0) score,COALESCE(SUM(a.elapsed),0)+(10-COUNT(a.q))*30 elapsed FROM players p LEFT JOIN answers a ON a.player_id=p.id LEFT JOIN question_keys q ON q.q=a.q GROUP BY p.id ORDER BY score DESC,elapsed ASC,name ASC").all();
 return results||[];
}
async function handle(request,env){
 const u=new URL(request.url),path=u.pathname;
 if(request.method==="OPTIONS")return new Response(null,{status:204});
 if(path==="/healthz")return json({ok:true});
 if(path==="/api/login"&&request.method==="POST"){
  const d=await readBody(request);if(!d)return json({error:"Некорректный запрос"},400);if(!env.ADMIN_PASSWORD||!constantTimeEqual(d.password,env.ADMIN_PASSWORD))return json({error:"Неверный пароль"},403);
  const bytes=crypto.getRandomValues(new Uint8Array(24));const token=btoa(String.fromCharCode(...bytes)).replace(/=/g,"");
  await env.DB.prepare("DELETE FROM admin_sessions WHERE expires<=?").bind(Date.now()).run();await env.DB.prepare("INSERT INTO admin_sessions(token,expires) VALUES(?,?)").bind(token,Date.now()+86400000).run();return json({token});
 }
 if(path.startsWith("/api/")){
  if(path==="/api/join"&&request.method==="POST"){
   const s=await state(env),d=await readBody(request);if(!d)return json({error:"Некорректный запрос"},400);const name=String(d.name||"").trim().replace(/\s+/g," ");
   if(s.phase!=="lobby"||name.length<2||name.length>80)return json({error:"Регистрация закрыта или имя некорректно"},400);
   const id=crypto.randomUUID();
   try{await env.DB.batch([env.DB.prepare("INSERT INTO players(id,name,norm) VALUES(?,?,?)").bind(id,name,norm(name)),env.DB.prepare("UPDATE state SET player_count=player_count+1 WHERE id=1")])}catch(e){if(String(e?.message||e).includes("UNIQUE constraint failed: players.norm"))return json({error:"Участник с таким ФИО уже зарегистрирован"},409);return json({error:"Не удалось зарегистрировать участника. Повторите попытку."},503)}
   return json({token:id});
  }
  if(path==="/api/answer"&&request.method==="POST"){
   const s=await state(env),d=await readBody(request),id=request.headers.get("X-Player"),now=Date.now()/1000;if(!d)return json({error:"Некорректный запрос"},400);
   if(s.phase!=="question"||d.q!==s.q||now>=s.deadline||!Number.isInteger(d.a)||d.a<0||d.a>3||!await env.DB.prepare("SELECT id FROM players WHERE id=?").bind(id).first())return json({error:"Ответ сейчас недоступен"},400);
   try{await env.DB.batch([env.DB.prepare("INSERT INTO answers(player_id,q,answer,elapsed) VALUES(?,?,?,?)").bind(id,s.q,d.a,Math.max(0,30-(s.deadline-now))),env.DB.prepare("UPDATE state SET answer_count=answer_count+1,question_answer_count=question_answer_count+1 WHERE id=1")])}catch(e){if(String(e?.message||e).includes("UNIQUE constraint failed: answers.player_id, answers.q"))return json({error:"Ответ уже принят"},409);return json({error:"Не удалось сохранить ответ. Повторите попытку."},503)}
   return json({ok:true});
  }
  if(path==="/api/state"&&request.method==="GET"){
   const s=await state(env),id=request.headers.get("X-Player"),q=s.q;
   const finalRows=s.phase==="final"?(s.final_leaders?JSON.parse(s.final_leaders):[]):null;
   const p=s.phase==="final"?(id&&finalRows.some(x=>x.id===id)?{name:true}:null):(id?await env.DB.prepare("SELECT name FROM players WHERE id=?").bind(id).first():null);
   const out={phase:s.phase,q,deadline:s.deadline,now:Date.now()/1000,top:s.top,count:s.player_count||0,joined:!!p,answered:s.question_answer_count||0};
   if(q>=0){out.question=QUESTIONS[q][0];out.options=QUESTIONS[q][1];const a=id&&s.phase!=="final"?await env.DB.prepare("SELECT answer FROM answers WHERE player_id=? AND q=?").bind(id,q).first():null;out.selected=a?a.answer:null;
    if(["stats","reveal"].includes(s.phase)){const {results}=await env.DB.prepare("SELECT answer,COUNT(*) n FROM answers WHERE q=? GROUP BY answer").bind(q).all();out.counts=[0,0,0,0];for(const x of results)out.counts[x.answer]=x.n;}
    if(["reveal","final"].includes(s.phase)){out.correct=QUESTIONS[q][2];out.explanation=QUESTIONS[q][3];}}
   if(s.phase==="final"){const r=finalRows||[];out.leaders=r.slice(0,s.top);const place=r.findIndex(x=>x.id===id)+1;out.personal=place>0?{score:r[place-1].score,place}:null;}
   return json(out);
  }
  if(path==="/api/export"&&request.method==="GET"){
   if(!await isAdmin(request,env))return json({error:"Нет доступа"},403);
   const r=await leaders(env),csv=["ФИО,Баллы,Время",...r.map(x=>[csvField(x.name),x.score,x.elapsed].join(","))].join("\r\n");
   return new Response("\ufeff"+csv,{headers:{"Content-Type":"text/csv; charset=utf-8","Content-Disposition":"attachment; filename=rysiny-kod.csv","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
  }
  if(path==="/api/control"&&request.method==="POST"){
   if(!await isAdmin(request,env))return json({error:"Нет доступа"},403);
   const d=await readBody(request);if(!d)return json({error:"Некорректный запрос"},400);const s=await state(env),now=Date.now()/1000;
   if(d.action==="next"&&(s.phase==="lobby"||s.phase==="reveal")&&s.q<9)await env.DB.prepare("UPDATE state SET phase='question',q=?,deadline=?,question_answer_count=0 WHERE id=1").bind(s.q+1,now+30).run();
   else if(d.action==="close"&&s.phase==="question")await env.DB.prepare("UPDATE state SET phase='stats' WHERE id=1").run();
   else if(d.action==="reveal"&&s.phase==="stats")await env.DB.prepare("UPDATE state SET phase='reveal' WHERE id=1").run();
   else if(d.action==="final"&&s.phase==="reveal"&&s.q===9){const snapshot=await leaders(env);await env.DB.prepare("UPDATE state SET phase='final',final_leaders=? WHERE id=1").bind(JSON.stringify(snapshot)).run();}
   else if(d.action==="top")await env.DB.prepare("UPDATE state SET top=? WHERE id=1").bind(Math.max(1,Math.min(150,Number(d.value)||5))).run();
   else if(d.action==="reset"){await env.DB.batch([env.DB.prepare("DELETE FROM answers"),env.DB.prepare("DELETE FROM players"),env.DB.prepare("UPDATE state SET phase='lobby',q=-1,deadline=0,player_count=0,answer_count=0,question_answer_count=0,final_leaders=NULL WHERE id=1")]);}
   else return json({error:"Действие недоступно"},400);
   return json({ok:true});
  }
  return json({error:"Not found"},404);
 }
 const assetResponse=await env.ASSETS.fetch(request);
 const headers=new Headers(assetResponse.headers);
 headers.set("X-Content-Type-Options","nosniff");
 headers.set("Referrer-Policy","strict-origin-when-cross-origin");
 headers.set("X-Frame-Options","DENY");
 headers.set("Permissions-Policy","camera=(), microphone=(), geolocation=()");
 headers.set("Content-Security-Policy","default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://api.qrserver.com; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
 return new Response(assetResponse.body,{status:assetResponse.status,statusText:assetResponse.statusText,headers});
}
async function isAdmin(req,env){const t=(req.headers.get("Authorization")||"").replace(/^Bearer /,"");return !!t&&!!await env.DB.prepare("SELECT token FROM admin_sessions WHERE token=? AND expires>?").bind(t,Date.now()).first();}
export default {fetch:handle};
