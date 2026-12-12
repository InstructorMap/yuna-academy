window.ACSAExamEngine=(function createExamEngine(){
function shuffle(items,rng=Math.random){const a=items.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function randomize(q,rng){const order=shuffle(q.options.map((_,i)=>i),rng);return {...q,options:order.map(i=>q.options[i]),correct:order.indexOf(q.correct)}}
function build(bank,mode,module,rng=Math.random){let selected=[];if(mode==="module"){selected=shuffle(bank.filter(q=>q.track==="paramedico"&&q.module===module),rng).slice(0,8)}else if(mode==="roe"){selected=shuffle(bank.filter(q=>q.track==="roe"),rng).slice(0,12)}else{const ms=mode==="partial1"?[1,2,3,4,5,6]:mode==="partial2"?[7,8,9,10,11,12]:Array.from({length:12},(_,i)=>i+1);for(const m of ms)selected.push(...shuffle(bank.filter(q=>q.track==="paramedico"&&q.module===m),rng).slice(0,3));selected=shuffle(selected,rng)}return selected.map(q=>randomize(q,rng))}
function score(questions,answers,threshold=70){const correct=questions.reduce((n,q,i)=>n+Number(Number.isInteger(answers[i])&&answers[i]===q.correct),0),total=questions.length,percent=total?Math.round(correct*100/total):0;return {correct,total,percent,passed:total>0&&correct*100>=threshold*total}}
return {shuffle,randomize,build,score}
})();
