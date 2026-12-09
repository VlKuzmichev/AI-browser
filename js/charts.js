export function barChart(entries, { title, unit, maximum }) {
 const values=entries.filter(entry=>Number.isFinite(entry.value)&&entry.value>=0);
 const upper=maximum ?? Math.max(1,...values.map(entry=>entry.value));
 if(!Number.isFinite(upper)||upper<=0)throw new Error('Некорректная шкала диаграммы');
 const figure=document.createElement('figure');figure.className='bar-chart';
 const caption=document.createElement('figcaption');caption.textContent=title;figure.append(caption);
 const scale=document.createElement('p');scale.textContent=`Шкала от 0 до ${upper.toLocaleString('ru-RU')} ${unit}. Точные значения и источники приведены в таблице.`;figure.append(scale);
 for(const entry of values){
  const row=document.createElement('div');row.className='bar-chart-row';
  const label=document.createElement('span');label.textContent=entry.name;
  const track=document.createElement('div');track.className='bar-chart-track';track.setAttribute('aria-hidden','true');
  const bar=document.createElement('div');bar.className='bar-chart-fill';bar.style.width=Math.min(100,entry.value/upper*100)+'%';track.append(bar);
  const value=document.createElement('span');value.textContent=entry.value.toLocaleString('ru-RU')+' '+unit;
  row.append(label,track,value);figure.append(row);
 }
 return figure;
}
