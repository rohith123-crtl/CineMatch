const $ = id => document.getElementById(id);
const dialog = document.querySelector('dialog');
let movies=[], library={}, order=[], prefs={}, limit=12, busy=false;
function node(tag,text,cls=''){
  const el=document.createElement(tag);
  el.textContent=text;
  el.className=cls;
  return el;
}
function button(text,action,cls){
  const el=node('button',text,cls);
  el.onclick=action;
  return el;
}
function modal(title,...children){
  $('content').replaceChildren(node('h2',title),...children);
  if(!dialog.open) dialog.showModal();
  dialog.scrollTop=0;
}
async function update(change={}){
  if(busy) return false;
  busy=true;
  try{
    const response=await fetch('/dashboard',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({prefs,...change})});
    if(!response.ok) throw Error();
    ({library,order}=await response.json());
    $('error').textContent='';
    render();
    return true;
  }catch{
    $('error').textContent='Could not reach CineMatch. Restart the server and reload.';
    return false;
  }finally{busy=false}
}
function ids(state){
  return Object.keys(library).filter(i=>library[i].state===state).map(Number);
}
function list(state){
  const entries=ids(state);
  modal(state==='watched'?'Watched':'To watch',node('p',entries.length+' titles'),
    ...entries.map(i=>button(movies[i].title+' · '+movies[i].year,()=>detail(i,state),'item')));
}
function detail(i,back){
  const m=movies[i], entry=library[i]||{};
  async function save(state,stars=0){
    if(await update({id:i,state,stars})){
      if(back) list(back);
      else dialog.close();
    }
  }
  const rating=node('div','');
  for(let n=1;n<=5;n++) rating.append(button(n+' ★',()=>save('watched',n),entry.stars===n?'active':''));
  modal(m.title,node('p',[m.year,m.language,m.type,...m.genres].join(' · ')),node('p',m.synopsis),
    node('p',m.director+' · '+m.cast.join(', ')),node('strong','Rate as watched'),rating,
    button(entry.state==='watched'?'Remove from watched':'Mark watched',()=>save(entry.state==='watched'?'':'watched'),'primary'),
    button(entry.state==='saved'?'Remove from list':entry.state==='watched'?'Move to watchlist & clear rating':'To watch',()=>save(entry.state==='saved'?'':'saved')));
  if(back) $('content').append(button('← Back to list',()=>list(back)));
}
function quiz(){
  const draft={...prefs};
  const questions=[['type','Movie or series?'],['mood','What mood are you in?'],['genre','Which genre sounds good?'],['language','Any language preference?']];
  function step(index){
    const [key,title]=questions[index];
    const options=[...new Set(movies.flatMap(m=>m[key+'s']||m[key]))].sort();
    const select=node('select','');
    select.setAttribute('aria-label',title);
    select.add(new Option('Surprise me',''));
    options.forEach(s=>select.add(new Option(s,s)));
    select.value=draft[key]||'';
    modal(title,node('small','QUESTION '+(index+1)+' / 4'),select,
      button(index===3?'Show my matches':'Continue →',async()=>{
        draft[key]=select.value;
        if(index<3) return step(index+1);
        prefs=draft;
        $('search').value='';
        limit=12;
        if(await update()) dialog.close();
      },'primary'));
    if(index) $('content').append(button('Back',()=>step(index-1)));
  }
  step(0);
}
function render(){
  for(const state of ['watched','saved']) $(state).firstChild.textContent=ids(state).length;
  const q=$('search').value.trim().toLowerCase();
  const results=q?movies.map((_,i)=>i).filter(i=>[movies[i].title,movies[i].director,...movies[i].cast].join(' ').toLowerCase().includes(q)):order;
  $('heading').textContent=q?'Search results':Object.keys(prefs).length?'Your matches':'Top picks';
  $('summary').textContent=results.length?results.length+' titles · '+(q?'Full catalogue':Object.values(prefs).filter(Boolean).join(' / ')||'Ranked by ratings'):'No matches. Try another language or format.';
  $('grid').replaceChildren();
  results.slice(0,limit).forEach((i,index)=>{
    const m=movies[i];
    const card=button('',()=>detail(i),'card');
    card.style.setProperty('--h',String((i*137)%360));
    card.style.setProperty('--delay',Math.min(index,8)*35+'ms');
    card.append(node('small',m.type+' · ★ '+m.rating+(library[i]?' · '+library[i].state:'')),node('strong',m.title),node('span',m.year+' · '+m.language+' · '+m.genres[0]));
    $('grid').append(card);
  });
  $('more').hidden=results.length<=limit;
}
async function headlines(){
  const box=$('stories');
  try{
    const stories=await (await fetch('/news')).json();
    if(!stories.length) throw Error();
    box.replaceChildren();
    for(const story of stories){
      const link=node('a',story.title+' ↗');
      link.prepend(node('small','Variety · '+story.date));
      link.href=story.link;
      link.target='_blank';
      link.rel='noopener';
      box.append(link);
    }
  }catch{
    const link=node('a','Open Variety film news ↗');
    link.href='https://variety.com/v/film/news/';
    link.target='_blank';
    box.replaceChildren(node('p','Live headlines unavailable.'),link,button('Retry',headlines));
  }
}
async function start(){
  movies=await (await fetch('/catalog')).json();
  await update();
  $('quiz').onclick=quiz;
  $('search').oninput=()=>{limit=12;render()};
  $('more').onclick=()=>{limit+=12;render()};
  $('all').onclick=()=>{prefs={};limit=12;$('search').value='';update()};
  for(const state of ['saved','watched']) $(state).onclick=()=>list(state);
  headlines();
  quiz();
}
start().catch(()=>$('error').textContent='Unable to load catalogue. Restart CineMatch.');
