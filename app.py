import os,json,time,secrets,sqlite3,hashlib,hmac,csv,io,threading
from http.server import ThreadingHTTPServer,BaseHTTPRequestHandler
from urllib.parse import urlparse
Q=[('В 2017 году у «Рысей» существовали четыре отдельные команды: Игнис, Тэрра, Аква и Каэли. Позже они объединились в одну. Как называлась новая общая команда?',['Костяк','Тэмпус','Визион','Фортис'],1,'Четыре первые команды объединились в Тэмпус.'),('В 2019 году у «Рысей» существовали две команды. Какие именно?',['Костяк и Визион','Визион и Вечные','Кога и Скифы','Настрой и Кэрри'],1,'Визион и Вечные относятся к 2019 году.'),('У «Рысей» было мероприятие на довольно необычной площадке. Где оно проходило?',['В яхт-клубе','На загородной базе','В арт-пространстве','На территории спортивного комплекса'],0,'ОМВС проводил мероприятие в яхт-клубе.'),('АртКэп собрал больше 20 человек на творческое мероприятие с названием, будто обещающим неожиданный сюжетный поворот. Как оно называлось?',['Арт-баттл','ЧБД Арт','Рысий вернисаж','Креативный беспредел'],1,'Мероприятие называлось ЧБД Арт.'),('С каким внешним проектом «Рыси» провели три совместных мероприятия?',['One Price Coffee by Kagramanov','ART Богема','Рысиный патруль','Кофе с рысью'],1,'Три мероприятия прошли совместно с ART Богема.'),('У ОМВС был проект с названием, которое звучит как название специального поискового отряда. Как он назывался?',['Северный дозор','Рысиный патруль','Рысий рейд','Лесной контроль'],1,'Рысиный патруль — проект ОМВС.'),('На сезон 2025/26 АртКэп запланировал серию мастер-классов, организацию QuizCap и необычный выезд. Куда собирались отправиться ребята?',['На Пахру и «Неигры»','В яхт-клуб и ART Богему','На Маёвку и спортивные сборы','В Санкт-Петербург и загородный лагерь'],0,'Пахра и «Неигры» были в планах сезона.'),('В фирменной палитре «Рысей» есть золотой цвет. Но он используется не просто как декоративный элемент. Что он символизирует?',['Принадлежность к старшему поколению','Спортивные достижения факультета','Руководящие роли и дополнительную ответственность','Особый статус выпускников'],2,'Золотой обозначает ответственность, а не превосходство.'),('По итогам сезона 2025/26 участники «Рысей» показали отличные результаты в соревнованиях по карате. Сколько первых мест удалось завоевать?',['4','5','6','7'],2,'6 первых, 5 вторых и 2 третьих места.'),('У «Рысей» есть две песни — «Метель» и «На Север». Они связаны между собой общей идеей, но каждая отвечает за свой этап. Как правильно распределены их смыслы?',['«Метель» — о честном принятии своих трудностей, «На Север» — о движении к личной цели.','«Метель» — о единстве команды, «На Север» — о победах факультета.','«Метель» — о движении к мечте, «На Север» — о преодолении прошлого.','«Метель» — о посвящении, «На Север» — о наставничестве.'],0,'Сначала честность перед собой, затем движение к цели.')]
PASSWORD=os.environ.get('ADMIN_PASSWORD')
if not PASSWORD: raise SystemExit('Set ADMIN_PASSWORD')
DB=sqlite3.connect(os.environ.get('DB_PATH','game.db'),check_same_thread=False); DB.row_factory=sqlite3.Row
DB.execute('PRAGMA journal_mode=WAL')
DB.executescript('CREATE TABLE IF NOT EXISTS players(id TEXT PRIMARY KEY,name TEXT,norm TEXT UNIQUE); CREATE TABLE IF NOT EXISTS answers(id TEXT,q INTEGER,a INTEGER,elapsed REAL,PRIMARY KEY(id,q)); CREATE TABLE IF NOT EXISTS state(k INTEGER PRIMARY KEY,phase TEXT,q INTEGER,deadline REAL,top INTEGER); INSERT OR IGNORE INTO state VALUES(1,"lobby",-1,0,5);'); DB.commit()
LOCK=threading.RLock(); ADMIN=secrets.token_urlsafe(32)
def state():
 s=dict(DB.execute('SELECT * FROM state').fetchone())
 if s['phase']=='question' and time.time()>=s['deadline']:
  DB.execute('UPDATE state SET phase="stats"'); DB.commit(); s['phase']='stats'
 return s
def ranking():
 rows=[]
 for p in DB.execute('SELECT * FROM players'):
  aa=list(DB.execute('SELECT * FROM answers WHERE id=?',(p['id'],))); score=sum(1000 for a in aa if Q[a['q']][2]==a['a']); elapsed=sum(a['elapsed'] for a in aa)+30*(10-len(aa)); rows.append(dict(name=p['name'],score=score,elapsed=round(elapsed,2),id=p['id']))
 return sorted(rows,key=lambda x:(-x['score'],x['elapsed'],x['name']))
class H(BaseHTTPRequestHandler):
 def send(self,data,status=200,typ='application/json'):
  b=json.dumps(data,ensure_ascii=False).encode() if typ=='application/json' else data
  self.send_response(status); self.send_header('Content-Type',typ); self.send_header('Cache-Control','no-store'); self.send_header('X-Content-Type-Options','nosniff'); self.send_header('Referrer-Policy','no-referrer'); self.send_header('Content-Length',str(len(b))); self.end_headers(); self.wfile.write(b)
 def admin(self): return hmac.compare_digest(self.headers.get('Authorization',''), 'Bearer '+ADMIN)
 def do_GET(self):
  path=urlparse(self.path).path
  if path=='/healthz': return self.send({'ok':True})
  if path in ['/','/screen','/admin']: return self.send(open('index.html','rb').read(),typ='text/html; charset=utf-8')
  if path=='/logo.webp': return self.send(open('logo.webp','rb').read(),typ='image/webp')
  with LOCK:
   s=state(); q=s['q']; phase=s['phase']; token=self.headers.get('X-Player',''); p=DB.execute('SELECT name FROM players WHERE id=?',(token,)).fetchone()
   if path=='/api/state':
    out=dict(phase=phase,q=q,deadline=s['deadline'],now=time.time(),top=s['top'],count=DB.execute('SELECT count(*) FROM players').fetchone()[0],joined=bool(p))
    if q>=0:
     out.update(question=Q[q][0],options=Q[q][1],answered=DB.execute('SELECT count(*) FROM answers WHERE q=?',(q,)).fetchone()[0]); a=DB.execute('SELECT a FROM answers WHERE id=? AND q=?',(token,q)).fetchone(); out['selected']=a[0] if a else None
     if phase in ('stats','reveal','final'): out['counts']=[DB.execute('SELECT count(*) FROM answers WHERE q=? AND a=?',(q,i)).fetchone()[0] for i in range(4)]
     if phase in ('reveal','final'): out.update(correct=Q[q][2],explanation=Q[q][3])
    if phase=='final':
     rr=ranking(); out['leaders']=[{k:v for k,v in x.items() if k!='id'} for x in rr[:s['top']]]; out['personal']=next((dict(score=x['score'],place=i+1) for i,x in enumerate(rr) if x['id']==token),None)
    return self.send(out)
   if path=='/api/export' and self.admin():
    f=io.StringIO(); w=csv.writer(f); w.writerow(['Имя','Баллы','Время'])
    for r in ranking(): w.writerow(["'"+r['name'],r['score'],r['elapsed']])
    return self.send(('\ufeff'+f.getvalue()).encode(),typ='text/csv; charset=utf-8')
  return self.send({'error':'Not found'},404)
 def do_POST(self):
  try:
   n=int(self.headers.get('Content-Length','0'))
   if not 0<n<8192: return self.send({'error':'Некорректный запрос'},400)
   d=json.loads(self.rfile.read(n)); path=urlparse(self.path).path
   with LOCK:
    s=state(); phase=s['phase']; q=s['q']; now=time.time()
    if path=='/api/login': return self.send({'token':ADMIN}) if hmac.compare_digest(str(d.get('password','')),PASSWORD) else self.send({'error':'Неверный пароль'},403)
    if path=='/api/join':
     name=' '.join(str(d.get('name','')).split())
     if not 2<=len(name)<=80 or phase!='lobby': return self.send({'error':'Регистрация закрыта или имя некорректно'},400)
     token=secrets.token_urlsafe(24); DB.execute('INSERT INTO players VALUES(?,?,?)',(token,name,name.casefold())); DB.commit(); return self.send({'token':token})
    if path=='/api/answer':
     token=self.headers.get('X-Player','')
     if not (phase=='question' and d.get('q')==q and now<s['deadline'] and type(d.get('a')) is int and 0<=d['a']<4 and DB.execute('SELECT 1 FROM players WHERE id=?',(token,)).fetchone()): return self.send({'error':'Ответ сейчас недоступен'},400)
     DB.execute('INSERT INTO answers VALUES(?,?,?,?)',(token,q,d['a'],max(0,now-(s['deadline']-30)))); DB.commit(); return self.send({'ok':True})
    if not self.admin(): return self.send({'error':'Нет доступа'},403)
    if path=='/api/control':
     a=d['action']
     if a=='next' and phase in ('lobby','reveal') and q<9: DB.execute('UPDATE state SET phase="question",q=?,deadline=?',(q+1,now+30))
     elif a=='close' and phase=='question': DB.execute('UPDATE state SET phase="stats"')
     elif a=='reveal' and phase=='stats': DB.execute('UPDATE state SET phase="reveal"')
     elif a=='final' and phase=='reveal' and q==9: DB.execute('UPDATE state SET phase="final"')
     elif a=='top': DB.execute('UPDATE state SET top=?',(max(1,min(150,int(d['value']))),))
     elif a=='reset': DB.execute('DELETE FROM answers'); DB.execute('DELETE FROM players'); DB.execute('UPDATE state SET phase="lobby",q=-1,deadline=0')
     else: return self.send({'error':'Действие недоступно'},400)
     DB.commit(); return self.send({'ok':True})
  except (ValueError,KeyError,sqlite3.IntegrityError,TypeError,json.JSONDecodeError): return self.send({'error':'Некорректный запрос или действие'},400)
  return self.send({'error':'Not found'},404)
if __name__=='__main__': ThreadingHTTPServer(('0.0.0.0',int(os.environ.get('PORT','8080'))),H).serve_forever()
