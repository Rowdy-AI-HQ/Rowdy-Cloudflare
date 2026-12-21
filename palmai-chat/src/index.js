// Cloudflare route pointing to GitHub Pages palmAi (Ji correction: link, not separate copy).
// https://palmai-chat.areturns13.workers.dev/ -> https://rowdy-ai-hq.github.io/Card-a-Rowt/
// /main -> main org GitHub Pages. /health JSON. Owner: Jayden Imel.
const PALMAI='https://rowdy-ai-hq.github.io/Card-a-Rowt/';
const MAIN='https://rowdy-ai-hq.github.io/Rowdy-Website/';
export default{async fetch(request){const url=new URL(request.url);if(url.pathname==='/health')return Response.json({ok:true,service:'palmAi Cloudflare route',owner:'Jayden Imel',pointsTo:PALMAI,mainWebsite:MAIN,usage:'https://rowdy-usage.areturns13.workers.dev/',api:'https://apiv3.areturns13.workers.dev/chat'});if(url.pathname==='/main'||url.pathname==='/website')return Response.redirect(MAIN,302);return Response.redirect(PALMAI,302);}};
