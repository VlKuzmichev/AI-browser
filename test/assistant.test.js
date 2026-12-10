import test from 'node:test';
import assert from 'node:assert/strict';
import {Readable} from 'node:stream';

process.env.AI_API_KEY='test-key';
process.env.AI_MODEL_NAME='test-model';
process.env.AI_MODEL_URL='https://model.example/v1';
const {default:handleRequest}=await import('../api/assistant.js');

function request(url,method='GET',body=''){
  const req=Readable.from(body?[body]:[]);
  req.url=url;req.method=method;
  const res={status:0,body:'',writeHead(status){this.status=status;},end(chunk){this.body=String(chunk??'');}};
  return handleRequest(req,res).then(()=>res);
}

test('чат передаёт каталог и ключ модели, возвращает рекомендацию',async()=>{
  const originalFetch=globalThis.fetch;
  globalThis.fetch=async(url,options)=>{
    assert.equal(String(url),'https://model.example/v1/chat/completions');
    assert.equal(options.headers.Authorization,'Bearer test-key');
    const body=JSON.parse(options.body);
    assert.equal(body.model,'test-model');
    assert.match(body.messages[0].content,/GPT-5 mini/);
    assert.match(body.messages[0].content,/любых сфер применения/);
    assert.doesNotMatch(body.messages[0].content,/соискател|поиск работы/);
    return {ok:true,json:async()=>({choices:[{message:{content:'Для анализа документов рассмотрите GPT-5 mini.'}}]})};
  };
  try{
    const answer=await request('/api/assistant','POST',JSON.stringify({messages:[{role:'user',content:'Нужно анализировать документы'}],catalog:[{id:'models-4',name:'GPT-5 mini'}]}));
    assert.equal(answer.status,200);
    assert.match(JSON.parse(answer.body).reply,/GPT-5 mini/);
    const secret=await request('/.env');
    assert.equal(secret.status,404);
  }finally{globalThis.fetch=originalFetch;}
});
