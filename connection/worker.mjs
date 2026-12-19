const version='2026-07-28';
const tools=['get_connection_status','preview_connection'].map((name,i)=>({
 name,description:i?'Validate a non-personal numeric challenge and return a dry-run preview without saving.':'Check the private IELTS Studio connection. No personal data returned.',
 inputSchema:{type:'object',properties:i?{challenge:{type:'integer',minimum:1,maximum:999999}}:{},required:i?['challenge']:[],additionalProperties:false},
 annotations:{readOnlyHint:true,destructiveHint:false,openWorldHint:false}
}));
const json=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
export default {async fetch(request,env){
 const path=new URL(request.url).pathname;
 if(path!=='/mcp'){
 const file=assets[path==='/'?'/index.html':path];
 if(!file||!['GET','HEAD'].includes(request.method))return new Response(null,{status:404});
 return new Response(request.method==='HEAD'?null:file[1],{headers:{'Content-Type':file[0],'Cache-Control':'no-cache'}})
 }
 if(request.method!=='POST')return new Response(null,{status:405});
 let rpc;
 try{rpc=await request.json()}catch{return json({jsonrpc:'2.0',id:null,error:{code:-32700,message:'Invalid JSON'}},400)}
 const {id,method,params={}}=rpc||{};
 const answer=result=>json({jsonrpc:'2.0',id,result});
 if(method==='server/discover')return answer({supportedVersions:[version],capabilities:{tools:{}}});
 if(method==='initialize')return answer({protocolVersion:params.protocolVersion,capabilities:{tools:{}},serverInfo:{name:'ielts-studio',version:'13.1'}});
 if(method==='notifications/initialized')return new Response(null,{status:202});
 if(method==='tools/list')return answer({tools});
 if(method!=='tools/call')return json({jsonrpc:'2.0',id,error:{code:-32601,message:'Unknown method'}});
 if(!request.headers.get('oai-authenticated-user-id'))return json({error:'Sign-in required'},401);
 const result=(obj,isError=false)=>answer({content:[{type:'text',text:JSON.stringify(obj)}],isError});
 const args=params?.arguments||{};
 if(params?.name==='get_connection_status'&&!Object.keys(args).length)return result({service:'IELTS Studio',version:'13.1',authenticated:true,deviceLinked:false,studyAccess:false,writes:false});
 if(params?.name==='preview_connection'&&Object.keys(args).length===1&&Number.isInteger(args.challenge)&&args.challenge>0&&args.challenge<=999999)return result({id:crypto.randomUUID(),challenge:args.challenge,persisted:false});
 return result({error:'Invalid request'},true)
}};