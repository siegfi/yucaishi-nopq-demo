'use strict';
// 本機會員示意，僅在當前頁面記錄虛構來源。正式會員必須由伺服器配置與核對。
let provider='',myCode='',boundTo='',pendingCode='',invites=[];
const referralAlphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const demoFriend='FRND7826';
function randomCode(){
 const bytes=crypto.getRandomValues(new Uint8Array(8));
 return Array.from(bytes,n=>referralAlphabet[n%32]).join('');
}
function chooseProvider(label){
 if(verifiedDemo)return;
 provider=label;
 $('providers').hidden=true;
 $('socialConfirm').hidden=false;$('socialTitle').textContent='使用 '+label+' 登入 · 示範';
 $('receipt').textContent='';$('socialConfirm').focus();
}
function restoreProviders(){
 $('providers').hidden=false;$('socialConfirm').hidden=true;
}
$('google').onclick=()=>chooseProvider('Google');
$('facebook').onclick=()=>chooseProvider('Facebook');
$('cancelSocial').onclick=()=>{provider='';restoreProviders();$('receipt').textContent='已取消，結果仍保留在原工具頁。';};
$('noEmail').onclick=()=>{restoreProviders();verify(false);};
$('socialOK').onclick=()=>{
 if(!['Google','Facebook'].includes(provider)||$('socialConfirm').hidden||verifiedDemo||location.hash!=='#member')return;
 completeDemo(provider);
};
function startInvites(label){
 provider=label;
 if(!myCode){do{myCode=randomCode();}while(myCode===demoFriend);}
 $('ownCode').textContent=myCode;
 $('identity').textContent='我的會員 · '+provider+' 示範登入';
 drawInvites();
}
function atTime(){return new Date().toLocaleString('zh-TW',{hour12:false});}
function drawInvites(){
 $('entryRow').hidden=!!boundTo||!!pendingCode;
 $('confirmBind').hidden=!pendingCode;$('linked').hidden=!boundTo;
 $('bindText').textContent=pendingCode?'確認使用 '+pendingCode+'？每個會員限綁一位推薦人。':'';
 $('linked').textContent=boundTo?'推薦來源　'+boundTo.code+' · 已於 '+boundTo.when+' 綁定':'';
 $('inviteCount').textContent='已綁定 '+invites.length+' 人　／　完成首次試批 '+invites.filter(v=>v.first).length+' 人';
 $('inviteHistory').replaceChildren();
 invites.forEach((v,i)=>$('inviteHistory').append(make('li','朋友 '+(i+1)+'　'+v.when+' 綁定'+(v.first?'，'+v.first+' 完成首次試批':'，尚未試批'))));
 $('fakeFirst').disabled=!invites.some(v=>!v.first);
 $('sampleCode').disabled=!!boundTo||!!pendingCode;
}
function resetInvites(){
 myCode=provider=pendingCode=boundTo='';invites=[];
 for(const k of ['refNotice','identity','ownCode'])$(k).textContent='';
 $('friendCode').value='';$('inviteLog').open=$('refDemo').open=false;
 drawInvites();restoreProviders();
}
$('copyCode').onclick=async()=>{
 if(!verifiedDemo||!myCode)return;
 const code=myCode;
 try{await navigator.clipboard.writeText(code);if(code===myCode)$('refNotice').textContent='已複製自己的推薦碼。';}
 catch{if(code===myCode)$('refNotice').textContent='瀏覽器未允許複製，請長按或選取自己的推薦碼。';}
};
$('checkCode').onclick=()=>{
 if(!verifiedDemo||boundTo||pendingCode)return;
 const v=$('friendCode').value.replace(/[\s-]/g,'').toUpperCase();
 const note=$('refNotice');
 if(v===myCode){note.textContent='不能使用自己的推薦碼。';return;}
 if(v!==demoFriend){note.textContent='找不到這組推薦碼。這裡只接受下方的示範朋友碼。';return;}
 pendingCode=v;note.textContent='核對完成，尚未綁定。';drawInvites();$('bind').focus();
};
$('editCode').onclick=()=>{pendingCode='';drawInvites();$('refNotice').textContent='已取消綁定，請修改後重新核對。';$('friendCode').focus();};
$('bind').onclick=()=>{
 if(!verifiedDemo||boundTo||pendingCode!==demoFriend)return;
 boundTo={code:pendingCode,when:atTime(),method:provider};pendingCode='';$('friendCode').value='';
 $('refNotice').textContent='已記下邀請你的推薦來源。測試體驗不發放額度。';drawInvites();
};
$('sampleCode').onclick=()=>{if(!verifiedDemo||boundTo)return;$('friendCode').value=demoFriend;$('friendCode').focus();};
$('fakeInvite').onclick=()=>{
 if(!verifiedDemo)return;
 invites.push({when:atTime(),first:null,code:myCode});drawInvites();$('inviteLog').open=true;
};
$('fakeFirst').onclick=()=>{
 const item=invites.find(v=>!v.first);if(!verifiedDemo||!item)return;
 item.first=atTime();drawInvites();$('inviteLog').open=true;
};