const {test}=require('node:test');
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const path=require('node:path');
const http=require('node:http');
function request(url,method='GET'){
  return new Promise((resolve,reject)=>{
    const req=http.request(url,{method},res=>{
      const chunks=[];res.on('data',c=>chunks.push(c));res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,body:Buffer.concat(chunks).toString()}));
    });req.on('error',reject);req.end();
  });
}
test('local test server serves app, scripts, HEAD and rejects missing files',async t=>{
  const child=spawn(process.execPath,[path.join(__dirname,'static-server.cjs')],{stdio:'ignore'});
  t.after(()=>child.kill());
  let home;
  for(let i=0;i<60;i++){
    try {home=await request('http://127.0.0.1:8000/');break;}catch {await new Promise(r=>setTimeout(r,50));}
  }
  assert.equal(home?.status,200);
  assert.match(home.body,/id="plan"/);
  const js=await request('http://127.0.0.1:8000/app.js');
  assert.equal(js.status,200);assert.match(js.headers['content-type'],/javascript/);
  const head=await request('http://127.0.0.1:8000/','HEAD');
  assert.equal(head.status,200);assert.equal(head.body,'');
  assert.equal((await request('http://127.0.0.1:8000/no-such-file')).status,404);
  assert.equal((await request('http://127.0.0.1:8000/%2e%2e%2fpackage.json')).status,403);
});
