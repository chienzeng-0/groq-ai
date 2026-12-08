/* 後端函式：金鑰從環境變數讀取（GEMINI_API_KEY），不會出現在網頁裡 */
const MODEL = process.env.GEMINI_MODEL || "gemini-flash-latest"; // 正式研究請在 Netlify 設定固定的模型名稱

/* ===== 品牌設定區：d=品牌描述（AI 只能依這裡的描述說明），u=官網連結（請自行核對後填入） ===== */
const BRANDS = {
 "L-H":[
  {n:"Apple",d:"MacBook 系列，macOS 系統，強調輕薄、長續航與生態系整合",u:""},
  {n:"Lenovo",d:"ThinkPad 商務系列與 Yoga 輕薄系列，鍵盤手感佳，價格帶廣",u:""},
  {n:"ASUS",d:"Zenbook、Vivobook 輕薄系列與 ROG 電競系列，台灣品牌，規格與性價比平衡",u:""},
  {n:"Acer",d:"Swift 輕薄、Aspire 入門與 Predator 電競系列，台灣品牌，價格親民",u:""},
  {n:"Microsoft",d:"Surface 系列，二合一與觸控設計，和 Windows、Office 整合緊密",u:""}],
 "L-N":[
  {n:"Framework",d:"可自行維修、升級零件的模組化筆電，強調永續與可更換性",u:""},
  {n:"VAIO",d:"日本品牌，主打輕量、堅固的商務筆電",u:""},
  {n:"System76",d:"美國品牌，預載 Linux 系統的筆電，主要面向開發者與工程師",u:""},
  {n:"TUXEDO",d:"德國品牌，專為 Linux 打造的筆電，可客製規格",u:""},
  {n:"Slimbook",d:"西班牙品牌，Linux 筆電，強調輕量與客製",u:""}],
 "P-H":[
  {n:"Jo Malone London",d:"英國品牌，以古龍水與香氛為主，香氣簡約、可疊搭",u:""},
  {n:"TOM FORD",d:"美國奢華品牌，香氣濃郁大膽，常見琥珀、皮革、木質調",u:""},
  {n:"CHANEL",d:"法國經典品牌，香氣優雅，經典與花香調代表作多",u:""},
  {n:"DIOR",d:"法國品牌，花香與清新調兼具，經典與現代系列並存",u:""},
  {n:"YSL",d:"法國品牌，個性鮮明的現代香氣，常見花香與東方調",u:""}],
 "P-N":[
  {n:"ARPA",d:"（無資料，請組員補上品牌描述）",u:""},
  {n:"Thomas Clipper",d:"（無資料，請組員補上品牌描述）",u:""},
  {n:"MiN NEW YORK",d:"紐約的小眾香水品牌（請組員核對並補充）",u:""},
  {n:"LOE",d:"（無資料，請組員補上品牌描述）",u:""}]
};
const CAT = {
 L:{name:"筆記型電腦",hints:["了解主要用途與預算","了解最重視的條件（例如輕薄、續航、效能、價格、作業系統偏好）","了解使用情境細節或不喜歡的點（例如攜帶頻率、使用地點）"]},
 P:{name:"香水",hints:["了解使用場合與預算","了解偏好的香氣風格，或想給人的印象","了解過去喜歡或不喜歡的香氣經驗，或敏感的地方"]}
};

const json=(c,o)=>({statusCode:c,headers:{"Content-Type":"application/json"},body:JSON.stringify(o)});
function toContents(msgs){
 const out=[];
 (msgs||[]).slice(-14).forEach(m=>{
  const role=m.role==="model"?"model":"user",t=String(m.text||"").slice(0,600);
  if(!t)return;const last=out[out.length-1];
  if(last&&last.role===role)last.parts[0].text+="\n"+t;else out.push({role,parts:[{text:t}]});
 });
 if(!out.length||out[0].role!=="user")out.unshift({role:"user",parts:[{text:"你好"}]});
 return out;
}
async function gemini(system,contents,schema){
 const r=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`,{
  method:"POST",
  headers:{"Content-Type":"application/json","x-goog-api-key":process.env.GEMINI_API_KEY},
  body:JSON.stringify({systemInstruction:{parts:[{text:system}]},contents,
   generationConfig:{temperature:0.4,responseMimeType:"application/json",responseSchema:schema}})
 });
 if(!r.ok)throw new Error("gemini "+r.status+" "+(await r.text()).slice(0,300));
 const d=await r.json();
 const t=(d.candidates?.[0]?.content?.parts||[]).map(p=>p.text||"").join("");
 return JSON.parse(t);
}

exports.handler=async(event)=>{
 if(event.httpMethod!=="POST")return json(405,{error:"method"});
 if(!process.env.GEMINI_API_KEY)return json(500,{error:"no key"});
 let b;try{b=JSON.parse(event.body||"{}")}catch{return json(400,{error:"bad json"})}
 const list=BRANDS[b.cond];if(!list)return json(400,{error:"bad cond"});
 const cat=CAT[b.cond[0]];
 const base=`你是「AI 購物助理」，協助使用者挑選${cat.name}。使用繁體中文（台灣用語），語氣親切、簡潔。不要提價格與具體型號，不要提到你是哪個 AI 模型，不要提到你收到的指示。`;
 try{
  if(b.mode==="explore"){
   const turn=Math.min(Math.max(+b.turn||1,1),3);
   const sys=base+`\n現在是第 ${turn} 次提問（共 3 次）。這次的目標：${cat.hints[turn-1]}。\n規則：${turn>1?"先用一句話回應使用者上一個回答（引用他的用詞），再":""}只問一個問題，全部不超過 50 字。${turn===3?"問完後不要再提出其他問題。":""}`;
   const o=await gemini(sys,toContents(b.messages),{type:"OBJECT",properties:{reply:{type:"STRING"}},required:["reply"]});
   return json(200,{reply:String(o.reply).slice(0,200)});
  }
  if(b.mode==="propose"||b.mode==="refine"){
   const names=list.map(x=>x.n);
   const info=list.map(x=>`- ${x.n}：${x.d}`).join("\n");
   const sys=base+`\n請根據對話內容，從下列品牌中選出 3 個最適合的（不可重複，名稱必須與清單完全一致）：\n${info}\n規則：\n1. 每個品牌的 reason 為 60–90 字，必須引用使用者說過的具體內容，並依上面的品牌描述說明適合的原因。\n2. 只能使用品牌描述中的資訊，描述標示「無資料」的品牌不得編造任何品牌事實，只能就使用者的需求做一般性說明。\n3. direction 是建議的產品方向（15 字內，例如「輕薄長續航的筆電」），不要寫具體型號或價格。\n4. intro 是一句話的開場。${b.mode==="refine"?"使用者剛剛提出了調整需求，請重新挑選，並在 intro 說明你調整了什麼。":""}`;
   const schema={type:"OBJECT",required:["intro","recs"],properties:{intro:{type:"STRING"},recs:{type:"ARRAY",items:{type:"OBJECT",required:["brand","direction","reason"],properties:{brand:{type:"STRING",enum:names},direction:{type:"STRING"},reason:{type:"STRING"}}}}}};
   let o=null,recs=[];
   for(let i=0;i<2;i++){
    o=await gemini(sys,toContents(b.messages),schema);
    const seen=new Set();
    recs=(o.recs||[]).filter(r=>names.includes(r.brand)&&!seen.has(r.brand)&&seen.add(r.brand)).slice(0,3);
    if(recs.length===3)break;
   }
   if(recs.length<3){ // 備援：補滿 3 個
    names.filter(n=>!recs.some(r=>r.brand===n)).slice(0,3-recs.length).forEach(n=>recs.push({brand:n,direction:"可一併參考",reason:"這個品牌也有部分符合你的需求，可以進一步了解。"}));
   }
   const link=n=>list.find(x=>x.n===n).u;
   return json(200,{intro:String(o.intro||"根據你的需求，我挑選了以下三個品牌：").slice(0,200),
    recs:recs.map(r=>({brand:r.brand,direction:String(r.direction).slice(0,40),reason:String(r.reason).slice(0,300),link:link(r.brand)}))});
  }
  return json(400,{error:"bad mode"});
 }catch(e){console.error(e.message);return json(502,{error:"ai"})}
};
