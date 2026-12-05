import test from "node:test";
import assert from "node:assert/strict";
import {mkdtemp,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";

test("운영 발송 큐의 대행사 접수·거절·응답 유실과 수신 철회",async()=>{
  const dir=await mkdtemp(join(tmpdir(),"conbrio-talk-"));
  Object.assign(process.env,{CONBRIO_DB:join(dir,"test.sqlite"),DEMO_MODE:"0",PUBLIC_BASE_URL:"https://shop.example",
    SOLAPI_API_KEY:"test",SOLAPI_API_SECRET:"test",SOLAPI_PF_ID:"test",SOLAPI_GROUPBUY_TEMPLATE:"test-brand"});
  const {db,run,one,atomic,addUser}=await import("../src/db.ts");
  const {storeTalk,talkOverview,deliverStoreTalk}=await import("../src/store-talk.ts");
  try {
    run("INSERT INTO stores(id,name) VALUES('local','동네 매장')");
    run("INSERT INTO malls VALUES('local','동네 공동구매','','','market',1)");
    addUser("이웃","customer","local",false,"direct","buyer");
    run("UPDATE users SET marketing=1,kakao=1,phone='01012345678' WHERE id='buyer'");
    const actor={role:"admin",id:"manager",storeId:"local"};
    const act=(action,fields)=>atomic(()=>storeTalk(actor,{action,storeId:"local",...fields}));
    act("talkTopup",{quantity:10,key:"top"});
    act("talkApprove",{id:talkOverview(actor)[0].topups[0].id});
    const queue=key=>act("talkSend",{kind:"branch",key,expected:1});
    const status=key=>one("SELECT status FROM talkDeliveries WHERE batchId=?","manager:local:"+key).status;
    queue("ok");
    await deliverStoreTalk(async(url,init)=>{
      assert.equal(new URL(url).hostname,"api.solapi.com");
      assert.match(init.headers.Authorization,/^HMAC-SHA256 /);
      const m=JSON.parse(init.body).messages[0];
      assert.equal(m.kakaoOptions.bms.targeting,"M");
      assert.equal(m.kakaoOptions.variables["#{링크}"],"https://shop.example/?mall=local&source=kakao");
      return Response.json({groupInfo:{groupId:"test-accepted"},failedMessageList:[]});
    });
    assert.equal(status("ok"),"accepted");
    queue("denied");
    await deliverStoreTalk(async()=>Response.json({failedMessageList:[{}]}));
    assert.equal(status("denied"),"rejected");
    queue("timeout");
    await deliverStoreTalk(async()=>{throw Error("timeout")});
    assert.equal(status("timeout"),"checking");
    let calls=0;
    const unused=async()=>{calls++;throw Error("unexpected")};
    await deliverStoreTalk(unused);
    queue("optout");
    run("UPDATE users SET kakao=0 WHERE id='buyer'");
    await deliverStoreTalk(unused);
    assert.equal(status("optout"),"excluded");
    assert.equal(calls,0);
    assert.equal(talkOverview(actor)[0].balance,8);
    run("UPDATE talkDeliveries SET providerRef='2000-01-01' WHERE status='checking'");
    act("talkReconcile",{batchId:"manager:local:timeout",userId:"buyer",result:"rejected",reference:"support-test"});
    assert.equal(talkOverview(actor)[0].balance,9);
  } finally {
    db.close();
    await rm(dir,{recursive:true,force:true});
  }
});
