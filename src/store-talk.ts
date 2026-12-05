import { createHmac, randomUUID } from "node:crypto";
import { atomic, demo, now, one, rows, run, notice, type Row } from "./db.ts";
import { ensure, integer, scoped, str } from "./model.ts";

function configured(kind: string) {
  const env = process.env;
  return !!(env.SOLAPI_API_KEY && env.SOLAPI_API_SECRET && env.SOLAPI_PF_ID &&
    (kind === "ready" ? env.SOLAPI_PICKUP_TEMPLATE : env.SOLAPI_GROUPBUY_TEMPLATE) &&
    env.PUBLIC_BASE_URL?.startsWith("https://"));
}
function balance(store: string) {
  return Number(one(`SELECT COALESCE((SELECT sum(quantity) FROM talkTopups WHERE storeId=? AND approved IS NOT NULL),0)
    -(SELECT count(*) FROM talkDeliveries d JOIN talkBatches b ON b.id=d.batchId
      WHERE b.storeId=? AND d.status NOT IN ('excluded','rejected')) AS n`,store,store)!.n);
}
function recipients(store: string, kind: string, order: string) {
  if (kind === "ready") {
    return rows("SELECT u.* FROM orders o JOIN users u ON u.id=o.userId WHERE o.id=? AND o.storeId=? AND o.status='ready' AND u.role='customer' AND u.disabled=0",order,store);
  }
  return rows("SELECT * FROM users WHERE role='customer' AND disabled=0 AND favoriteStore=? AND needsPickup=0 AND marketing=1 AND kakao=1 ORDER BY id",store);
}
function reachable(user: Row) {
  return /^01[016789]\d{7,8}$/.test(user.phone) || (demo && user.id.startsWith("demo-"));
}
export function talkOverview(actor: Row) {
  const stores = actor.role === "admin" ? rows("SELECT id FROM stores") : [{id:actor.storeId}];
  return stores.map(({id}) => ({
    storeId:id, balance:balance(id), promoReady:demo || configured("branch"), pickupReady:demo || configured("ready"),
    topups:rows("SELECT * FROM talkTopups WHERE storeId=? ORDER BY created DESC",id),
    uncertain:actor.role==="admin" ? rows(`SELECT d.batchId,d.userId,u.name,b.created FROM talkDeliveries d
      JOIN talkBatches b ON b.id=d.batchId JOIN users u ON u.id=d.userId
      WHERE b.storeId=? AND d.status='checking' AND d.providerRef<? ORDER BY b.created`,id,new Date(Date.now()-60000).toISOString()) : [],
    batches:rows(`SELECT b.id,b.kind,b.created,d.status,count(*) AS quantity FROM talkBatches b
      JOIN talkDeliveries d ON d.batchId=b.id WHERE b.storeId=? GROUP BY b.id,d.status ORDER BY b.created DESC LIMIT 100`,id),
  }));
}
export function storeTalk(actor: Row, b: Row) {
  ensure(["admin","owner"].includes(actor.role),"운영 계정이 필요합니다.",403);
  const store=str(b.storeId);
  scoped(actor,store);
  ensure(one("SELECT id FROM stores WHERE id=?",store),"등록된 매장을 선택해 주세요.");
  if (b.action==="talkReconcile") {
    ensure(actor.role==="admin","본사 확인이 필요합니다.",403);
    ensure(["accepted","rejected"].includes(b.result),"접수 확인 결과를 선택해 주세요.");
    const ref=str(b.reference,120);
    ensure(run(`UPDATE talkDeliveries SET status=?,providerRef=? WHERE batchId=? AND userId=? AND status='checking' AND providerRef<?
      AND EXISTS(SELECT 1 FROM talkBatches WHERE id=batchId AND storeId=?)`,b.result,ref,str(b.batchId,240),str(b.userId),new Date(Date.now()-60000).toISOString(),store).changes===1,"이미 처리했거나 발송 결과 확인 중입니다.",409);
    return {};
  }
  if (b.action === "talkApprove") {
    ensure(actor.role === "admin","본사만 충전을 승인할 수 있습니다.",403);
    ensure(one("SELECT id FROM talkTopups WHERE id=? AND storeId=?",str(b.id),store),"충전 요청이 없습니다.");
    run("UPDATE talkTopups SET approved=?,approvedBy=? WHERE id=? AND storeId=? AND approved IS NULL",now(),actor.id,b.id,store);
    return {};
  }
  const key=actor.id + ":" + store + ":" + str(b.key,80);
  if (b.action === "talkTopup") {
    const quantity=integer(b.quantity,1,100000);
    run("INSERT OR IGNORE INTO talkTopups(id,storeId,quantity,created) VALUES(?,?,?,?)",key,store,quantity,now());
    return {};
  }
  const kind=str(b.kind), order=kind==="ready" ? str(b.orderId) : "";
  ensure(["branch","head","ready"].includes(kind),"발송 종류를 확인해 주세요.");
  ensure(kind!=="head" || actor.role==="admin","본사 발송 권한이 필요합니다.",403);
  ensure(demo || configured(kind),"발송 채널과 템플릿 연결이 필요합니다.",503);
  if (kind!=="ready") ensure(one("SELECT storeId FROM malls WHERE enabled=1"+(kind==="branch" ? " AND storeId=?" : ""),...(kind==="branch" ? [store] : [])),"먼저 콘브리오몰을 공개해 주세요.");
  if (b.action==="talkSend" && one("SELECT id FROM talkBatches WHERE id=?",key)) return {};
  const users=recipients(store,kind,order);
  const numbers=new Set<string>();
  const eligible=users.filter(u=>{
    const phone=demo && u.phone.includes("*") ? u.id : u.phone;
    if (!reachable(u) || numbers.has(phone)) return false;
    numbers.add(phone);
    return true;
  });
  const available=balance(store);
  if (b.action==="talkPreview") return {eligible:eligible.length,excluded:users.length-eligible.length,balance:available};
  ensure(eligible.length>0 && available>=eligible.length,"수신 대상과 잔여 발송 건수를 확인해 주세요.",409);
  ensure(b.expected===eligible.length,"대상 인원이 변경되었습니다. 발송 내용을 다시 확인해 주세요.",409);
  if (kind==="ready") ensure(!one(`SELECT 1 FROM talkBatches b JOIN talkDeliveries d ON b.id=d.batchId WHERE kind='ready' AND orderId=? AND d.status NOT IN ('rejected','excluded')`,order),"이미 접수된 픽업 안내입니다.",409);
  run("INSERT INTO talkBatches VALUES(?,?,?,?,?)",key,store,kind,order,now());
  const link=talkPath(kind,store);
  for (const u of eligible) {
    run("INSERT INTO talkDeliveries(batchId,userId,status) VALUES(?,?,?)",key,u.id,demo?"demo":"queued");
    if (demo) notice(u.id,kind==="ready"?"픽업 준비 안내":"우리 동네 공동구매",one("SELECT name FROM stores WHERE id=?",store)!.name,link);
  }
  return {};
}
function talkPath(kind: string,store: string) {
  if (kind==="ready") return "/?store="+encodeURIComponent(store)+"#orders";
  return kind==="head" ? "/?source=kakao&catalog=mall-stores" : "/?mall="+encodeURIComponent(store)+"&source=kakao";
}
// Claim each recipient before contacting the provider. An ambiguous response must never cause an automatic duplicate send.
export async function deliverStoreTalk(request: typeof fetch = fetch) {
  if (demo) return;
  const job=atomic<Row | undefined>(()=>{
    const row=one(`SELECT b.*,d.userId,s.name AS storeName FROM talkDeliveries d JOIN talkBatches b ON b.id=d.batchId
      JOIN stores s ON s.id=b.storeId WHERE d.status='queued' ORDER BY b.created LIMIT 1`);
    if (!row) return;
    const user=one("SELECT * FROM users WHERE id=?",row.userId);
    const valid=user && !user.disabled && reachable(user) && (row.kind==="ready"
      ? one("SELECT id FROM orders WHERE id=? AND storeId=? AND userId=? AND status='ready'",row.orderId,row.storeId,user.id)
      : user.favoriteStore===row.storeId && user.marketing && user.kakao &&
        one("SELECT storeId FROM malls WHERE enabled=1"+(row.kind==="branch"?" AND storeId=?":""),...(row.kind==="branch"?[row.storeId]:[])));
    if (!valid) {
      run("UPDATE talkDeliveries SET status='excluded' WHERE batchId=? AND userId=?",row.id,row.userId);
      return;
    }
    if (!configured(row.kind)) return;
    run("UPDATE talkDeliveries SET status='checking',providerRef=? WHERE batchId=? AND userId=?",now(),row.id,row.userId);
    return {...row,phone:user!.phone};
  });
  if (!job) return;
  const env=process.env, date=now(), salt=randomUUID();
  const signature=createHmac("sha256",env.SOLAPI_API_SECRET!).update(date+salt).digest("hex");
  const ready=job.kind==="ready";
  const variables: Record<string,string>={"#{매장명}":job.kind==="head"?"콘브리오 본사":job.storeName,"#{링크}":new URL(talkPath(job.kind,job.storeId),env.PUBLIC_BASE_URL).href};
  if (ready) variables["#{주문번호}"]=job.orderId;
  let status="checking",reference="";
  try {
    const response=await request("https://api.solapi.com/messages/v4/send-many/detail",{
      method:"POST",redirect:"error",signal:AbortSignal.timeout(12000),
      headers:{"Content-Type":"application/json",Authorization:`HMAC-SHA256 apiKey=${env.SOLAPI_API_KEY}, date=${date}, salt=${salt}, signature=${signature}`},
      body:JSON.stringify({messages:[{to:job.phone,kakaoOptions:{pfId:env.SOLAPI_PF_ID,templateId:ready?env.SOLAPI_PICKUP_TEMPLATE:env.SOLAPI_GROUPBUY_TEMPLATE,
        variables,disableSms:true,...(ready?{}:{bms:{targeting:"M"}})}}]})
    });
    const result=await response.json();
    if (response.ok && result.groupInfo?.groupId && !result.failedMessageList?.length) {
      status="accepted";reference=String(result.groupInfo.groupId);
    } else if (result.failedMessageList?.length || (response.status>=400 && response.status<500 && result.errorCode)) status="rejected";
  } catch { /* Keep the reservation until provider acceptance can be reconciled. */ }
  if (status!=="checking") run("UPDATE talkDeliveries SET status=?,providerRef=? WHERE batchId=? AND userId=? AND status='checking'",status,reference,job.id,job.userId);
}
