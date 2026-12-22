// Run with electron scripts/check-grammar-ui.cjs <Vite build directory>.
// Isolated offline fixture. No student storage, API key or external calls.
const {app, BrowserWindow} = require('electron');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');
const root = path.resolve(process.argv[2] || 'web/client/dist');
const dir = fs.mkdtempSync(path.join(os.tmpdir(),'tw-course-'));
app.setPath('userData', dir);
fs.mkdirSync('node_modules/.tmp', {recursive:true});
const log = msg => fs.writeFileSync('node_modules/.tmp/course-ui.txt', msg + '\n');
const delay = ms => new Promise(resolve => setTimeout(resolve,ms));
app.disableHardwareAcceleration();
app.whenReady().then(async () => {
  const server = http.createServer((req,res) => {
    const file = req.url === '/' ? 'index.html' : req.url.slice(1);
    const mime = {'.css':'text/css','.js':'application/javascript','.html':'text/html; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2'}[path.extname(file)];
    if (!mime || !/^(?:assets\/)?[a-zA-Z0-9._-]+$/.test(file) || !fs.existsSync(path.join(root,file))) {
      res.writeHead(404); res.end(); return;
    }
    res.writeHead(200,{'Content-Type':mime});
    fs.createReadStream(path.join(root,file)).pipe(res);
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const url = 'http://127.0.0.1:' + server.address().port + '/';
  const win = new BrowserWindow({show:false,width:1100,height:840,useContentSize:true,
    webPreferences:{partition:'isolated',contextIsolation:true,nodeIntegration:false,backgroundThrottling:false}});
  const page = win.webContents;
  page.session.webRequest.onBeforeRequest((req,done)=>done({cancel:!req.url.startsWith(url) && !req.url.startsWith('data:')}));
  const run = script => page.executeJavaScript(script,true);
  const text = () => run('document.body.innerText');
  const click = async (label, selector='button') => {
    const ok = await run('(()=>{const el=[...document.querySelectorAll('+JSON.stringify(selector)+')].find(x=>x.textContent.trim().startsWith('+JSON.stringify(label)+')); if(!el||el.disabled)return false;el.click();return true})()');
    if (!ok) throw Error('Missing '+label+' '+(await text()).slice(0,320));
    await delay(240);
  };
  await win.loadURL(url);
  await delay(1600);
  if ((await text()).includes('Начать тренировку')) await click('Начать тренировку');
  await click('Грамматика');
  assert.match(await text(),/28 лекций/i);
  await click('Действия прямо сейчас','h2');
  await click('9.1.','h3');
  await click('В этой лекции','summary');
  await click('2. Как добавить');
  await click('Дальше · 9.2');
  assert.match(await text(),/Вопросы и отрицания в Present Continuous/);
  await click('← Предыдущая');
  win.setContentSize(360,780);
  await delay(400);
  const fits = async selector => assert.equal(await run('Array.from(document.querySelectorAll('+JSON.stringify(selector)+')).every(el=>el.scrollWidth<=el.clientWidth+2)'),true,'overflow '+selector);
  await fits('article');
  await click('К практике');
  await click('Перейти к упражнениям');
  await fits('.tw-panel');
  assert.equal(await run('document.querySelectorAll(".tw-grid button").length'),9);
  await run('window.calls=0;window.fetch=async(_,opts)=>{window.calls++;const data=JSON.parse(opts.body);const b=data.slot/6;const tasks=Array.from({length:6},(_,i)=>({lesson:data.lesson,slot:b*6,skill:"writing",scene:b+"scene"+i,fingerprint:b+"test"+i,words:["park"],prompt:"Тест",question:"He ___ running.",answer:"is",explanation:"После he нужна форма is.",options:["am","is","are"]}));return Response.json({groups:{[b]:tasks},api:{model:"gpt-6.1-terra",ms:15}})};true');
  await click('Мини-текст');
  await run('const box=document.querySelector("textarea[aria-label=Мини-текст]");Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,"value").set.call(box,"Draft");box.dispatchEvent(new Event("input",{bubbles:true}))');
  await delay(150);
  await click('Выбор ответа');
  await click('is');
  await click('Проверить');
  assert.match(await text(),/Верно/);
  await click('Мини-текст');
  assert.equal(await run('document.querySelector("textarea[aria-label=Мини-текст]").value'),'Draft');
  await click('К лекции');
  await click('Перейти к упражнениям');
  await click('Выбор ответа');
  assert.equal(await run('window.calls'),2);
  assert.match(await text(),/1\/48/);
  await fits('.tw-panel');
  await click('К лекции');
  await run('localStorage.removeItem("tw_practice_v1_lecture_a1_9_1")');
  await click('Перейти к упражнениям');
  await run(`
    window.delayed = {};
    window.sent = [];
    window.mock = window.fetch;
    window.fetch = async (url, opts) => {
      const body=JSON.parse(opts.body);
      window.sent.push(body.slot);
      if(body.slot!==6) await new Promise(resolve=>{window.delayed[body.slot]=resolve});
      return window.mock(url,opts);
    }; true`);
  await click('Создать весь комплект');
  assert.equal(await run('window.sent.join(",")'),'0,6,12');
  assert.equal(await run('document.querySelector("[data-block=\\"1\\"]").getAttribute("aria-pressed")'),'true');
  await run('const field=document.querySelector("input[aria-label=Ответ]");Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(field,"is");field.dispatchEvent(new Event("input",{bubbles:true}))');
  await delay(120);
  await run('window.delayed[0]()');
  await delay(150);
  assert.equal(await run('document.querySelector("input[aria-label=Ответ]").value'),'is');
  await click('Проверить');
  assert.match(await text(),/Верно/);
  await run('window.delayed[12]()');
  await delay(140);
  assert.match(await text(),/1\/48/);
  await click('Остановить загрузку');
  await run('window.delayed[18]();window.delayed[24]()');
  await delay(160);
  assert.equal(await run('window.sent.length'),5);
  await fits('.tw-panel');
  log('PASS queue, input and answer during generation, cancellation, course, navigation, narrow layout, 9 blocks, writing draft, local score, resume without API');
  server.close();win.destroy();app.exit(0);
}).catch(error=>{log(error.stack);app.exit(1)});
