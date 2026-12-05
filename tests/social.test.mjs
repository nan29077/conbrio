import test from "node:test";
import assert from "node:assert/strict";
import {mkdtemp,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";

test("카카오·네이버 신규 가입과 재로그인, 일회성 동의 요청", async () => {
  const dir=await mkdtemp(join(tmpdir(),"conbrio-social-"));
  process.env.CONBRIO_DB=join(dir,"test.sqlite");
  process.env.DEMO_MODE="1";
  for(const provider of ["KAKAO","NAVER"]){
    process.env[provider+"_CLIENT_ID"]="test-app";
    process.env[provider+"_CLIENT_SECRET"]="test-secret";
  }
  const {db,one}=await import("../src/db.ts");
  const {startSocial,completeSocial}=await import("../src/social.ts");
  const {state}=await import("../src/model.ts");
  const {action}=await import("../src/actions.ts");
  try {
    const users=[];
    for(const provider of ["kakao","naver"]){
      const callback="https://example.test/auth/"+provider+"/callback";
      const mockProvider=async (url,options)=>{
        if(options.method==="POST"){
          assert.equal(options.body.get("redirect_uri"),callback);
          return Response.json({access_token:"test-token"});
        }
        assert.equal(options.headers.Authorization,"Bearer test-token");
        return Response.json(provider==="kakao"?{id:12,kakao_account:{profile:{nickname:"이웃"}}}:{response:{id:"12",nickname:"이웃"}});
      };
      const complete=async ()=>{
        const start=startSocial(provider,callback);
        const params=new URLSearchParams({state:start.state,code:"test-code"});
        const exchange=state=>completeSocial(provider,callback,params,state,"","",mockProvider);
        await assert.rejects(exchange("mismatch"));
        const session=await exchange(start.state);
        await assert.rejects(exchange(start.state));
        return session.userId;
      };
      const newUser=await complete();
      assert.equal(one("SELECT needsPickup FROM users WHERE id=?",newUser).needsPickup,1);
      const account=()=>one("SELECT * FROM users WHERE id=?",newUser);
      assert.equal(state(account(),null).user.needsProfile,true);
      action(account(),{action:"buyerProfile",name:"이웃",phone:"01012345678",address:"파주 운정",kakao:false});
      assert.equal(state(account(),null).user.needsProfile,false);
      assert.equal(await complete(),newUser);
      users.push(newUser);
    }
    assert.notEqual(users[0],users[1]);
  } finally {
    db.close();
    await rm(dir,{recursive:true,force:true});
  }
});
