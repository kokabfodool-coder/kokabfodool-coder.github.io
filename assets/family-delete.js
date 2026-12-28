// Prevent partial Firestore deletes. A failed Auth call is compensated only
// after confirming that the same account still exists. Never overwrite new data.
export async function closeFamily({config,uid,token,auth,request}){
 const root='projects/'+config.projectId+'/databases/(default)';
 const endpoint='https://firestore.googleapis.com/v1/';
 const commit=writes=>request(endpoint+root+'/documents:commit',{token,method:'POST',data:{writes}});
 const names=(config.familySync?['familyBackups','familySync']:['familyBackups'])
  .flatMap(kind=>Array.from({length:6},(_,i)=>root+'/documents/'+kind+'/'+uid+'/slots/'+(i+1)));
 const backups=await Promise.all(names.map(async name=>{
  try{
   const doc=await request(endpoint+name,{token});
   if(!doc.fields||!doc.updateTime)throw Error('Invalid document');
   return {name,fields:doc.fields,time:doc.updateTime};
  }catch(e){if(e.status===404)return {name};throw e}
 }));
 const previous=backups.filter(x=>x.time);
 await commit(backups.map(x=>({delete:x.name,currentDocument:x.time?{updateTime:x.time}:{exists:false}})));
 try{await auth('delete',{idToken:token})}
 catch{
  try{
   const account=(await auth('lookup',{idToken:token})).users?.[0];
   if(account?.localId!==uid)throw Error('unknown state');
   if(previous.length)await commit(previous.map(({name,fields})=>({update:{name,fields},currentDocument:{exists:false}})));
   throw Error('restored');
  }catch(e){
   if(e.message==='restored')throw e;
   throw Error('unconfirmed');
  }
 }
}
