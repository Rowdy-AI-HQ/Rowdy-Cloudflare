// palmAi chat on Cloudflare — serves the same palmAi site as GitHub Pages.
// Origin: https://rowdy-ai-hq.github.io/Card-a-Rowt/ (source: Card-a-Rowt/palmAi)
// Chat connects to APIv3 + rowdy-usage from the page JS. Owner: Jayden Imel.
const ORIGIN='https://rowdy-ai-hq.github.io/Card-a-Rowt';
export default{async fetch(request,env){const url=new URL(request.url);if(url.pathname==='/health')return Response.json({ok:true,service:'palmAi chat',owner:'Jayden Imel',origin:ORIGIN,usage:'https://rowdy-usage.areturns13.workers.dev/',api:'https://apiv3.areturns13.workers.dev/chat'});const path=url.pathname==='/'?'/index.html':url.pathname;const target=(env&&env.ORIGIN||ORIGIN)+path+url.search;const res=await fetch(target,{headers:{accept:request.headers.get('accept')||'*/*'}});const headers=new Headers(res.headers);headers.set('x-rowdy-service','palmai-chat');return new Response(res.body,{status:res.status,headers});}};
