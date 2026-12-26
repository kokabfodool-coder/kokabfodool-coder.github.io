const http=require("node:http"),{Pool}=require("pg");
const db=new Pool({connectionString:process.env.DATABASE_URL,max:3,connectionTimeoutMillis:9000});
const origins=new Set(["https://kokabfodool.com","https://www.kokabfodool.com","https://appassets.androidplatform.net","https://kokabfodool-coder.github.io"]);
let minute=0,count=0;
http.createServer(async(req,res)=>{
 const end=(code,data="")=>{res.writeHead(code);res.end(data)};
 res.setHeader("Cache-Control","no-store");
 if(req.url==="/health")return end(200,"ok");
 if(!origins.has(req.headers.origin))return end(403);
 res.setHeader("Access-Control-Allow-Origin",req.headers.origin);
 res.setHeader("Vary","Origin");
 if(req.method!=="POST")return end(405);
 const m=Math.floor(Date.now()/60000);if(minute!==m){minute=m;count=0}
 if(++count>600)return end(429);
 try{
 if(req.url==="/stats"){
 let pass="";for await(const chunk of req){pass+=chunk;if(pass.length>80)return end(400)}
 if(!process.env.REPORT_CODE||pass!==process.env.REPORT_CODE)return end(401);
 const q=await db.query("select day::text as d,book,source,n::integer as n, (now() at time zone 'Asia/Dubai')::date-day as age from book_clicks where source <> 'test' order by day desc");
 res.setHeader("Content-Type","application/json");return end(200,JSON.stringify(q.rows));
 }
 const match=req.url.match(/^\/click\/(space|dino|ocean|jungle)\/(facebook|instagram|youtube|site|app|test)$/);
 if(!match)return end(404);
 if(/bot|crawler|spider|facebookexternalhit|preview|headless/i.test(req.headers['user-agent']||""))return end(204);
 await db.query("insert into book_clicks(book,source) values($1,$2) on conflict(day,book,source) do update set n=book_clicks.n+1",match.slice(1));return end(204);
 }catch{end(503)}
}).listen(process.env.PORT||3000,"0.0.0.0");