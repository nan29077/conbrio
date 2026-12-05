// Distances are calculated on the device. The browser's location is never sent to the store API.
function distance(from, store) {
  if (store.latitude == null || store.longitude == null) return Infinity;
  const rad = degree => degree * Math.PI / 180;
  const a = Math.sin(rad(store.latitude-from.latitude)/2)**2 +
    Math.cos(rad(from.latitude))*Math.cos(rad(store.latitude))*Math.sin(rad(store.longitude-from.longitude)/2)**2;
  return 6371 * 2 * Math.asin(Math.min(1,Math.sqrt(a)));
}
export function nearbyPage(headOffice=false) {
  return `<section class="brio-nearby"><a href="#entry">‹ 건물 전체</a><h1>${headOffice?"공동구매 지점 선택":"내 동네 가맹점 선택"}</h1><p>${headOffice?"픽업할 지점을 선택하면 그 매장의 공동구매를 볼 수 있어요.":"이용할 가맹점을 고르면 이곳에서 주문하고 픽업할 수 있어요."}</p>
  <label>지역 또는 매장명<input type="search" data-store-query placeholder="예: 운정, 산내점" autocomplete="off"></label>
  <button type="button" data-sort-distance>내 위치에서 가까운 순</button><p role="status" data-location-status></p>
  <div class="brio-regions" data-regions aria-label="지역 필터"></div><div data-nearby-list></div></section>`;
}
// 링크·QR·초대 코드로 들어온 가맹점이 없을 때: 점포를 직접 고르지 않고 초대 코드나 매장 링크로 들어오게 안내한다.
function entryGuide() {
  return `<div class="brio-entry-guide"><h2>가맹점 링크나 QR로 들어와 주세요</h2>
    <p>콘브리오 공동구매는 단골 가맹점에서 받은 링크·QR·초대 코드로 들어온 고객만 이용할 수 있어요. 점주님께 받은 초대 코드가 있다면 입력해 주세요.</p>
    <form class="search-form" data-shop-form="invite"><input aria-label="가맹점 초대 코드" name="code" placeholder="가맹점 초대 코드" maxlength="64" required autocapitalize="characters"><button class="btn primary">입장하기</button></form>
    <p class="meta">매장 계산대나 안내판의 QR을 휴대폰 카메라로 찍어도 바로 들어갈 수 있어요.</p></div>`;
}
export function bindNearby(root, stores, esc, demo, headOffice=false) {
  const section=root.querySelector(".brio-nearby"), search=section.querySelector("[data-store-query]");
  const status=section.querySelector("[data-location-status]"),near=section.querySelector("[data-sort-distance]");
  let location=null, region="";
  if(!stores.length) for(const el of [search.closest("label"),near]) if(el) el.hidden=true;
  const regions=section.querySelector("[data-regions]");
  regions.addEventListener("click",event=>{
    const button=event.target.closest("[data-region]");
    if(button){region=button.dataset.region;draw();regions.querySelector('[aria-pressed="true"]')?.focus();}
  });
  function draw() {
    const q=search.value.trim().toLowerCase();
    regions.innerHTML=["",...new Set(stores.map(s=>s.region).filter(Boolean))].map(r=>
      `<button type="button" data-region="${esc(r)}" aria-pressed="${region===r}">${esc(r||"전체")} ${r?stores.filter(s=>s.region===r).length:stores.length}</button>`).join("");
    const hits=stores.filter(s=>(!region||s.region===region)&&[s.name,s.region,s.address].join(" ").toLowerCase().includes(q))
      .map(s=>({s,km:location?distance(location,s):Infinity})).sort((a,b)=>a.km-b.km);
    section.querySelector("[data-nearby-list]").innerHTML=hits.map(({s,km})=>
      `<article><div><h2>${esc(s.name)}</h2><p>${esc(s.region)} · ${esc(s.address)}</p><small>${esc(s.hours)}${Number.isFinite(km) ? " · 직선 약 "+(km<1?Math.round(km*1000)+"m":km.toFixed(1)+"km") : ""}</small></div>${headOffice?`<a class="btn primary" href="/?mall=${encodeURIComponent(s.id)}&amp;source=kakao">공구 보기</a>`:`<button class="btn primary" type="button" data-shop="choose-pickup" data-id="${esc(s.id)}" aria-label="${esc(s.name)} 선택">선택</button>`}</article>`
    ).join("") || (!stores.length ? entryGuide() : "<p>일치하는 가맹점이 없습니다. 다른 지역이나 매장명을 입력해 주세요.</p>");
  }
  search.addEventListener("input",draw);
  near.addEventListener("click",()=>{
    if(!navigator.geolocation){status.textContent="위치를 사용할 수 없습니다. 지역이나 매장명으로 찾아주세요.";return}
    near.disabled=true;status.textContent="현재 위치를 확인하는 중입니다.";
    navigator.geolocation.getCurrentPosition(pos=>{
      location=pos.coords;near.disabled=false;
      const hasCoordinates=stores.some(s=>Number.isFinite(distance(location,s)));
      status.textContent=hasCoordinates ? (demo?"시연 매장 좌표를 기준으로 가까운 순서입니다.":"현재 위치에서 가까운 순서입니다.") : "위치가 등록된 매장이 없습니다. 지역이나 매장명으로 찾아주세요.";
      draw();
    },()=>{near.disabled=false;status.textContent="현재 위치를 확인할 수 없습니다. 지역이나 매장명으로 선택해 주세요."},{timeout:8000,maximumAge:60000});
  });
  draw();
}
