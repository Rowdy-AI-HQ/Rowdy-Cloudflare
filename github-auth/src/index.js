// Rowdy GitHub auth worker — exchanges OAuth code server-side.
// Secrets (Cloudflare Worker secrets, never in git): GITHUB_CLIENT_ID, GITHUB_CLIENT_SECRET.
// Used by Rowdy-Website assets/js/github-auth.js. Owned by Jayden Imel.
const CORS={'access-control-allow-origin':'*','access-control-allow-methods':'GET,POST,OPTIONS','access-control-allow-headers':'content-type'};
function json(b,s=200){return new Response(JSON.stringify(b),{status:s,headers:{'content-type':'application/json',...CORS}});}
export async function handle(request,env={},fetchImpl=fetch){
 const url=new URL(request.url);
 if(request.method==='OPTIONS')return new Response(null,{headers:CORS});
 if(url.pathname==='/health')return json({ok:true,status:'healthy',service:'rowdy-github-auth',owner:'Jayden Imel',configured:Boolean(env.GITHUB_CLIENT_ID&&env.GITHUB_CLIENT_SECRET)});
 if(url.pathname==='/exchange'&&request.method==='POST'){
  if(!env.GITHUB_CLIENT_ID||!env.GITHUB_CLIENT_SECRET)return json({ok:false,error:'github_auth_not_configured',hint:'Set GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET Worker secrets.'},503);
  let body;try{body=await request.json();}catch{return json({ok:false,error:'invalid_json'},400);}
  if(!body||!body.code)return json({ok:false,error:'code_required'},400);
  const tokenRes=await fetchImpl('https://github.com/login/oauth/access_token',{method:'POST',headers:{'content-type':'application/json',accept:'application/json'},body:JSON.stringify({client_id:env.GITHUB_CLIENT_ID,client_secret:env.GITHUB_CLIENT_SECRET,code:body.code})});
  const token=await tokenRes.json();
  if(!token.access_token)return json({ok:false,error:'github_exchange_failed'},502);
  const userRes=await fetchImpl('https://api.github.com/user',{headers:{authorization:'Bearer '+token.access_token,accept:'application/vnd.github+json','user-agent':'rowdy-github-auth'}});
  const user=await userRes.json();
  if(!user.login)return json({ok:false,error:'github_user_failed'},502);
  return json({ok:true,login:user.login,avatar_url:user.avatar_url,html_url:user.html_url});}
 return json({ok:false,error:'not_found',routes:['GET /health','POST /exchange']},404);}
export default{fetch:(r,e)=>handle(r,e)};
