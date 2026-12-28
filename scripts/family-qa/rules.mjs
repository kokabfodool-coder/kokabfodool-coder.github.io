import {readFileSync} from 'node:fs';
import {initializeTestEnvironment,assertFails,assertSucceeds} from '@firebase/rules-unit-testing';
import {doc,getDoc,setDoc,deleteDoc} from 'firebase/firestore';
if(!process.env.FIRESTORE_EMULATOR_HOST?.startsWith('127.0.0.1:'))throw Error('Local emulator required');
const env=await initializeTestEnvironment({projectId:'demo-fudool',firestore:{rules:readFileSync('firestore.rules','utf8')}});
try{
 const parent=env.authenticatedContext('family',{email_verified:true}).firestore();
 const other=env.authenticatedContext('another',{email_verified:true}).firestore();
 const pending=env.authenticatedContext('family',{email_verified:false}).firestore();
 const path='familySync/family/slots/1',slot=doc(parent,path);
 const value={owner:'a'.repeat(36),payload:'{"version":2}'};
 await assertSucceeds(setDoc(slot,value));
 await assertSucceeds(setDoc(slot,{...value,payload:'{"version":2,"games":{}}'}));
 await assertSucceeds(getDoc(slot));
 for(const db of [other,pending,env.unauthenticatedContext().firestore()]){
  await assertFails(getDoc(doc(db,path)));
  await assertFails(setDoc(doc(db,path),value));
  await assertFails(deleteDoc(doc(db,path)));
 }
 await assertFails(setDoc(slot,{...value,owner:'b'.repeat(36)}));
 await assertFails(setDoc(slot,{...value,name:'unexpected'}));
 await assertFails(setDoc(slot,{...value,payload:'x'.repeat(262145)}));
 await assertFails(setDoc(doc(parent,'familySync/family/slots/7'),value));
 const legacy=doc(parent,'familyBackups/family/slots/6');
 await assertSucceeds(setDoc(legacy,{version:1,levels:'memory:123;counting:312'}));
 await assertFails(setDoc(legacy,value));
 await assertSucceeds(deleteDoc(slot));await assertSucceeds(getDoc(legacy));
 console.log('PASS emulator: verified owners only, immutable player links, six slots and unchanged legacy format');
}finally{await env.cleanup()}
