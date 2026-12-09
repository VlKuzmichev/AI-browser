export function verificationDates(records) {
 const dates=[];
 for(const record of records){
  for(const [key,value]of Object.entries(record || {})){
   if(/^unverified/i.test(key))continue;
   if(/verifiedAt$/i.test(key)&&typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)){
    const date=new Date(value+'T00:00:00Z');
    if(Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===value)dates.push(value);
   }
   if(value && typeof value==='object')dates.push(...verificationDates(Array.isArray(value)?value:[value]));
  }
 }
 return dates;
}
const footer=document.createElement('footer');footer.className='data-freshness';footer.setAttribute('aria-label','Актуальность данных');footer.textContent='Загрузка сведений об актуальности…';document.querySelector('main').append(footer);
const results=await Promise.allSettled(['llm-models','ai-agents','local-models','local-runtimes','benchmarks','news'].map(async name=>{
 const response=await fetch('./data/'+name+'.json');if(!response.ok)throw new Error('Ошибка загрузки');const records=await response.json();if(!Array.isArray(records))throw new Error('Некорректный формат');return verificationDates(records);
}));
const dates=results.filter(result=>result.status==='fulfilled').flatMap(result=>result.value).sort();
const failed=results.some(result=>result.status==='rejected');
footer.textContent=dates.length?'Последняя проверка отдельных сведений — '+dates.at(-1)+'. Часть записей требует проверки по источникам.':'Подтверждённая дата актуализации недоступна.';
if(failed)footer.textContent+=' Сведения об актуальности загружены частично.';
