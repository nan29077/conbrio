import { randomBytes } from "node:crypto";
import { addUser, atomic, one, run } from "./db.ts";
import { issueSession, sha } from "./actions.ts";
import { ensure } from "./model.ts";
import { rememberSocialContact } from "./onboard.ts";

const providers = {
  kakao: { authorize:"https://kauth.kakao.com/oauth/authorize", token:"https://kauth.kakao.com/oauth/token", profile:"https://kapi.kakao.com/v2/user/me" },
  naver: { authorize:"https://nid.naver.com/oauth2.0/authorize", token:"https://nid.naver.com/oauth2.0/token", profile:"https://openapi.naver.com/v1/nid/me" },
};
export type Provider = keyof typeof providers;
function credentials(provider: Provider) {
  const prefix=provider.toUpperCase();
  return { id:process.env[prefix+"_CLIENT_ID"] || "", secret:process.env[prefix+"_CLIENT_SECRET"] || "" };
}
export function socialReady(provider: Provider) {
  const { id,secret }=credentials(provider);
  return !!id && (provider==="kakao" || !!secret);
}
export function startSocial(provider: Provider, callback: string) {
  ensure(socialReady(provider),"소셜 로그인 연결을 준비하고 있습니다.",503);
  const state=randomBytes(32).toString("hex");
  run("DELETE FROM socialFlows WHERE expires<=?",Date.now());
  run("INSERT INTO socialFlows VALUES(?,?,?)",sha(state),provider,Date.now()+600000);
  const url=new URL(providers[provider].authorize);
  url.search=new URLSearchParams({response_type:"code",client_id:credentials(provider).id,redirect_uri:callback,state}).toString();
  return { state,url:url.href };
}
export async function completeSocial(provider: Provider, callback: string, query: URLSearchParams, browserState: string, oldToken: string, entry: string, request: typeof fetch = fetch) {
  const state=query.get("state") || "";
  ensure(state.length===64 && state===browserState,"로그인을 다시 시작해 주세요.");
  ensure(run("DELETE FROM socialFlows WHERE digest=? AND provider=? AND expires>?",sha(state),provider,Date.now()).changes===1,"로그인 요청이 만료되었습니다.");
  const code=query.get("code");
  ensure(!query.has("error") && code,"소셜 로그인 동의가 완료되지 않았습니다.");
  const keys=credentials(provider),endpoints=providers[provider];
  const form=new URLSearchParams({grant_type:"authorization_code",client_id:keys.id,redirect_uri:callback,code,state});
  if(keys.secret)form.set("client_secret",keys.secret);
  const token=await request(endpoints.token,{method:"POST",body:form,signal:AbortSignal.timeout(10000),redirect:"error"});
  ensure(token.ok,"로그인 제공자에 연결할 수 없습니다.",502);
  const access=(await token.json()).access_token;
  ensure(typeof access==="string" && access.length>0,"로그인 승인을 확인할 수 없습니다.",401);
  const profile=await request(endpoints.profile,{headers:{Authorization:"Bearer "+access},signal:AbortSignal.timeout(10000),redirect:"error"});
  ensure(profile.ok,"회원 확인을 완료하지 못했습니다.",502);
  const body=await profile.json();
  const raw=provider==="naver" ? body.response?.id : body.id;
  ensure((typeof raw==="string" && raw.length>0 && raw.length<=255)||(typeof raw==="number" && Number.isSafeInteger(raw) && raw>0),"회원 식별 정보를 확인할 수 없습니다.",401);
  const subject=String(raw);
  const nickname=provider==="naver"?body.response?.nickname:body.kakao_account?.profile?.nickname;
  // 배송지·연락처 기본값: 카카오는 배송지 API와 전화번호, 네이버는 휴대전화(네이버 로그인은 주소를 주지 않는다).
  const phone=provider==="naver"?body.response?.mobile:body.kakao_account?.phone_number;
  let address="";
  if(provider==="kakao"){
    try{
      const shipping=await request("https://kapi.kakao.com/v1/user/shipping_address",{headers:{Authorization:"Bearer "+access},signal:AbortSignal.timeout(6000),redirect:"error"});
      if(shipping.ok){
        const list=(await shipping.json()).shipping_addresses || [];
        const pick=list.find((a:any)=>a.is_default) || list[0];
        if(pick)address=[pick.base_address,pick.detail_address].filter(Boolean).join(" ");
      }
    }catch{}
  }
  return atomic(()=>{
    let uid=one("SELECT userId FROM socialIdentities WHERE provider=? AND subject=?",provider,subject)?.userId;
    if(!uid){
      const store=one("SELECT id FROM stores WHERE id=?",entry);
      uid=addUser(typeof nickname==="string" && nickname.trim()?nickname.trim().slice(0,35):"콘브리오 이웃","customer",store?.id || "",false,provider);
      run("INSERT INTO socialIdentities VALUES(?,?,?)",provider,subject,uid);
      run("UPDATE users SET needsPickup=1 WHERE id=?",uid);
    }
    rememberSocialContact(uid,{phone,address});
    return issueSession(uid,oldToken);
  });
}
