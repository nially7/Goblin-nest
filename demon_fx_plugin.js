//@name demon_fx
//@display-name 둥지 시스템 연출 + 운명선택 v1.174.0
//@api 3.0
//@version 1.174.0
//@update-url https://raw.githubusercontent.com/nially7/Goblin-nest/main/demon_fx_plugin.js
(async()=>{
'use strict';
/* ▼▼▼ 깃허브 주소 (여기만 바꾸면 됨) ▼▼▼
   깃허브에 올린 폴더 주소를 넣으세요. 끝에 / 를 꼭 붙여 주세요.
   예) const GH_BASE='https://아이디.github.io/저장소/';
       const GH_BASE='https://raw.githubusercontent.com/아이디/저장소/main/';
   폴더 구성:  destiny/ (운명선택 이미지)   boss/ (보스 연출 이미지)   bgm/ (음악)
   비워 두면 전부 봇 에셋을 씁니다. 깃허브에서 못 받으면 봇 에셋으로 대신합니다. */
const GH_BASE='https://nially7.github.io/Goblin-nest/';
const GH_VER='3';                        // 깃허브 그림·음악을 바꿨는데 예전 것이 보이면 이 숫자를 1 올리세요 (저장된 예전 파일 무시)
const IMG_EXT='webp';                      // boss/ 폴더 이미지 확장자
const BGM_EXT='mp3';                       // bgm/ 폴더 음악 확장자
const BGM_FILES={destiny:'BGM1',boss:'BOSS_BGM'};
const BGM_VOL=0.6;                         // 음악 크기 (0~1)
/* ▲▲▲ */
const ghv=u=>u?u+(u.includes('?')?'&':'?')+'v='+encodeURIComponent(GH_VER):u;
if(globalThis.__DEMON_FX)return;globalThis.__DEMON_FX=true;
const host=typeof Risuai!=='undefined'?Risuai:null;if(!host)return;

/* ------------------------------------------------------------------
   봇의 Lua가 연출이 필요한 답변에 표식(dfx-q)을 남김:
     dfx-n-<번호>  dfx-k-<종류>  dfx-a-<글자 hex>  dfx-s-<부제 hex>  dfx-c-<색 hex>
     보스: dfx-b-<보스코드>  dfx-t-<이름 hex>  + 숨긴 dm-fxa-* 이미지 주소
   번호가 이전보다 1 커지면 전체화면으로 한 번만 재생.
   채팅을 처음 볼 때는 번호만 기억하고 재생하지 않음(다시 그려져도 반복 없음).
   플러그인이 있으면 Lua의 간이 연출(dm-fx)은 바로 숨김.
   이 플러그인은 채팅 내용을 저장하거나 바꾸지 않음.
   ------------------------------------------------------------------ */
const diag={doc:'대기',perm:'-',seen:0,played:0,errors:[],scans:0,lastScan:0,maxSeen:0,lastReq:'-',hist:[],runSince:0};
const err=(w,e)=>{diag.errors.unshift(w+': '+String(e?.message||e));diag.errors.length=Math.min(diag.errors.length,6)};
const release=r=>{try{if(typeof r?.release==='function')r.release()}catch{}};
let doc=null,observer=null,stopped=false,timer=null,running=false,again=false,playing=false;

const CSS=`
*{box-sizing:border-box}html,body{margin:0;height:100%;background:#05050a;overflow:hidden}
body{font-family:Georgia,'Noto Serif KR',serif;color:#e8dcc8}
.fx{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;overflow:hidden;cursor:pointer}
.skip,.ix-skip{position:fixed;top:14px;right:14px;z-index:2147483000;padding:9px 18px;border:1.5px solid rgba(255,255,255,.9);border-radius:999px;background:rgba(0,0,0,.5);color:#fff;font:700 14px/1 'Noto Sans KR',sans-serif;letter-spacing:.12em;text-shadow:0 1px 3px rgba(0,0,0,.8);box-shadow:0 0 14px rgba(255,255,255,.25);cursor:pointer;opacity:0;animation:in .4s 1.2s forwards}
.ix-skip{animation-delay:.6s}
.skip:hover,.ix-skip:hover{background:rgba(255,255,255,.18)}
@keyframes in{to{opacity:1}}
/* 프롤로그 */
.pro{background:#0a0a0f;animation:scr 8s ease-in-out forwards}
.pro .vig{position:absolute;inset:0;background:radial-gradient(ellipse at center,rgba(20,18,30,.2),rgba(0,0,0,.95))}
.pt{position:absolute;border-radius:50%;background:rgba(180,160,120,.45);animation:pt 5s ease-in-out infinite}
.ln{position:absolute;height:1px;background:linear-gradient(90deg,transparent,rgba(180,160,120,.3),transparent);animation:ln 7s ease-in-out both}
.cn{position:absolute;width:36px;height:36px;border:0 solid rgba(180,160,120,.4);animation:cn 7s ease-in-out both}
.tx{position:relative;z-index:2;text-align:center;animation:tx 7s ease-in-out .8s both}
.sub{font-size:12px;letter-spacing:8px;color:rgba(180,160,120,.75);text-transform:uppercase;margin-bottom:22px;animation:sub 6.5s ease-in-out 1s both}
.main{position:relative;font-size:44px;letter-spacing:14px;animation:main 6s ease-in-out 1.4s both}
.ul{position:absolute;left:50%;bottom:-14px;height:1px;transform:translateX(-50%);background:linear-gradient(90deg,transparent,rgba(180,160,120,.7),transparent);animation:ul 5.5s ease-in-out 1.8s both}
@keyframes scr{0%,80%{opacity:1}95%,100%{opacity:0}}
@keyframes pt{0%,100%{transform:translateY(0);opacity:0}10%,90%{opacity:.55}100%{transform:translateY(-70px)}}
@keyframes ln{0%{width:0}20%,80%{width:100%}100%{width:0}}
@keyframes cn{0%{opacity:0}25%,80%{opacity:1}100%{opacity:0}}
@keyframes tx{0%{opacity:0;transform:scale(.88)}15%,72%{opacity:1;transform:scale(1)}100%{opacity:0;transform:scale(1.06)}}
@keyframes sub{0%{opacity:0;transform:translateY(8px)}18%,70%{opacity:1;transform:none}100%{opacity:0}}
@keyframes main{0%{opacity:0;transform:translateY(8px)}20%,68%{opacity:1;transform:none}100%{opacity:0}}
@keyframes ul{0%{width:0}25%,65%{width:110px}100%{width:0}}
/* 보스 */
.boss{background:#050203;animation:scr 7s ease-in-out forwards}
.boss .glow{position:absolute;inset:-20%;background:radial-gradient(ellipse at center,var(--c) 0%,transparent 55%);opacity:0;animation:glow 6.5s ease-in-out .3s both}
.boss .flash{position:absolute;inset:0;background:#fff;opacity:0;animation:flash .9s ease-out .9s}
.boss .bars{position:absolute;left:0;right:0;height:18vh;background:#000;z-index:3;animation:bars 6.6s ease-in-out both}
.boss .bars.t{top:0}.boss .bars.b{bottom:0}
.boss .tx{animation:shake .5s 1s,tx 6.2s ease-in-out .9s both}
.boss .tag{font:700 12px Cinzel,serif;letter-spacing:10px;color:var(--c);margin-bottom:14px;opacity:.9}
.boss .main{font-family:Cinzel,'Noto Serif KR',serif;font-weight:900;font-size:58px;letter-spacing:10px;color:#fff;text-shadow:0 0 18px var(--c),0 0 50px var(--c)}
.boss .sub{margin:20px 0 0;letter-spacing:6px}
@keyframes glow{0%{opacity:0}20%,75%{opacity:.35}100%{opacity:0}}
@keyframes flash{0%{opacity:.75}100%{opacity:0}}
@keyframes bars{0%{transform:scaleY(1)}12%,85%{transform:scaleY(.55)}100%{transform:scaleY(1)}}
@keyframes shake{20%{transform:translate(-6px,3px)}40%{transform:translate(5px,-4px)}60%{transform:translate(-3px,2px)}80%{transform:translate(2px,-1px)}}
/* 정복 */
.clr{background:radial-gradient(ellipse at center,#2a1f0c,#070502 70%);animation:scr 6.5s ease-in-out forwards}
.clr .main{font-family:Cinzel,serif;font-weight:900;font-size:64px;letter-spacing:22px;background:linear-gradient(#fff4c9,#e3bd62 55%,#9b7428);-webkit-background-clip:text;background-clip:text;color:transparent}
.clr .ray{position:absolute;inset:-50%;background:repeating-conic-gradient(rgba(240,200,110,.07) 0 6deg,transparent 6deg 18deg);animation:spin 14s linear infinite,glow 6s ease-in-out both}
@keyframes spin{to{transform:rotate(360deg)}}
/* 전직 */
.prm{background:radial-gradient(ellipse at 50% 60%,#16110a,#040302 70%);animation:scr 6.5s ease-in-out forwards}
.prm .beam{position:absolute;left:50%;top:0;width:220px;height:100%;background:linear-gradient(90deg,transparent,var(--c),transparent);filter:blur(22px);opacity:0;animation:beam 6s ease-out .2s both}
.prm .ring{position:absolute;left:50%;top:50%;width:260px;height:260px;margin:-130px 0 0 -130px;border:1px solid var(--c);border-radius:50%;opacity:0;animation:ring 2.6s ease-out .9s both}
.prm .ring.r2{animation-delay:1.4s}
.prm .flash{position:absolute;inset:0;background:#fff;opacity:0;animation:flash .9s ease-out .9s}
.prm .tx{animation:tx 6.2s ease-in-out .9s both}
.prm .tag{font:700 14px 'Noto Serif KR',serif;letter-spacing:12px;color:var(--c);margin-bottom:16px}
.prm .main{font-family:Cinzel,'Noto Serif KR',serif;font-weight:900;font-size:54px;letter-spacing:10px;color:#fff;text-shadow:0 0 18px var(--c),0 0 50px var(--c)}
.prm .sub{margin:28px 0 0;letter-spacing:3px;text-transform:none;color:rgba(232,220,200,.75)}
@keyframes beam{0%{transform:translateX(-50%) scaleX(0);opacity:0}15%{transform:translateX(-50%) scaleX(1);opacity:.6}70%{opacity:.3}100%{transform:translateX(-50%) scaleX(1.8);opacity:0}}
@keyframes ring{0%{transform:scale(.3);opacity:.9}100%{transform:scale(2.8);opacity:0}}
/* 타락 / 마족 전생 (캔버스) */
.cvx{background:#040204;animation:scr var(--d) ease-in-out forwards}
.cvx .cv{position:absolute;inset:0;width:100%;height:100%;display:block}
.cvx .cvt{position:absolute;left:0;right:0;bottom:8%;z-index:2;text-align:center;opacity:0;animation:cvt 2.9s ease var(--tt) both}
.cvx .tag{font:700 14px 'Noto Serif KR',serif;letter-spacing:12px;color:var(--c);margin-bottom:14px}
.cvx .main{animation:none;font-family:Cinzel,'Noto Serif KR',serif;font-weight:900;font-size:46px;letter-spacing:8px;color:#fff;text-shadow:0 0 16px var(--c),0 0 44px var(--c)}
@keyframes cvt{0%{opacity:0;transform:translateY(12px)}16%,80%{opacity:1;transform:none}100%{opacity:0}}
/* 새 채팅 옮기기 */
.sv{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;background:rgba(5,3,2,.88);font-family:'Noto Serif KR',serif;animation:bkIn .3s ease both}
.sv-box{width:min(640px,94vw);max-height:92vh;display:flex;flex-direction:column;gap:10px;padding:18px 20px;box-sizing:border-box;background:linear-gradient(180deg,#1d140c,#100a06);border:1px solid rgba(201,169,110,.45);box-shadow:0 30px 80px rgba(0,0,0,.85),inset 0 0 40px rgba(0,0,0,.5);color:#d8c8a8}
.sv-h{display:flex;align-items:center;gap:8px}.sv-h b{font-size:16px;letter-spacing:.14em;color:#e6cf9e}.sv-h small{font-size:10.5px;color:#c9a96e;border:1px solid rgba(201,169,110,.4);padding:1px 6px;letter-spacing:.1em}
.sv-x{margin-left:auto;width:34px;height:34px;border:1px solid rgba(201,169,110,.45);background:rgba(0,0,0,.4);color:#c9a96e;font-size:16px;cursor:pointer}
.sv-p{margin:0;font-size:13.5px;line-height:1.75;color:#bfb196;word-break:keep-all}.sv-p b{color:#e6cf9e}
.sv-t{width:100%;min-height:200px;flex:1;box-sizing:border-box;resize:vertical;padding:10px;background:#0a0705;color:#e6dcc4;border:1px solid rgba(201,169,110,.3);font:12px/1.5 ui-monospace,Consolas,monospace;word-break:break-all}
.sv-s{margin:-4px 0 0;text-align:right;font-size:11.5px;color:#8a7a5e}
.sv-btns{display:flex;gap:8px;justify-content:center}
.sv-b{min-width:110px;padding:10px 18px;border:1px solid rgba(201,169,110,.55);background:linear-gradient(180deg,#2c1d10,#160e07);color:#e6cf9e;font:600 14px 'Noto Serif KR',serif;letter-spacing:.1em;cursor:pointer}
.sv-go{border-color:#c9a96e;color:#fff1cf;box-shadow:0 0 14px rgba(201,169,110,.25)}
.sv-msg{min-height:1.4em;text-align:center;font-size:13px;color:#f0c27a;word-break:keep-all}
/* 운명 선택 직후 연출 */
.ix{position:fixed;inset:0;overflow:hidden;background:radial-gradient(ellipse at 50% 46%,#1b0c29,#07030c 62%,#000);display:flex;align-items:center;justify-content:center;font-family:'Noto Serif KR',serif;animation:bkIn .9s ease both;cursor:default}
.ix-smoke{position:absolute;width:70vmax;height:70vmax;left:50%;top:55%;margin:-35vmax 0 0 -35vmax;border-radius:50%;background:radial-gradient(circle,rgba(120,60,190,.22),transparent 62%);filter:blur(30px);animation:ixSm 14s ease-in-out infinite alternate;pointer-events:none}
.ix-s2{background:radial-gradient(circle,rgba(60,140,90,.12),transparent 60%);animation-duration:19s;animation-direction:alternate-reverse;top:62%}
@keyframes ixSm{0%{transform:translate(-6%,4%) scale(.9)}100%{transform:translate(6%,-6%) scale(1.12)}}
.ix-stage{position:relative;z-index:2;width:min(820px,88vw);display:flex;align-items:center;justify-content:center;min-height:40vh}
.ix-q{margin:0;text-align:center;font-size:clamp(20px,2.3vw,32px);line-height:1.7;font-weight:500;letter-spacing:.04em;color:#dcbcff;word-break:keep-all;text-shadow:0 0 14px rgba(160,90,255,.9),0 0 40px rgba(110,40,200,.6);animation:ixQ 5s ease forwards}
@keyframes ixQ{0%{opacity:0;transform:translateY(12px);filter:blur(6px)}16%{opacity:1;transform:none;filter:blur(0)}80%{opacity:1;transform:none;filter:blur(0)}100%{opacity:0;transform:translateY(-10px);filter:blur(5px)}}
.ix-n{transition:opacity .6s,filter .6s}
.ix-green{background:radial-gradient(ellipse at 50% 46%,#0c2216,#030a06 62%,#000)}
.ix-green .ix-smoke{background:radial-gradient(circle,rgba(60,170,100,.2),transparent 62%)}.ix-green .ix-s2{background:radial-gradient(circle,rgba(200,60,110,.1),transparent 60%)}
.ix-blood{background:radial-gradient(ellipse at 50% 42%,#2b050b,#0a0103 62%,#000)}
.ix-blood .ix-smoke{background:radial-gradient(circle,rgba(190,20,50,.24),transparent 62%)}.ix-blood .ix-s2{background:radial-gradient(circle,rgba(60,150,80,.1),transparent 60%)}
.ix-q-g{color:#a8f0bf;text-shadow:0 0 14px rgba(60,200,110,.9),0 0 40px rgba(20,140,70,.6)}
.ix-q-rs{color:#ff3b4e;font-weight:700;text-shadow:0 0 14px rgba(230,30,60,.95),0 0 44px rgba(170,0,30,.8)}
.ix-shk{display:inline-block;animation:ixShk .14s steps(2) infinite}
@keyframes ixShk{0%{transform:translate(0,0)}25%{transform:translate(-2px,1px) rotate(-.4deg)}50%{transform:translate(2px,-1px)}75%{transform:translate(-1px,-2px) rotate(.4deg)}100%{transform:translate(1px,2px)}}
.ix-q-r{color:#ff6b78;text-shadow:0 0 14px rgba(230,30,60,.95),0 0 44px rgba(170,0,30,.7)}
.ix-forest{background:radial-gradient(ellipse at 50% 46%,#16180e,#060704 62%,#000)}
.ix-forest .ix-smoke{background:radial-gradient(circle,rgba(110,130,70,.16),transparent 62%)}.ix-forest .ix-s2{background:radial-gradient(circle,rgba(150,110,60,.1),transparent 60%)}
.ix-q-w{color:#f1e8d4;text-shadow:0 0 12px rgba(230,200,140,.55),0 0 36px rgba(120,90,40,.45)}
.ix-abyss{background:radial-gradient(ellipse at 50% 50%,#0a050f,#030108 55%,#000)}
.ix-abyss .ix-smoke{background:radial-gradient(circle,rgba(160,100,200,.12),transparent 62%)}.ix-abyss .ix-s2{background:radial-gradient(circle,rgba(200,170,50,.06),transparent 55%)}
.ix-q-y{color:#f5d98a;text-shadow:0 0 14px rgba(230,190,60,.9),0 0 44px rgba(170,130,20,.6)}
.sfl{position:fixed;inset:0;background:#070000;display:flex;align-items:center;justify-content:center;overflow:hidden;animation:sflShake .5s steps(2) 3}
.sfl-scan{position:absolute;inset:0;background:repeating-linear-gradient(0deg,rgba(255,0,30,.07) 0 2px,transparent 2px 4px);animation:sflFlick 2.2s steps(1) infinite;pointer-events:none}
.sfl-box{text-align:center;opacity:0;animation:sflIn .25s steps(2) .2s forwards}
.sfl-t{position:relative;font:900 clamp(30px,7.5vw,84px)/1.1 ui-monospace,Consolas,monospace;letter-spacing:.08em;color:#ff2238;text-shadow:0 0 18px rgba(255,20,40,.9),0 0 50px rgba(200,0,20,.6)}
.sfl-t::before,.sfl-t::after{content:attr(data-t);position:absolute;inset:0;overflow:hidden}
.sfl-t::before{color:#0ff;opacity:.5;transform:translateX(-4px);clip-path:inset(0 0 60% 0);animation:sflG1 .9s steps(3) infinite}
.sfl-t::after{color:#ff0040;transform:translateX(4px);clip-path:inset(55% 0 0 0);animation:sflG2 .7s steps(3) infinite}
.sfl-s{margin-top:14px;font:700 clamp(13px,2.4vw,20px) ui-monospace,Consolas,monospace;letter-spacing:.4em;color:#ff5a68;animation:sflBlink .6s steps(1) infinite}
@keyframes sflIn{to{opacity:1}}
@keyframes sflBlink{50%{opacity:.15}}
@keyframes sflFlick{0%,100%{opacity:1}43%{opacity:.4}45%{opacity:1}71%{opacity:.6}}
@keyframes sflShake{0%{transform:translate(0)}50%{transform:translate(-6px,3px)}100%{transform:translate(5px,-2px)}}
@keyframes sflG1{0%{clip-path:inset(0 0 70% 0)}33%{clip-path:inset(20% 0 50% 0);transform:translateX(-7px)}66%{clip-path:inset(60% 0 10% 0)}}
@keyframes sflG2{0%{clip-path:inset(60% 0 0 0)}33%{clip-path:inset(10% 0 70% 0);transform:translateX(6px)}66%{clip-path:inset(40% 0 30% 0)}}
.ix.ix-black{background:#000}.ix.ix-black .ix-smoke,.ix.ix-black .ix-bd{display:none}
.ix-sfl{z-index:20}.ix-sfl-out{opacity:0;transition:opacity .45s}
.ix-pan{position:absolute;inset:0;z-index:6;overflow:hidden;background:#000;opacity:0;transition:opacity 1.2s;pointer-events:none}.ix-pan.ix-on{opacity:1}
.ix-pan img{position:absolute;left:50%;transform:translateX(-50%);max-width:none}
.ix-fall .ix-pan{opacity:0!important;transition:opacity 1.7s ease}
.ix-pan-dk{position:absolute;inset:0;background:linear-gradient(transparent 35%,rgba(0,0,0,.82) 78%);opacity:0;transition:opacity .8s}
.ix-pan-dark .ix-pan-dk{opacity:1}
.ix-pantxt .ix-stage{z-index:8;align-self:flex-end;margin-bottom:9vh}.ix-pantxt .ix-tap{z-index:9}
.ix-pan-b{opacity:0}.ix-pan-2 .ix-pan-b{opacity:1;transition:opacity .12s}
.ix-flash{position:absolute;inset:0;background:radial-gradient(circle at 48% var(--fy,40%),#fff7d6,rgba(255,215,90,.85) 35%,rgba(255,190,40,0) 75%);opacity:0;mix-blend-mode:screen}
.ix-pan-2 .ix-flash{animation:ixFlash .9s ease-out}
@keyframes ixFlash{0%{opacity:0}12%{opacity:1}100%{opacity:0}}
.ix-scroll{position:absolute;inset:0;z-index:5;overflow:hidden;pointer-events:none;background:#000}
.ix-scroll img{position:absolute;left:50%;transform:translateX(-50%);width:min(100vw,896px);opacity:0;transition:opacity 1.2s}
.ix-scroll.ix-on img{opacity:1}
.ix-bd{position:absolute;inset:-3%;background:center/cover no-repeat;opacity:0;filter:blur(3px) brightness(.55);transition:opacity 1.2s;pointer-events:none}
.ix-bd.ix-on{opacity:.38;animation:ixKen 24s ease-in-out infinite alternate}
@keyframes ixKen{from{transform:scale(1)}to{transform:scale(1.07)}}
.ix-pic{position:absolute;inset:0;z-index:4;display:flex;align-items:center;justify-content:center;opacity:0;pointer-events:none;transition:opacity .7s;background:rgba(0,0,0,.55)}
.ix-pic.ix-on{opacity:1}
.ix-anim{position:relative;display:inline-block;line-height:0}.ix-anim .ix-anim-t{position:absolute;left:0;top:0;width:100%;height:100%;opacity:0;animation:none;box-shadow:none}
.ix-full{position:absolute;inset:0;z-index:1;opacity:0;background:center/cover no-repeat;transition:opacity 1.4s,filter 1s;pointer-events:none}
.ix-full.ix-on{opacity:1;animation:ixFullK 18s ease-out forwards}.ix-full.ix-dim{filter:brightness(.42)}
@keyframes ixFullK{from{transform:scale(1.08)}to{transform:scale(1)}}
.ix-pic img{max-width:min(92vw,1200px);max-height:84vh;box-shadow:0 0 0 1px rgba(255,255,255,.12),0 24px 70px rgba(0,0,0,.9);animation:ixPic 1.1s ease both}
@keyframes ixPic{from{opacity:0;transform:scale(1.04);filter:blur(4px)}}
.ix-sfx{margin:0;text-align:center;font:900 clamp(44px,7vw,108px)/1.1 'Noto Serif KR',serif;letter-spacing:.02em;color:#ffd9c8;text-shadow:0 0 18px rgba(255,60,40,.95),0 0 60px rgba(200,0,0,.7);animation:ixSfx 1.8s ease forwards}
@keyframes ixSfx{0%{opacity:0;transform:scale(1.6);filter:blur(8px)}12%{opacity:1;transform:scale(1);filter:blur(0)}70%{opacity:1}100%{opacity:0;transform:scale(.96)}}
.ix-shake{animation:ixSh .55s linear 2}
@keyframes ixSh{0%,100%{transform:none}20%{transform:translate(-9px,5px)}40%{transform:translate(8px,-6px)}60%{transform:translate(-6px,-3px)}80%{transform:translate(5px,6px)}}
.ix-pet{position:absolute;inset:0;z-index:1;pointer-events:none;overflow:hidden;opacity:0;transition:opacity 1.2s}
.ix-pet.ix-on{opacity:1}
.ix-pet i{position:absolute;top:0;left:var(--l);width:var(--s);height:calc(var(--s)*.72);border-radius:85% 0 85% 0;background:radial-gradient(circle at 32% 30%,#ff6a78,#c00a28 58%,#5c0012);filter:drop-shadow(0 0 4px rgba(255,40,70,.35));opacity:0;animation:ixPf var(--d) linear var(--dl) infinite}
.ix-pet i.ix-pf{z-index:3;filter:blur(1.6px) drop-shadow(0 0 6px rgba(255,40,70,.4))}
@keyframes ixPf{0%{opacity:0;transform:translate(0,-8vh) rotate(0deg)}6%{opacity:.95}25%{transform:translate(var(--x),24vh) rotate(calc(var(--r)*110deg))}50%{transform:translate(calc(var(--x)*-.6),52vh) rotate(calc(var(--r)*210deg))}75%{transform:translate(var(--x),80vh) rotate(calc(var(--r)*300deg))}92%{opacity:.9}100%{opacity:0;transform:translate(calc(var(--x)*-.4),108vh) rotate(calc(var(--r)*400deg))}}
.ix-n p{margin:0 0 1.1em;font-size:clamp(16px,1.35vw,20px);line-height:2.05;color:#e9e1f2;word-break:keep-all;text-shadow:0 2px 6px #000;opacity:0;animation:ixN 1.1s ease forwards}
.ix-n p:last-child{margin-bottom:0}
@keyframes ixN{from{opacity:0;transform:translateY(8px);filter:blur(3px)}to{opacity:1;transform:none;filter:blur(0)}}
.ix-n.ix-out{opacity:0;filter:blur(4px)}
.ix-tap{position:absolute;z-index:5;left:0;right:0;bottom:7vh;text-align:center;font-size:12px;letter-spacing:.35em;color:rgba(220,188,255,.7);opacity:0;transition:opacity .4s;pointer-events:none}
/* 시스템 창 (아이템 정보) · To be continue (붉은 흔들림 → 4초 페이드아웃) */
.ix-sys{max-width:min(560px,86vw);margin:0 auto;padding:18px 22px;border:1px solid rgba(140,200,255,.55);border-radius:6px;background:linear-gradient(180deg,rgba(20,40,70,.82),rgba(8,16,32,.88));box-shadow:0 0 24px rgba(80,160,255,.35),inset 0 0 18px rgba(80,160,255,.15);opacity:0;animation:ixN 1.1s ease forwards;transition:opacity .6s}
.ix-sys b{display:block;margin-bottom:10px;font-size:clamp(16px,1.4vw,20px);color:#bfe3ff;text-shadow:0 0 10px rgba(90,170,255,.9);word-break:keep-all}
.ix-sys p{margin:6px 0 0;padding-left:1em;text-indent:-1em;font-size:clamp(14px,1.15vw,17px);line-height:1.8;color:#dbe8f5;word-break:keep-all}
.ix-sys p::before{content:"• ";color:#8fc7ff}
.ix-sys.ix-out{opacity:0}
.ix-tbc{margin:0;text-align:center;font:italic 700 clamp(30px,4.2vw,58px)/1.2 'Noto Serif KR',serif;letter-spacing:.08em;color:#ff3b4e;text-shadow:0 0 16px rgba(255,30,50,.95),0 0 50px rgba(170,0,20,.8);animation:ixTbcIn 1.2s ease forwards,ixTbcSh .09s steps(2) infinite}
.ix-tbc.ix-tbc-out{animation:ixTbcOut 4s ease forwards,ixTbcSh .09s steps(2) infinite}
@keyframes ixTbcIn{from{opacity:0;filter:blur(6px)}to{opacity:1;filter:blur(0)}}
@keyframes ixTbcOut{from{opacity:1}to{opacity:0}}
@keyframes ixTbcSh{0%{transform:translate(1px,-1px)}50%{transform:translate(-1.5px,1px)}100%{transform:translate(.5px,1.5px)}}
.ix-wait{cursor:pointer}.ix-wait .ix-tap{opacity:1;animation:bkPulse 1.6s infinite}
.ix-fall{animation:ixFall 1.9s cubic-bezier(.6,0,.9,.4) forwards}
.ix-fall .ix-smoke{animation:ixDrop 1.9s cubic-bezier(.6,0,.9,.4) forwards}
@keyframes ixFall{0%{background-color:transparent}100%{background:#000}}
@keyframes ixDrop{to{transform:scale(.15) translateY(-40%);opacity:0}}
/* 이야기책 */
.bk{position:fixed;inset:0;box-sizing:border-box;padding:64px 0 18px;background:radial-gradient(ellipse at 50% 40%,#1c140c,#050302 75%);display:flex;flex-direction:column;align-items:center;justify-content:center;font-family:'Noto Serif KR',serif;animation:bkIn .6s ease both}
@keyframes bkIn{from{opacity:0}}
.bk-top{position:absolute;top:0;left:0;right:0;display:flex;align-items:center;gap:12px;padding:14px 20px;color:#c9a96e;font:600 13px Cinzel,'Noto Serif KR',serif;letter-spacing:.24em;z-index:5}
.bk-top i{flex:1;height:1px;background:linear-gradient(90deg,rgba(201,169,110,.6),transparent)}
.bk-x{width:38px;height:38px;border:1px solid rgba(201,169,110,.45);background:rgba(0,0,0,.4);color:#c9a96e;font-size:18px;cursor:pointer}
.bk-book{position:relative;width:min(1680px,96vw);height:min(1060px,calc(100vh - 140px));flex:none;display:flex;perspective:4200px;padding:14px;border-radius:6px;box-sizing:border-box;transition:transform 1.05s cubic-bezier(.55,.1,.25,1)}
.bk-book::before{content:'';position:absolute;inset:0;border-radius:6px;background:linear-gradient(90deg,#2b1a10,#3a2415 48%,#1d110a 50%,#3a2415 52%,#2b1a10);box-shadow:0 30px 80px rgba(0,0,0,.85),inset 0 0 0 2px #5a3a1e,inset 0 0 0 6px #22140b,inset 0 0 0 7px rgba(201,169,110,.45);transition:opacity .6s .35s}
.bk-pg{position:relative;z-index:1;transition:opacity .5s .6s;flex:1;overflow:hidden;background:#e8dbbd;box-shadow:inset 0 0 60px rgba(120,80,30,.35)}
.bk-pg::before{content:'';position:absolute;inset:0;pointer-events:none;background:radial-gradient(120% 90% at 50% 50%,transparent 60%,rgba(90,55,20,.28)),repeating-linear-gradient(0deg,rgba(120,90,50,.035) 0 2px,transparent 2px 5px);z-index:2}
.bk-l{border-radius:3px 0 0 3px;box-shadow:inset -18px 0 30px -12px rgba(60,35,10,.55),inset 0 0 60px rgba(120,80,30,.35)}
.bk-r{border-radius:0 3px 3px 0;box-shadow:inset 18px 0 30px -12px rgba(60,35,10,.55),inset 0 0 60px rgba(120,80,30,.35)}
.bk-img{position:absolute;inset:22px;display:flex;align-items:center;justify-content:center;z-index:3}
.bk-img img{display:block;max-width:100%;max-height:100%;width:auto;height:auto;box-shadow:0 0 0 1px #6b4a24,0 0 0 5px #e8dbbd,0 0 0 6px rgba(107,74,36,.6),0 6px 18px rgba(0,0,0,.35)}
.bk-img.bk-prev img{filter:sepia(.35) brightness(.75)}
.bk-cover{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;color:#3b2611;text-align:center}
.bk-cover b{font-size:clamp(40px,3vw,56px);letter-spacing:.3em;font-weight:700}
.bk-cover i{width:120px;height:1px;background:#6b4a24}
.bk-cover small{font:600 12px Cinzel,serif;letter-spacing:.4em;color:#7a5530}
.bk-txt{position:absolute;inset:0;overflow-y:auto;padding:clamp(46px,4vw,74px) clamp(52px,4.4vw,86px) 44px;color:#2a1c10;font-size:clamp(16.5px,calc(.62vw + 8px),21px);line-height:1.95;word-break:keep-all;z-index:3}
.bk-txt::-webkit-scrollbar{width:5px}.bk-txt::-webkit-scrollbar-thumb{background:rgba(107,74,36,.4)}
.bk-txt p{margin:0 0 1.05em;text-indent:1em}
.bk-act{display:flex;justify-content:center;margin:1.4em 0 1.2em;text-indent:0}
.bk-actb{display:flex;flex-direction:column;align-items:center;gap:4px;padding:.75em 2.2em .7em;border:0;border-radius:6px;cursor:pointer;font:inherit;color:#fbe9ef;background:radial-gradient(120% 140% at 50% 0%,rgba(255,255,255,.12),transparent 60%),linear-gradient(180deg,#7a1f3a,#4a0f22);box-shadow:inset 0 1px 0 rgba(255,220,235,.25),0 0 0 1.5px #c9a35e,0 0 0 3px rgba(80,10,30,.6),0 6px 14px rgba(60,0,20,.45);animation:bkActGlow 1.8s ease-in-out infinite;transition:transform .15s}
.bk-actb b{font-family:'Noto Serif KR',serif;font-size:1.08em;letter-spacing:.24em;padding-left:.24em}
.bk-actb small{font-size:.72em;letter-spacing:.06em;opacity:.85}
.bk-actb:hover{transform:scale(1.04)}.bk-actb:active{transform:scale(.97)}
@keyframes bkActGlow{0%,100%{box-shadow:inset 0 1px 0 rgba(255,220,235,.25),0 0 0 1.5px #c9a35e,0 0 0 3px rgba(80,10,30,.6),0 6px 14px rgba(60,0,20,.45)}50%{box-shadow:inset 0 1px 0 rgba(255,220,235,.25),0 0 0 1.5px #e8c77e,0 0 0 3px rgba(80,10,30,.6),0 6px 14px rgba(60,0,20,.45),0 0 22px rgba(200,60,110,.7)}}
.bk-txt p.q{text-indent:0;padding-left:.6em;border-left:2px solid rgba(140,40,30,.45);color:#5a170f;font-weight:700}
.bk-txt p.sfx{text-indent:0;text-align:center;font:900 1.6em Cinzel,'Noto Serif KR',serif;letter-spacing:.06em;color:#6a1a10;margin:.8em 0}
/* 책 안 상태창 [WINDOW:제목]…[/WINDOW]: 보인 뒤 1.5초 지나 열림 */
.bk-win{margin:.6em auto 1.1em;max-width:30em;padding:.5em 1em .8em;background:linear-gradient(175deg,rgba(20,18,35,.9),rgba(10,8,22,.94));border:1px solid rgba(180,160,100,.45);border-radius:8px;box-shadow:0 0 18px rgba(180,160,100,.15),inset 0 0 30px rgba(0,0,0,.45);font:400 .82em/1.6 'Noto Sans KR',sans-serif;color:#e0d8c8;text-indent:0;opacity:0;transform:scaleY(.2);transform-origin:50% 50%}
.bk-win.on{animation:bkWinIn .5s cubic-bezier(.2,.8,.2,1) both}
@keyframes bkWinIn{0%{opacity:0;transform:scaleY(.2);filter:brightness(1.8)}65%{opacity:1;transform:scaleY(1.02)}100%{opacity:1;transform:none;filter:none}}
.bk-win-h{display:flex;align-items:center;justify-content:center;gap:10px;padding:0 0 .4em;margin:0 0 .5em;border-bottom:1px solid rgba(180,160,100,.2);color:#8a6d2b;font-size:.75em}
.bk-win-h b{font:700 1.25em 'Noto Sans KR',sans-serif;letter-spacing:3px;color:#c8a84e;text-shadow:0 0 8px rgba(180,160,100,.35)}
.bk-win-r{display:flex;justify-content:space-between;gap:14px}.bk-win-r span{color:rgba(200,190,170,.6)}.bk-win-r b{font-weight:600;color:#e0d8c8;text-align:right}
.bk-win-r b.up{color:#7fd0a0}.bk-win-r b.dn{color:#e04030}.bk-win-p{color:#e0d8c8}
.bk-txt p.first::first-letter{float:left;font-size:3.1em;line-height:.9;padding:6px 8px 0 0;color:#7a2a14;font-weight:700}
.bk-one{border-radius:3px}
.bk-one-sc{position:absolute;inset:0;overflow-y:auto;z-index:3;-webkit-overflow-scrolling:touch}
.bk-one-sc::-webkit-scrollbar{width:4px}.bk-one-sc::-webkit-scrollbar-thumb{background:rgba(107,74,36,.4)}
.bk-one .bk-img{position:static;display:block;padding:14px 14px 4px}
.bk-one .bk-img img{width:100%;max-height:none}
.bk-one .bk-cover{position:static;padding:46px 0 14px;gap:10px}
.bk-one .bk-txt{position:static;overflow:visible;padding-top:18px}
.bk-one .bk-txt::before{content:'';display:block;width:60px;height:1px;margin:0 auto 16px;background:#8a6a40}
.bk-leaf{position:absolute;top:14px;bottom:14px;width:calc(50% - 14px);left:50%;transform-origin:left center;background:#e3d4b2;box-shadow:inset 0 0 50px rgba(120,80,30,.4);z-index:6;pointer-events:none;animation:bkFlip .7s cubic-bezier(.4,.1,.3,1) forwards}
.bk-leaf.bk-back{animation-name:bkFlipB;left:14px;transform-origin:right center}
@keyframes bkFlip{0%{transform:rotateY(0);filter:brightness(1)}50%{filter:brightness(.7)}100%{transform:rotateY(-180deg);filter:brightness(1)}}
@keyframes bkFlipB{0%{transform:rotateY(0)}100%{transform:rotateY(180deg)}}
.bk-nav{display:flex;align-items:center;gap:18px;margin-top:18px;color:#c9a96e;font:600 14px Cinzel,serif;letter-spacing:.14em;z-index:5}
.bk-btn{min-width:120px;padding:11px 20px;border:1px solid rgba(201,169,110,.55);background:linear-gradient(180deg,#2c1d10,#160e07);color:#e6cf9e;font:600 14px 'Noto Serif KR',serif;letter-spacing:.12em;cursor:pointer;transition:.15s}
.bk-btn:hover{border-color:#e6cf9e;box-shadow:0 0 14px rgba(201,169,110,.3)}
.bk-btn[disabled]{opacity:.3;cursor:default;box-shadow:none}
.bk-go{border-color:#c9a96e;color:#fff1cf;box-shadow:0 0 16px rgba(201,169,110,.25)}
.bk-load{color:#c9a96e;font:600 13px Cinzel,serif;letter-spacing:.3em;animation:bkPulse 1.2s infinite}
@keyframes bkPulse{50%{opacity:.4}}
.bk-purple{background:radial-gradient(ellipse at 50% 40%,#1c1028,#050208 75%)}
.bk-purple .bk-top{color:#c9a8ea}.bk-purple .bk-top i{background:linear-gradient(90deg,rgba(190,150,235,.6),transparent)}
.bk-purple .bk-x{border-color:rgba(190,150,235,.45);color:#c9a8ea}
.bk-purple .bk-book::before{background:linear-gradient(90deg,#1f1129,#2f1a40 48%,#150a1d 50%,#2f1a40 52%,#1f1129);box-shadow:0 30px 80px rgba(0,0,0,.85),inset 0 0 0 2px #4a2d63,inset 0 0 0 6px #160b1f,inset 0 0 0 7px rgba(190,150,235,.45)}
.bk-purple .bk-pg{background:#e6dfe9;box-shadow:inset 0 0 60px rgba(90,50,120,.3)}
.bk-purple .bk-pg::before{background:radial-gradient(120% 90% at 50% 50%,transparent 60%,rgba(70,35,100,.25)),repeating-linear-gradient(0deg,rgba(90,60,120,.035) 0 2px,transparent 2px 5px)}
.bk-purple .bk-l{box-shadow:inset -18px 0 30px -12px rgba(50,25,75,.5),inset 0 0 60px rgba(90,50,120,.3)}
.bk-purple .bk-r{box-shadow:inset 18px 0 30px -12px rgba(50,25,75,.5),inset 0 0 60px rgba(90,50,120,.3)}
.bk-purple .bk-txt{color:#241830}
.bk-purple .bk-txt p.q{border-left-color:rgba(110,50,150,.5);color:#43185e}
.bk-purple .bk-txt p.sfx{color:#4a1a63}
.bk-purple .bk-txt p.first::first-letter{color:#5a2a7a}
.bk-purple .bk-img img{box-shadow:0 0 0 1px #5a3a74,0 0 0 5px #e6dfe9,0 0 0 6px rgba(90,58,116,.6),0 6px 18px rgba(0,0,0,.35)}
.bk-purple .bk-cover{color:#2e1840}.bk-purple .bk-cover i{background:#5a3a74}.bk-purple .bk-cover small{color:#6e4a8e}
.bk-purple .bk-one .bk-txt::before{background:#7a5a96}
.bk-purple .bk-leaf{background:#ddd3e3;box-shadow:inset 0 0 50px rgba(90,50,120,.35)}
.bk-purple .bk-nav{color:#c9a8ea}
.bk-purple .bk-btn{border-color:rgba(190,150,235,.55);background:linear-gradient(180deg,#26163a,#120a1c);color:#e2cff6}
.bk-purple .bk-btn:hover{border-color:#e2cff6;box-shadow:0 0 14px rgba(190,150,235,.3)}
.bk-purple .bk-go{border-color:#c9a8ea;color:#f6eefe}
.bk-purple .bk-load{color:#c9a8ea}

.bk-txt p i{font-style:italic}
.bk-txt p.th{text-indent:0;text-align:center;font-style:italic;color:#4b2e12;margin:1.1em 0}
.bk-txt p.sys{text-indent:0;display:table;margin:1.2em auto;padding:.45em 1.4em;border:1px solid rgba(138,100,30,.55);background:linear-gradient(180deg,rgba(255,236,190,.6),rgba(201,169,110,.18));font:700 1.2em Cinzel,'Noto Serif KR',serif;letter-spacing:.18em;color:#6b4a12;box-shadow:0 0 18px rgba(201,169,110,.35)}
.bk-purple .bk-txt p.th{color:#3e2056}
.bk-purple .bk-txt p.sys{border-color:rgba(110,70,150,.5);background:linear-gradient(180deg,rgba(245,232,255,.7),rgba(170,130,215,.18));color:#4a2470;box-shadow:0 0 18px rgba(170,130,215,.35)}
/* 표지: 닫힌 책 → 눌러서 펼치기 */
.bk-closed .bk-book{transform:translateX(-25%)}
.bk-closed .bk-book::before,.bk-closed .bk-pg{opacity:0;transition:none}
.bk-nav{transition:opacity .4s .9s}
.bk-closed .bk-nav,.bk-closed .bk-top span{opacity:0;pointer-events:none;transition:none}
.bk-lid{position:absolute;top:0;bottom:0;left:50%;width:50%;z-index:8;transform-origin:left center;transform-style:preserve-3d;transition:transform 1.15s cubic-bezier(.55,.1,.25,1),opacity .4s .8s;cursor:pointer;animation:bkLidIn .8s ease backwards}
@keyframes bkLidIn{from{opacity:0;transform:translateY(14px) scale(.97)}}
.bk-opening .bk-lid{transform:rotateY(-180deg)}
.bk-lf,.bk-lb{position:absolute;inset:0;backface-visibility:hidden;-webkit-backface-visibility:hidden}
.bk-lf{border-radius:3px 10px 10px 3px;transition:filter .2s;
 background:radial-gradient(130% 100% at 35% 22%,rgba(255,220,170,.12),transparent 55%),repeating-radial-gradient(circle at 20% 30%,rgba(0,0,0,.07) 0 1px,transparent 1px 3px),linear-gradient(90deg,#1a0e07 0,#3d2414 4%,#4a2c18 50%,#34200f);
 box-shadow:inset 9px 0 18px -6px rgba(0,0,0,.8),inset 0 0 0 1px #6b4a24,inset 0 0 50px rgba(0,0,0,.55),0 34px 80px rgba(0,0,0,.85)}
.bk-lid:hover .bk-lf{filter:brightness(1.1)}
.bk-lf-in{position:absolute;inset:clamp(22px,2.6vw,42px);border:1px solid rgba(201,169,110,.6);outline:1px solid rgba(201,169,110,.25);outline-offset:6px;box-shadow:inset 0 0 34px rgba(0,0,0,.4);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:clamp(14px,1.6vw,26px);text-align:center;padding:0 8%}
.bk-lf-in::before,.bk-lf-in::after{content:'◆';position:absolute;left:50%;transform:translateX(-50%);font-size:12px;line-height:1;color:#c9a96e;text-shadow:0 0 8px rgba(201,169,110,.7)}
.bk-lf-in::before{top:-7px}.bk-lf-in::after{bottom:-7px}
.bk-lf small{font:600 clamp(11px,.8vw,14px) Cinzel,'Noto Serif KR',serif;letter-spacing:.45em;color:#c9a96e}
.bk-lf em{font-style:normal;font-size:clamp(18px,1.6vw,28px);color:#e6cf9e;text-shadow:0 0 14px rgba(230,207,158,.7)}
.bk-lf b{font:700 clamp(34px,3.6vw,66px) 'Noto Serif KR',serif;letter-spacing:.16em;line-height:1.3;word-break:keep-all;background:linear-gradient(180deg,#fff1cf,#e0bd78 45%,#a57a3c);-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 2px 6px rgba(0,0,0,.75))}
.bk-lf i{width:46%;height:1px;background:linear-gradient(90deg,transparent,#c9a96e,transparent)}
.bk-lf span{position:absolute;bottom:clamp(18px,2.2vw,34px);font:600 12px 'Noto Serif KR',serif;letter-spacing:.3em;color:rgba(230,207,158,.75);animation:bkPulse 1.6s infinite}
.bk-lb{transform:rotateY(180deg);border-radius:10px 3px 3px 10px;background:#e8dbbd;box-shadow:inset -18px 0 30px -12px rgba(60,35,10,.55),inset 0 0 60px rgba(120,80,30,.35)}
.bk-purple .bk-lf{background:radial-gradient(130% 100% at 35% 22%,rgba(235,210,255,.12),transparent 55%),repeating-radial-gradient(circle at 20% 30%,rgba(0,0,0,.07) 0 1px,transparent 1px 3px),linear-gradient(90deg,#0e0614 0,#2a1640 4%,#341c4c 50%,#221234);box-shadow:inset 9px 0 18px -6px rgba(0,0,0,.8),inset 0 0 0 1px #5a3a74,inset 0 0 50px rgba(0,0,0,.55),0 34px 80px rgba(0,0,0,.85)}
.bk-purple .bk-lf-in{border-color:rgba(190,150,235,.6);outline-color:rgba(190,150,235,.25)}
.bk-purple .bk-lf-in::before,.bk-purple .bk-lf-in::after,.bk-purple .bk-lf small{color:#c9a8ea}
.bk-purple .bk-lf em{color:#e2cff6;text-shadow:0 0 14px rgba(200,160,240,.7)}
.bk-purple .bk-lf b{background-image:linear-gradient(180deg,#fbf3ff,#d4b6f2 45%,#8a64b4)}
.bk-purple .bk-lf i{background:linear-gradient(90deg,transparent,#c9a8ea,transparent)}
.bk-purple .bk-lf span{color:rgba(226,207,246,.75)}
.bk-purple .bk-lb{background:#e6dfe9}
/* 책장 로어북: 탁한 핑크 책 */
.bk-rose{background:radial-gradient(ellipse at 50% 40%,#26101a,#080205 75%)}
.bk-rose .bk-top{color:#dba3b8}.bk-rose .bk-top i{background:linear-gradient(90deg,rgba(215,145,172,.6),transparent)}
.bk-rose .bk-x{border-color:rgba(215,145,172,.45);color:#dba3b8}
.bk-rose .bk-book::before{background:linear-gradient(90deg,#28111b,#3d1a2a 48%,#1b0a12 50%,#3d1a2a 52%,#28111b);box-shadow:0 30px 80px rgba(0,0,0,.85),inset 0 0 0 2px #5e2d43,inset 0 0 0 6px #1d0b14,inset 0 0 0 7px rgba(215,145,172,.45)}
.bk-rose .bk-pg{background:#ebdfe3;box-shadow:inset 0 0 60px rgba(115,50,78,.3)}
.bk-rose .bk-pg::before{background:radial-gradient(120% 90% at 50% 50%,transparent 60%,rgba(95,35,62,.25)),repeating-linear-gradient(0deg,rgba(115,60,82,.035) 0 2px,transparent 2px 5px)}
.bk-rose .bk-l{box-shadow:inset -18px 0 30px -12px rgba(72,25,46,.5),inset 0 0 60px rgba(115,50,78,.3)}
.bk-rose .bk-r{box-shadow:inset 18px 0 30px -12px rgba(72,25,46,.5),inset 0 0 60px rgba(115,50,78,.3)}
.bk-rose .bk-txt{color:#2e1820}
.bk-rose .bk-txt p.q{border-left-color:rgba(140,50,90,.5);color:#581836}
.bk-rose .bk-txt p.sfx{color:#5e1a3d}
.bk-rose .bk-txt p.first::first-letter{color:#74294c}
.bk-rose .bk-img img{box-shadow:0 0 0 1px #6e3a52,0 0 0 5px #ebdfe3,0 0 0 6px rgba(110,58,82,.6),0 6px 18px rgba(0,0,0,.35)}
.bk-rose .bk-cover{color:#3c1826}.bk-rose .bk-cover i{background:#6e3a52}.bk-rose .bk-cover small{color:#8a4a64}
.bk-rose .bk-one .bk-txt::before{background:#905a72}
.bk-rose .bk-leaf{background:#e2d3d9;box-shadow:inset 0 0 50px rgba(115,50,78,.35)}
.bk-rose .bk-nav{color:#dba3b8}
.bk-rose .bk-btn{border-color:rgba(215,145,172,.55);background:linear-gradient(180deg,#371624,#1a0a11);color:#f2cdda}
.bk-rose .bk-btn:hover{border-color:#f2cdda;box-shadow:0 0 14px rgba(215,145,172,.3)}
.bk-rose .bk-go{border-color:#dba3b8;color:#fdeff4}
.bk-rose .bk-load{color:#dba3b8}
.bk-rose .bk-txt p.th{color:#521f36}
.bk-rose .bk-txt p.sys{border-color:rgba(140,70,100,.5);background:linear-gradient(180deg,rgba(255,232,240,.7),rgba(205,130,160,.18));color:#6a2444;box-shadow:0 0 18px rgba(205,130,160,.35)}
.bk-rose .bk-lf{background:radial-gradient(130% 100% at 35% 22%,rgba(255,210,225,.12),transparent 55%),repeating-radial-gradient(circle at 20% 30%,rgba(0,0,0,.07) 0 1px,transparent 1px 3px),linear-gradient(90deg,#13060b 0,#3d1628 4%,#481c31 50%,#321220);box-shadow:inset 9px 0 18px -6px rgba(0,0,0,.8),inset 0 0 0 1px #6e3a52,inset 0 0 50px rgba(0,0,0,.55),0 34px 80px rgba(0,0,0,.85)}
.bk-rose .bk-lf-in{border-color:rgba(215,145,172,.6);outline-color:rgba(215,145,172,.25)}
.bk-rose .bk-lf-in::before,.bk-rose .bk-lf-in::after,.bk-rose .bk-lf small{color:#dba3b8}
.bk-rose .bk-lf em{color:#f2cdda;text-shadow:0 0 14px rgba(230,160,188,.7)}
.bk-rose .bk-lf b{background-image:linear-gradient(180deg,#fff3f7,#e8b3c6 45%,#a8607e)}
.bk-rose .bk-lf i{background:linear-gradient(90deg,transparent,#dba3b8,transparent)}
.bk-rose .bk-lf span{color:rgba(242,205,218,.75)}
.bk-rose .bk-lb{background:#ebdfe3}
@media (max-aspect-ratio:1/1),(max-width:760px){
  .bk{padding:58px 0 14px}
  .bk-closed .bk-book{transform:none}
  .bk-lid{left:0;width:100%}
  .bk-opening .bk-lid{transform:rotateY(-110deg);opacity:0}
  .bk-lf b{font-size:clamp(28px,9vw,44px)}
  .bk-book{width:94vw;height:calc(100vh - 150px);padding:10px}
  .bk-book::before{border-radius:4px}
  .bk-txt{padding:30px 22px 26px;font-size:15.5px;line-height:1.9}
  .bk-img{inset:12px}
  .bk-cover b{font-size:30px}
  .bk-leaf{left:10px;width:calc(100% - 20px);top:10px;bottom:10px}
  .bk-btn{min-width:92px;padding:10px 14px}
  .bk-nav{gap:12px}
}
/* 신들의 개입 */
.pre{background:#000;animation:scr 7.5s ease-in-out forwards}
.pre .scan{position:absolute;inset:0;background:repeating-linear-gradient(0deg,transparent 0 2px,rgba(0,0,0,.35) 2px 4px);z-index:3;pointer-events:none}
.pre .red{position:absolute;inset:0;background:radial-gradient(ellipse at center,rgba(160,0,0,.45),transparent 60%);animation:glow 7s ease-in-out both}
.pre .main{font-family:'Courier New',monospace;font-weight:900;font-size:46px;letter-spacing:8px;color:#f22;text-shadow:0 0 20px rgba(255,0,0,.85),0 0 60px rgba(139,0,0,.6)}
.pre .main::before,.pre .main::after{content:attr(data-t);position:absolute;inset:0}
.pre .main::before{color:#f00;clip-path:inset(0 0 62% 0);animation:g1 2.4s infinite}
.pre .main::after{color:#b00;clip-path:inset(62% 0 0 0);animation:g2 1.8s infinite}
.pre .sub{color:rgba(200,40,40,.85)}
@keyframes g1{0%,92%{transform:none}94%{transform:translate(-5px,1px)}97%{transform:translate(3px,-1px)}}
@keyframes g2{0%,88%{transform:none}90%{transform:translate(4px,-1px)}94%{transform:translate(-3px,1px)}}
/* 건설 시작: 망치 뚝딱뚝딱 */
.bld{background:radial-gradient(ellipse at 50% 60%,#2a1d10,#0b0806 70%);flex-direction:column}
.bld .stage{position:relative;width:260px;height:200px}
.bld .ground{position:absolute;left:10%;right:10%;bottom:30px;height:2px;background:linear-gradient(90deg,transparent,#8a6a3e,transparent)}
.bld .plank{position:absolute;left:50%;bottom:32px;width:120px;height:16px;margin-left:-60px;background:linear-gradient(#7a5530,#4e3419);border:1px solid #2a1a0c;border-radius:2px;animation:bldPl 1.3s .1s infinite}
.bld .ham{position:absolute;left:50%;bottom:44px;width:120px;height:120px;margin-left:-84px;transform-origin:8% 92%;animation:bldSw 1.3s infinite cubic-bezier(.5,0,.6,1)}
.bld .ham svg{width:100%;height:100%;filter:drop-shadow(0 4px 8px rgba(0,0,0,.7))}
.bld .hit{position:absolute;left:50%;bottom:40px;width:10px;height:10px;margin-left:-5px;border-radius:50%;opacity:0;animation:bldHit 1.3s infinite}
.bld .hit:before{content:"";position:absolute;inset:-40px;border-radius:50%;background:radial-gradient(circle,rgba(255,220,150,.85),rgba(255,160,60,.25) 40%,transparent 70%)}
.bld .dust{position:absolute;bottom:32px;width:26px;height:26px;border-radius:50%;background:radial-gradient(circle,rgba(190,160,120,.55),transparent 70%);opacity:0;animation:bldDu 1.3s infinite}
.bld .d1{left:30%;--dx:-40px}.bld .d2{left:58%;--dx:40px}.bld .d3{left:44%;--dx:-10px}
.bld .sp{position:absolute;left:50%;bottom:44px;width:3px;height:3px;background:#ffd68a;border-radius:50%;opacity:0;animation:bldSp 1.3s infinite}
.bld .s1{--sx:-60px;--sy:-50px}.bld .s2{--sx:55px;--sy:-60px}.bld .s3{--sx:-30px;--sy:-80px}.bld .s4{--sx:35px;--sy:-35px}
.bld .ttk{position:absolute;font:900 44px/1 'Noto Serif KR',serif;color:#ffe2a8;text-shadow:0 3px 0 #6a3d12,0 0 22px rgba(255,170,60,.7);opacity:0}
.bld .k1{left:2%;top:4%;animation:bldTk 2.6s .62s infinite}.bld .k2{right:0;top:18%;animation:bldTk 2.6s 1.92s infinite}
.bld .tx{margin-top:18px;text-align:center}
.bld .main{font-family:'Noto Serif KR',serif;font-size:40px;font-weight:700;color:#f0d9a8;letter-spacing:.06em;animation:bldIn .8s .2s both}
.bld .sub{margin-top:8px;font-size:15px;letter-spacing:.4em;color:#c9a25c;animation:bldIn .8s .5s both}
@keyframes bldSw{0%,8%{transform:rotate(-70deg)}40%{transform:rotate(-78deg)}50%{transform:rotate(8deg)}56%{transform:rotate(0)}100%{transform:rotate(-70deg)}}
@keyframes bldHit{0%,48%{opacity:0;transform:scale(.4)}51%{opacity:1;transform:scale(1)}70%,100%{opacity:0;transform:scale(1.4)}}
@keyframes bldDu{0%,49%{opacity:0;transform:translate(0,0) scale(.6)}53%{opacity:1}100%{opacity:0;transform:translate(var(--dx),-26px) scale(2.2)}}
@keyframes bldSp{0%,49%{opacity:0;transform:translate(0,0)}51%{opacity:1}85%,100%{opacity:0;transform:translate(var(--sx),var(--sy))}}
@keyframes bldPl{0%,49%{transform:translateY(0)}52%{transform:translateY(3px)}60%,100%{transform:translateY(0)}}
@keyframes bldTk{0%{opacity:0;transform:scale(.4) rotate(-12deg)}6%{opacity:1;transform:scale(1.15) rotate(-6deg)}14%{transform:scale(1) rotate(-6deg)}34%{opacity:1}44%,100%{opacity:0;transform:scale(1) translateY(-14px) rotate(-6deg)}}
@keyframes bldIn{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
@media(max-width:600px){.main{font-size:30px!important;letter-spacing:8px!important}.boss .main{font-size:38px!important}.clr .main{font-size:42px!important}.prm .main{font-size:34px!important;letter-spacing:6px!important}.cvx .main{font-size:30px!important;letter-spacing:5px!important}
.cv-og .main{color:#ff4a30;text-shadow:0 0 3px #300,0 0 18px #e8402a,0 0 44px #a01000}.cv-og .tag{color:#ff7a5c}
.cv-bl .main{color:#5fe08a;text-shadow:0 0 3px #021,0 0 18px #2f9a50,0 0 44px #126a30}.cv-bl .tag{color:#7fd89a}
.cv-vp .main{color:#07020a;text-shadow:0 0 2px #d6a8ff,0 0 14px #a050ff,0 0 38px #6a18c8}.cv-vp .tag{color:#b88aff}}
/* 책장에서 연 책: 표지가 나와 옆으로 펼쳐짐 */
.sbi{position:fixed;inset:0;z-index:9;display:flex;align-items:center;justify-content:center;overflow:hidden}
.sbi-dim{position:absolute;inset:0;background:radial-gradient(60% 50% at 50% 45%,rgba(40,14,52,.6),rgba(5,2,10,.95));opacity:0;animation:sbiDim .35s ease-out forwards}
.sbi-p{position:relative;perspective:1300px}
.sbi-b{--w:min(44vw,32vh);position:relative;width:var(--w);height:calc(var(--w) * 342 / 221);transform-style:preserve-3d;opacity:0;animation:sbiIn .5s cubic-bezier(.2,.8,.2,1) .1s forwards,sbiShift .85s cubic-bezier(.65,0,.35,1) .62s forwards}
.sbi-sp{position:absolute;left:0;top:0;width:22.6%;height:100%;background:0 0/442.5% 100% no-repeat}
.sbi-pg{position:absolute;left:24%;top:9%;width:72%;height:78%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1.2vh;padding:0 6%;box-sizing:border-box;text-align:center;opacity:0;color:#4a2a12;font-family:'Noto Serif KR',serif;
 background:linear-gradient(90deg,#d9c7a4,#f6ecd6 8%,#fbf4e3 60%,#efe1c4);box-shadow:inset 0 0 18px rgba(120,80,30,.25);animation:sbiPg .3s ease-out .9s forwards}
.sbi-pg em{font-style:normal;font-family:Cinzel,serif;font-size:max(9px,1.2vh);letter-spacing:.3em;color:#8a6a3a}
.sbi-pg b{font-size:max(14px,2.3vh);letter-spacing:.06em;line-height:1.35;word-break:keep-all}
.sbi-pg i{width:50%;height:1px;background:linear-gradient(90deg,transparent,#a77a35,transparent)}
.sbi-fl{position:absolute;left:22.6%;top:0;width:77.4%;height:100%;transform-origin:0 50%;transform-style:preserve-3d;animation:sbiFlip .85s cubic-bezier(.65,0,.35,1) .62s forwards}
.sbi-fr,.sbi-bk{position:absolute;inset:0;backface-visibility:hidden;-webkit-backface-visibility:hidden}
.sbi-fr{background:100% 0/129.2% 100% no-repeat}
.sbi-bk{transform:rotateY(180deg);background:linear-gradient(90deg,var(--in1),var(--in2));box-shadow:inset 0 0 0 .6vh var(--in1),inset 0 0 0 calc(.6vh + 1px) #c9a35e,inset 0 0 2.4vh rgba(0,0,0,.6)}
.sbi-main{--in1:#3c0f14;--in2:#5a1a20}.sbi-hero{--in1:#14241a;--in2:#22382a}.sbi-back{--in1:#3a1626;--in2:#55243a}
.sbi.out{animation:sbiOut .4s ease-in forwards}
@keyframes sbiDim{to{opacity:1}}
@keyframes sbiIn{0%{opacity:0;transform:scale(.45) rotateY(30deg)}100%{opacity:1;transform:none}}
@keyframes sbiShift{from{translate:0}to{translate:calc(var(--w) * .36)}}
@keyframes sbiFlip{to{transform:rotateY(-168deg)}}
@keyframes sbiPg{to{opacity:1}}
@keyframes sbiOut{to{opacity:0;transform:scale(1.06)}}
/* 포로 반란: ① 어두운 화면에서 우당탕탕(흔들림·파편·효과음 글자) → ② 반란 그림 한 장 → ③ "포로 반란!" → 사라짐 (총 5초) */
.rv{background:#0d0404;overflow:hidden;animation:rvBg 5s ease forwards}
@keyframes rvBg{0%{opacity:0}4%{opacity:1}86%{opacity:1}100%{opacity:0}}
.rv-a{position:absolute;inset:0;animation:rvShake .16s linear 11 .1s,rvAOut .3s ease 1.75s forwards}
@keyframes rvAOut{to{opacity:0;visibility:hidden}}
@keyframes rvShake{0%{translate:0 0}25%{translate:-10px 6px}50%{translate:9px -7px}75%{translate:-6px -4px}100%{translate:0 0}}
.rv-fl{position:absolute;inset:0;background:#ff2a12;opacity:0;animation:rvFlash .36s steps(2) 5 .1s}
@keyframes rvFlash{50%{opacity:.22}}
.rv-db{position:absolute;top:-40px;width:var(--s);height:calc(var(--s) * .6);background:#5b3a22;border:2px solid #2b1a0e;border-radius:3px;opacity:0;animation:rvFall var(--d) cubic-bezier(.5,0,.8,1) var(--dl) forwards}
@keyframes rvFall{0%{opacity:1;transform:translateY(0) rotate(0)}100%{opacity:1;transform:translateY(110vh) rotate(var(--r))}}
.rv-bang{position:absolute;font:900 clamp(30px,9vw,64px)/1 'Noto Sans KR',sans-serif;color:#fff3c4;-webkit-text-stroke:3px #3a0d06;paint-order:stroke;text-shadow:0 6px 0 #3a0d06;opacity:0;transform:rotate(var(--r)) scale(.4);animation:rvBang .4s cubic-bezier(.3,1.6,.5,1) var(--dl) forwards}
@keyframes rvBang{to{opacity:1;transform:rotate(var(--r)) scale(1)}}
.rv-b{position:absolute;inset:0;opacity:0;animation:rvBIn .35s ease 1.8s forwards}
@keyframes rvBIn{to{opacity:1}}
.rv-im{position:absolute;inset:0;background:62% center/cover no-repeat;animation:rvZoom 3.2s ease-out 1.8s both}
@keyframes rvZoom{from{transform:scale(1.12)}to{transform:scale(1)}}
.rv-wf{position:absolute;inset:0;background:#fff;opacity:0;animation:rvW .5s ease 1.8s}
@keyframes rvW{0%{opacity:.85}100%{opacity:0}}
.rv-vg{position:absolute;inset:0;background:linear-gradient(0deg,rgba(0,0,0,.85),transparent 45%),radial-gradient(ellipse at center,transparent 45%,rgba(0,0,0,.6))}
.rv-tt{position:absolute;left:0;right:0;bottom:10%;text-align:center;opacity:0;animation:rvTt .5s ease 2.6s forwards}
.rv-tt b{display:block;font:900 clamp(34px,9vw,64px)/1.1 'Noto Serif KR',serif;color:#ff5a3c;text-shadow:0 0 20px #ff2a1288,0 3px 0 #2a0703;letter-spacing:.08em}
.rv-tt small{display:block;margin-top:8px;font-size:clamp(13px,3.6vw,18px);color:#ffd9c8}
@keyframes rvTt{from{opacity:0;transform:translateY(20px) scale(1.1)}to{opacity:1;transform:none}}
/* 회춘의 비약: 화면이 검게 → 핑크 약병이 기울어 약을 따름 → 핑크빛 + 글자 */
.rj{background:#000;animation:ptIn 6.2s ease forwards}
@keyframes ptIn{0%{background:rgba(0,0,0,0)}10%{background:#000}85%{background:#000}100%{background:rgba(0,0,0,0)}}
.pt-st{position:absolute;left:50%;top:50%;width:360px;height:560px;transform:translate(-50%,-50%) scale(var(--sc,1))}
.pt-bl{position:absolute;inset:0;background:radial-gradient(circle at calc(50% - 55px * var(--sc,1)) calc(50% + 145px * var(--sc,1)),#ff6fc0aa,#ff4fa833 calc(200px * var(--sc,1)),transparent calc(430px * var(--sc,1)));opacity:0;animation:ptBl 6.2s ease forwards}
@keyframes ptBl{0%,60%{opacity:0}72%{opacity:1}100%{opacity:0}}
.pt-bt{position:absolute;left:50%;top:22%;width:90px;margin-left:-45px;transform-origin:50% 80%;opacity:0;animation:ptBt 6.2s ease forwards}
@keyframes ptBt{0%,8%{opacity:0;transform:translateY(-40px) rotate(0)}18%{opacity:1;transform:translateY(0) rotate(0)}32%{transform:translate(40px,0) rotate(-115deg)}70%{opacity:1;transform:translate(40px,0) rotate(-115deg)}82%{opacity:0;transform:translate(40px,-20px) rotate(-60deg)}100%{opacity:0}}
.pt-sm{position:absolute;left:122px;top:50%;width:7px;height:0;border-radius:4px;background:linear-gradient(#ff9fd2,#ff4fa8);box-shadow:0 0 12px #ff6fc0,0 0 26px #ff4fa880;opacity:0;animation:ptSm 6.2s ease forwards}
@keyframes ptSm{0%,31%{height:0;opacity:0}33%{opacity:1}42%{height:27%}70%{height:27%;opacity:1;top:50%}80%{height:0;top:77%;opacity:0}100%{opacity:0}}
.pt-pl{position:absolute;left:125px;top:76%;width:0;height:14px;transform:translateX(-50%);border-radius:50%;background:radial-gradient(#ff7cc4,#ff4fa800 70%);opacity:0;animation:ptPl 6.2s ease forwards}
@keyframes ptPl{0%,42%{width:0;opacity:0}55%{width:120px;opacity:1}75%{width:150px;opacity:.9}90%{opacity:0}}
.pt-sp{position:absolute;top:76%;width:5px;height:5px;border-radius:50%;background:#ffd1ea;box-shadow:0 0 8px #ff6fc0;opacity:0;animation:ptSp 2.4s ease-out var(--d) forwards}
@keyframes ptSp{0%{opacity:0;transform:translate(0,0)}15%{opacity:1}100%{opacity:0;transform:translate(var(--x),-170px)}}
.pt-tx{position:absolute;left:-40%;right:-40%;bottom:12%;text-align:center;opacity:0;font-family:'Noto Serif KR',serif;animation:ptTx 6.2s ease forwards}
@keyframes ptTx{0%,62%{opacity:0;transform:translateY(8px)}72%{opacity:1;transform:none}90%{opacity:1}100%{opacity:0}}
.pt-tx b{display:block;font-size:22px;letter-spacing:.2em;color:#ffc2e2;text-shadow:0 0 14px #ff4fa8}
.pt-tx small{display:block;margin-top:6px;font-size:13px;color:#e7c9da}
`;
/* ---------- 도트 스킨: 채팅창 · 둥지와 같은 재질. 그림은 전부 아래 변수에 들어 있음 ---------- */
const PX_VARS=`--fr:url("data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAMAAACdt4HsAAAAYFBMVEUHBAUAAADNvZV8aEYAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAATo45nAAAAIHRSTlP/AP//AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAANafpBwAAABOSURBVHja7dcxDgAgCARB0P//2ZgIrRK7Y7c0YSoLMD9ZsZwTAfbDKBaIAhDDs1ggasDrJ1IH/BIAAAAAAABAP6D7jtR1V+Zmkjl9f4AFeUYTAQ9H0W8AAAAASUVORK5CYII=");--fr-b:url("data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAMAAACdt4HsAAAAYFBMVEUHBAUAAADSSjh6GhQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACktpnJAAAAIHRSTlP/AP//AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAANafpBwAAABOSURBVHja7dcxDgAgCARB0P//2ZgIrRK7Y7c0YSoLMD9ZsZwTAfbDKBaIAhDDs1ggasDrJ1IH/BIAAAAAAABAP6D7jtR1V+Zmkjl9f4AFeUYTAQ9H0W8AAAAASUVORK5CYII=");--fr-v:url("data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAMAAACdt4HsAAAAYFBMVEUHBAUAAAC0ithcNoYAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADVVUk/AAAAIHRSTlP/AP//AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAANafpBwAAABOSURBVHja7dcxDgAgCARB0P//2ZgIrRK7Y7c0YSoLMD9ZsZwTAfbDKBaIAhDDs1ggasDrJ1IH/BIAAAAAAABAP6D7jtR1V+Zmkjl9f4AFeUYTAQ9H0W8AAAAASUVORK5CYII=");--fr-a:url("data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAMAAACdt4HsAAAAYFBMVEUHBAUAAADdikiAQxoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABURucpAAAAIHRSTlP/AP//AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAANafpBwAAABOSURBVHja7dcxDgAgCARB0P//2ZgIrRK7Y7c0YSoLMD9ZsZwTAfbDKBaIAhDDs1ggasDrJ1IH/BIAAAAAAABAP6D7jtR1V+Zmkjl9f4AFeUYTAQ9H0W8AAAAASUVORK5CYII=");--plate:url("data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAALgAAABICAMAAAByf8/sAAAAYFBMVEV8FRIAAABFCgqwKiAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAC3anPbAAAAIHRSTlP/AP//AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAANafpBwAAADwSURBVHja7dnbDsIgEEVRaP//n41J+9IAc+FIMdnnUSksG8fJ2FIfKcIcVzzrnq9VIwU48AT8vHJffDay8j3gwFVwRRGWBQEOPAtv4dWY2f26vyrAgRvw3uazB3n2ipzxXQsceAa+qgEpix048Ahc3WBawFGhRgsUOPAofNdBonUj/mICAr4lfMUgMYMf/pMFHLgB/+VAPGpKmWIHDvxtuKo5WdcABx6BZ7/wbzSo7lM34MCd8GPjDJ8sAwfuhO/yAaojwIHPwHuDaZ1MZA9rLXDgari3aFRw6zzgwJVwBToKlzQg4MCdcFVUNwA48EA+KNYiETDtiMAAAAAASUVORK5CYII=");--plate-v:url("data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAALgAAABICAMAAAByf8/sAAAAYFBMVEVLI3AAAAAqED96RqgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADvlsK/AAAAIHRSTlP/AP//AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAANafpBwAAADwSURBVHja7dnbDsIgEEVRaP//n41J+9IAc+FIMdnnUSksG8fJ2FIfKcIcVzzrnq9VIwU48AT8vHJffDay8j3gwFVwRRGWBQEOPAtv4dWY2f26vyrAgRvw3uazB3n2ipzxXQsceAa+qgEpix048Ahc3WBawFGhRgsUOPAofNdBonUj/mICAr4lfMUgMYMf/pMFHLgB/+VAPGpKmWIHDvxtuKo5WdcABx6BZ7/wbzSo7lM34MCd8GPjDJ8sAwfuhO/yAaojwIHPwHuDaZ1MZA9rLXDgari3aFRw6zzgwJVwBToKlzQg4MCdcFVUNwA48EA+KNYiETDtiMAAAAAASUVORK5CYII=");--claw:url("data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAFAAAABQCAMAAAC5zwKfAAAAYFBMVEUAAAAFAwR8FRIAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAIV+PoAAAAIHRSTlMA//8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAVI56oAAABmSURBVHja7ZhBDgAQDATL/x/NAwhtEcnO3DsrsZfWbEHp2EkQ5kPEhLPBcIiosHaiIerCkcwbgnA8uBuiLvR+SOh1gkI6SAfpIB2kg3TQ08FsCML9ZQYha+wNYTYEIae/l0IA+JYGGVYGMfZt6pYAAAAASUVORK5CYII=");--patch:url("data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAGAAAAAkCAMAAABBj89wAAAAYFBMVEVDLBwFAwTNvZUAAABdQCkzIBQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADAQhHkAAAAIHRSTlP///8A//8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAALsUiDoAAACbSURBVHja7ZZJDsMwDAPdJf//ckWgEwiCUjtNjuRFErVMbvF4hF5fPUPUiqrJc7/W3Tz+MGAJgDTwDilX5AAe/Vp38/gGrAEwNDBCyhU5gEe/1t38FjJgHYCRD7AgP9e1/6s24BxgRRnWebVvwHUAC93hGdiAewDdoRnMgP8A+88Bs0SOdh/Dbt0z4BwgP2CPYs2zeDx38wZMAR+kGBHxQYKoVQAAAABJRU5ErkJggg==");--wood:url("data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAALQAAACWBAMAAACFh788AAAAGFBMVEUTDg4iGRcdFBMAAAAAAAAAAAAAAAAAAAATN/L7AAAACHRSTlP///8AAAAAAOdetbsAAAEySURBVHja7VpREoIgFFztAMkNjPufyfEGegLtwzQrRBCYicfuTxNNaI9l37IGEB+olGGsAYB5DJy6TnfXCaeuXj+/aoZ1aPj/u05akLUaGuj8v6+OC5hxQYImONxfeRaEIAiCSNtl9DwqYwuuWwCYevk+xHZp5yLUbVeSD9HLy9Rr4QwhDAzR2zvn1SdDSu4yp6e2cx2e+nxFVcWecQBUzl1GxQtAvghGDZGjIbu4zFco2GWK6zJLAhYjXCVDZPuQa5kzGVICQ95WbR5DXAoZIllDllwIQICSFPigar+5uGUIgqIawcPvUvpSAiLnv9NQVEXgpu+Ha235yGERH2SISFH1PbyoH9XdRiQ7VYfAkKJanA+xPtl38S3ytoz97MbTrpdNpYYQBEEQ5i5zyZdKabtPKw48LpZKI7YAAAAASUVORK5CYII=");--t-bang:url("data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABQAAAAoCAMAAADJ7yrpAAAAYFBMVEUaBATp2awAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACNzJqjAAAAIHRSTlP//wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAANOuV1gAAAAkSURBVHjaY2CgEWBEAqOClAkyAQFMAs6nkiAMUENwKAUylQEAuwYBsVTL170AAAAASUVORK5CYII=");--t-bag:url("data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACgAAAAoCAMAAAC7IEhfAAAAYFBMVEVrSiwaBAQAAABDLBzp2aypjF4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABN50LfAAAAIHRSTlP//wD///8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABl3f/YAAABSSURBVHja1dQ7DgAgCERB/N3/ymJCgZu1Zn0t02BU66kG5ZkJwDOY3ooQK8BfztGg59YFkCHElTCjGTGsBBENTwmyVCDDI7ouRRFkD599BIVwA8y9B4FLRj6JAAAAAElFTkSuQmCC");--t-war:url("data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACgAAAAoCAMAAAC7IEhfAAAAYFBMVEUAAAAaBATp2aypjF4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADhxHBtAAAAIHRSTlMA////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAJIJ+YIAAABRSURBVHja7dI5EgAgCANA1P//WQpx5AhtGtNJ1kJGGScCcnsynJoKu44IywGYMWEsugcy4Ytb9GG7bLTw9HtI0PDSWBHPbIhupzkZot/iOg7cOvoEoaoXNvQAAAAASUVORK5CYII=");--i-food:url("data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAADgAAAA4CAMAAACfWMssAAAAYFBMVEUAAACcIRsFAwRaDw7Tw5sAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABs7M1jAAAAIHRSTlMA/////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAHOWYkAAAB8SURBVHja3dVBDoAgDETRCt7/zNLFJBPTQnHl8DcmxgcBFzUr1kb3yJ+2kwgEQmUsAk87X0ta7iYC/eUV1EdYIN1NADLyS8iwKsyQfzzFojBCWOwE+L6M6LJUITDD5c8XhIyBOjWdUEKQh45DHjql6SsCPSDbTQh+Qv+GD7ngDSHcwFGUAAAAAElFTkSuQmCC");--i-wood:url("data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAADgAAAA4CAMAAACfWMssAAAAYFBMVEUFAwQAAABcQCipjF5uUDA6JhYAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADvuAFiAAAAIHRSTlP/AP////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAIsHkpoAAABxSURBVHja3ZY7EoAwCAXxd/8rCwUOo0HRymXLMJuCPJjI9BEBi/IAXbTCnGC1RXGZLm7KSFoVl+lixC7pLnbKqryAKFaacjx8AzEOcQx3DDhdzJZUB/G8hLMA+BlRrEIV74I+atZly0HEapPST+B/xR3viQ9B9m7lLAAAAABJRU5ErkJggg==");--i-iron:url("data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAADgAAAA4CAMAAACfWMssAAAAYFBMVEUAAAAFAwSNSyWLj5RMUFbTw5sAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD17I5zAAAAIHRSTlMA//////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAM+RzwQAAABySURBVHja5dbhCoAwCARg19b7v3IKE2SY+feu+2n3EbmIRBoZR6QbEGjFqbk1S8MGmZ4vO9zW3cDg3PGCz8ptgkErROyz8m0BghmOi2KBEV87bNBKEbQxCMyK5+z1YwUAq0WUmASW18Hg189d2gGCP8gDfFIKQTm7VLAAAAAASUVORK5CYII=");--i-mana:url("data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAADgAAAA4CAMAAACfWMssAAAAYFBMVEUAAACwKkoFAwReEjDwuMAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAVyjDIAAAAIHRSTlMA/////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAHOWYkAAABYSURBVHja7dZBCgAgCERRy+5/5goKJJKcnYZ//7bDECnVFaEldAMnKCsIJ3QDJYJwQjfwhkw4CNyojSCcMBTk0S9QQz9ADT9RMLgxH5mXPAiUBxA+gj5hB0iqCTG5tFNDAAAAAElFTkSuQmCC");--i-hp:url("data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAADgAAAA4CAMAAACfWMssAAAAYFBMVEUAAACcIRsFAwRaDw7Tw5sAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABs7M1jAAAAIHRSTlMA/////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAHOWYkAAABjSURBVHja7dZBCoAwDETR1nr/M2vBwighTF351b9s8paFlPKhFmlmRoH9oUq6kM0ocAzWI124ohOGwmpGhW5t74fPg9FntRAMOjhEMJjhFMFghC0Eg4qnEAzqUXT7KATAF7UB8z8Kkcof/jwAAAAASUVORK5CYII=");--i-xp:url("data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAADgAAAA4CAMAAACfWMssAAAAYFBMVEUAAADTw5sFAwSpjF7INCoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACzU1xXAAAAIHRSTlMA/////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAHOWYkAAABiSURBVHja7dY7CgAgDAPQ+rn/mdVBkBKkbiaaRcG+ySo1A8kuFg0JHIXJJYRJIEIhTAJ3aIsJ4WzstXg9U4G1Z8KxV4Tq94jA0eu4GL7wr6JG8OuHXLCAKEE0BB4NgiRQLA0j1gpRckObEAAAAABJRU5ErkJggg==");--i-army:url("data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAADgAAAA4CAMAAACfWMssAAAAYFBMVEUAAAAFAwR/jzZcQCicIRvTw5sAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAij6Y5AAAAIHRSTlMA//////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAM+RzwQAAABzSURBVHja5dRBDoAgDERRQLz/lW0XTXBiW+Juyl+h8FwQpLUD6tIvQwZX3J1wng0OySbteQ3nWKG9GE64jgl+bUj0sddPQQQRT8kOs45dRAa9A54iUogXVUV4S4Z0XAlmF3IFqAsup3RXCWCEQkwGdyKED7K0DKHdkyl0AAAAAElFTkSuQmCC");--e-main:url("data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAADgAAAA4CAMAAACfWMssAAAAYFBMVEUAAADmyYMAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABBcHkSAAAAIHRSTlMA/wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADBqDk4AAABWSURBVHja7dQ7DgAgCANQuP+lXZxMMJTFFumqz8RPNQviO4ZmIA30IwP5oRejBCv7LB/QQ5hdIP1iiOENw80ghT/cY3cYTYJLLAKRMRWYbXn4kwvA5lmfJwVhYobwOQAAAABJRU5ErkJggg==");--e-back:url("data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAADgAAAA4CAMAAACfWMssAAAAYFBMVEUAAAD0zdIAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABuQ5YtAAAAIHRSTlMA/wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADBqDk4AAABTSURBVHjaY2DAAhixAAZiwBDQSJYtQ0jjqP9GNQ61OMSlEUN8mGnEKjfMNA7HeCQqoQ8hjcO9zicUQLgS/FDUSEgzXsOGkEZiNZOcEAaZxmGaPwEqawVRaQbtmQAAAABJRU5ErkJggg==");--win:url("data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAJAAAABgCAMAAADFCguTAAAAYFBMVEUAAAAFAwTm2bjiuEprSiyLj5TiUDwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADcET5qAAAAIHRSTlMA////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAPHj3XMAAAEVSURBVHja7drrDsIgDIbhHdT7v2RZAknTAIPZEcve79eSQXlIJmp1WQgxzhrzN+sAcgU6BrxDtpA7Uc3rAHIHGoHqrg/IHSg3SU7MXcsxtbGXNwvIHahU4Mgeoq/3mNL92gYBzQsqPeB68Vz0ONODFpA7kEbtnbnljRqQO1DuoDyL2UEIaBqQhG2NGdG0AOQL1IMZggIECNBjQatIDiDvAQJUAn1CSiB5DxAgXmWALL8kniFqOPPuByA3INnAlA2Elg9musll1oUF5AqUUK+YVFjC9EEom+xpnvmrDJALUFpIFk0LnT3U8sc7PR/QM0C1QmtjahsDNDfo591Y1wXkCnQX5nJ9QO5AI/7k3V0fkDsQIR35Ar1WJwH/9LXsAAAAAElFTkSuQmCC");--lose:url("data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAJAAAABgCAMAAADFCguTAAAAYFBMVEUAAAAFAwTm2bhrSiyLj5TiuEriUDwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB4q9NVAAAAIHRSTlMA////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAPHj3XMAAAEfSURBVHja7drrCoMwDIZh3en+L3kKBkLpSU3Fb3vzZ2Db+BRii3XTRBDBMW9xm/sAkgKtHV5LPJYYieq+DyA50BWo3fkByYFygyJglufQZAHJgUISRE8QkByotZDNjRi20AKSA5WK8pFEei3yoQCkD8otlC2QRw15YQAkBzJUL8a3DT2xAPQToBoKEKAcyC94uUXQtwECVAJ9lihtqL4NEKDeos4VNyBAvRtsDTdNF3wJBHR7ULppll4WawUefvoBSAa0Jnpv4Q+f0t/cNetv48NOYQFJgQz13MIS9xT02tfGhT9lgCRAVqw+qS/y0oeXtD0dD+g/QLVErcSl/qcKHJAU6PRsovMCkgKNwhzOD0gOdMWfvHfnByQHIogd8QW7syBxzIOtigAAAABJRU5ErkJggg==");--g-ham:url("data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAADwAAAA0CAMAAADhcastAAAAYFBMVEUAAAAFAwSLj5RWW2LT2NxaOhyKWjCzekQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAwNoymAAAAIHRSTlMA/////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAO2GcZQAAABtSURBVHja7dbRCsAgCIXhTrX2/m888nZNTHNr4H//QRRKKUVMoN7HQKFU3ICBWjOl4IGVVMG3xBDkgYGDOtk6btR63Ng8MZ8H/u6ddx6M0bHF3IA7HCXiZpxvCS8t8I9wGeaPn5bF1P9LiaNlXdmFDMVix5qRAAAAAElFTkSuQmCC");--g-axe:url("data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAADQAAABACAMAAABiFaQOAAAAYFBMVEUAAAAFAwSLj5RaOhyKWjCzekTT2NxWW2IAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADi4wp1AAAAIHRSTlMA/////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAO2GcZQAAABgSURBVHja7ddBCsAgDERRp2p7/xtXIqilFCqYKDJ/K2+XBHRu+yDpIyDGELxHSRsd0pn6QbtRfm7Rk45CwCW9UYUW6IMRLYZGToTdlFtu7pxr1HUuiYiIiIiIlJHqD+AGD0UMicqsUScAAAAASUVORK5CYII=");--g-pick:url("data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAEQAAABACAMAAACUXCGWAAAAYFBMVEUAAAAFAwSLj5RWW2LT2NxaOhyKWjCzekQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAwNoymAAAAIHRSTlMA/////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAO2GcZQAAADDSURBVHja7dfhCoMwDARg56a+/xuP7DiSmVY7dghC8qu0zYdNa9FpqrhhPFJcjyDlleInSoAwfU5B6hrEiPkwBpi/EZSTk58pItOFBAgK6unY0G1b12VB26lugQWIL4Tp6CXih5DLajACBIQNGxH7I8I+zEuMACFhw9+P2ELAgAqMCMGWWmtf7haCeZ6lQmwxvWPcQ+Jr8hkTIftyjiIhV4Lkco4jIVeCHN11Z8jQzV9IIYUUUkghhdwe4ae45Bf7bNYbDpwNJbw48iMAAAAASUVORK5CYII=");--g-sick:url("data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAADwAAABACAMAAABxwuT6AAAAYFBMVEUAAAAFAwSLj5TT2NxWW2JaOhyKWjCzekQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADVNsMaAAAAIHRSTlMA/////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAO2GcZQAAACTSURBVHja7dfdDsAQDAVgNT/v/8ZbJlLddNmoZgnn2ne4QDBm6sAZfQwQYwjeN3EhjNHAAM4l7Iq8rBDD9sinClGMwQptjBXs4sXwRlJya6u8C9e2Z62CnVsE08uhrGG5MKYX1CMfhu8Fl1FDcRqTuTZmuQJGro8zJwtXwonPhtMxaX4ZdOEfPmgWXnjhqbH6j24HKngOTaLRfPsAAAAASUVORK5CYII=");--g-tree:url("data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAFAAAABcCAMAAADODcLkAAAAYFBMVEUAAAA/aypflDgFAwQqShxrQyaPXjZHKhYAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACA8FDkAAAAIHRSTlMA/////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAO2GcZQAAAEXSURBVHja7dndDoMgDAVgdWy+/xtvjpkCLbXogXnRc7X48yWkpdE5TR7P9GC5E7jdvrBcQMGghC3L/M0pEgxq3CkSDB5xzSQYlLgQZhYzCQYty20ih4AyF8JdwBr3DzCOUGqVOkejTEXBYLlYujE9xq+pkmCQc3L7SOUSSTBo5WLDxLPqJgSDLVwtGdkZlNtFT7ENu4I1rmTT0rBB0RFMt77ULunw2o+FMA60liMS6e8xIF1u4fYljwP5gNc5KscIcCM5qHN5hHkIBnMSwHUAiaSmvcR1APdHERmUKdOzDRBMWZ1retWFg3mJXp88f1nXwzIMBOPSOXjxjR4KRjQHAf+KOOiggw466KCDDjpo/ogE/8x1dPUbmTUh0cEofvIAAAAASUVORK5CYII=");--g-stump:url("data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACQAAAAWCAMAAACfbM4MAAAAYFBMVEUAAABrQyYFAwTmx5pHKhaPXjYAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADJYL0AAAAAIHRSTlMA//////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAM+RzwQAAABESURBVHja3dIxDgAgCENRqHj/K6uJMRog4sLgn9/WEs2gIl0AAUWlWDqqPd4S+QWNESx0sAAC2G2xdCRub8i6rnHhG2r+yASh0YNaJwAAAABJRU5ErkJggg==");--g-rock:url("data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAEwAAAA4CAMAAABg+u7OAAAAYFBMVEUAAABqb3hHS1OPlZ4FAwTZijz/z3paOhwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABpGV4qAAAAIHRSTlMA/////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAO2GcZQAAAC5SURBVHja7ddJDoAgEERRnO9/YzERxGYqtIFe8LfGl0AARanRqHNroL6YeXGxzbZilA17I7Q32g5LQyGwDeZCUzJgsIwYTvlgTQyhdt2my3LVsBi33WWHyoghlMGOoy9GJ7tggTBidHOHJ1sW5k62FAyPcIyYf1AjxLN0pGHP0pGJXUunJeZy+Q3fC6Mb3sfrYSrJ0Q2f/agwYzOcwf0n9ghixMq4WHWw/xz512DEwlcbPOCe9BkT1wmf9xs1WbibFAAAAABJRU5ErkJggg==");--g-rockl:url("data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAEwAAAA4CAMAAABg+u7OAAAAYFBMVEUAAACPlZ5qb3gFAwRHS1PZijz/z3paOhwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADUPVJUAAAAIHRSTlMA/////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAO2GcZQAAACfSURBVHja7dfRDoAgCEBRK83//+NsZWqmJuDgwfveWY1wU6nZjLktSgbmgeVJazBHhqVIiBcrQ4D3IsRiaE3ixcqUB3mwFiUDy7nOARBidUoWtruMCzAAQuy93Oej5k4qZm33AIZj4F+DEMsPasSiT2zMABBYzF0LLxELCw8cAAKrc2HheTDdqOvUIMTaHB/271N5sPRq8xX4noTGxHUAEY0Oad2rNjUAAAAASUVORK5CYII=");--g-rockr:url("data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAEwAAAA4CAMAAABg+u7OAAAAYFBMVEUAAABqb3hHS1MFAwTZijyPlZ7/z3paOhwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABJ+A6GAAAAIHRSTlMA/////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAO2GcZQAAACqSURBVHja7ddZDoAgDEVRLSj737EThAbRqH3aJnL/PZEUHLqu1TKUi1nDnKMYAAViy8XDGhFHtbEEpTiojfVFgsVCsW0AZ6A2Ns75OSEHxNISfUy01BexEOxg9a0huLcfYEeQbew2B8VqA8iH3hqWD70mVhtAPvS6GH8givcZEOMDKF8qdjDASwWI5U9QorQlaNfl+3oJO04D2wYAosAY/92p9/DfCYJ93gSolA1xdeUhuQAAAABJRU5ErkJggg==");--g-bush:url("data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAFAAAAA0CAMAAAAqqk/TAAAAYFBMVEUAAAA/aypflDgqShwFAwTINCrwcFoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD8hvuEAAAAIHRSTlMA////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAPHj3XMAAAD7SURBVHja7dfBEoMgDARQNOr/f3JLM5iSLGp1ZXpwryZvBgm0pvTkSZpC/gnM7WPIBZQMImwch09OkWRwiztFksEWtyzzOydIMmicArbceTbwB5IK1sOsgG1HDWZyF6WC8agVcAg5dBTJoMesrY2Vp5Akg4jT5n0OkmSwxbU34/sQApIM7nOl3Q9UXbWSN4N+MSJ25LZAkT6gvwBEMOhfSq7rAforSkRBPzSI6wHiMgNFYp1uYR8wcqXY+DhU+oJ6gGi5pdiWHwe6D5hJtB3WLGvi2Je4+5AMZlIuBfymkEFMTjCHuBtA/StSY+lSHR+sP8WOfrIlTmGr7gUdgxhhOH50XwAAAABJRU5ErkJggg==");--g-bushe:url("data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAFAAAAA0CAMAAAAqqk/TAAAAYFBMVEUAAAA/ayoqShwFAwRflDgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACaggFOAAAAIHRSTlMA/////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAHOWYkAAACGSURBVHja7dXBCoAgEIThbe39nzlEyqxxEXQ6xMxpDz/fKdJM0zRN0zTtd0tLxgNT2m/bHnOvd9xdJBV8ZxhE3RcgyhCIOz6Iswq6xx0b7GUnmK+444L9rIDlijsemMkRrv2EAo4AZtKn9uAIICbxj3SII4DlIWgxm+rWg+1zNfpO2pqw1x1SJwx54mguJgAAAABJRU5ErkJggg==");`;
const PX_CSS=`
html{${PX_VARS}}
.sbi-dim{background:rgba(5,2,4,.93)}.sbi-b{height:calc(var(--w) * 92 / 60)}.sbi *{image-rendering:pixelated}.sbi-sp{width:23.334%;background-size:428.57% 100%}.sbi-fl{left:23.334%;width:76.666%}.sbi-fr{background-size:130.44% 100%}.sbi-main .sbi-sp,.sbi-main .sbi-fr{background-image:url("data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAPAAAAFwCAMAAACxTAbMAAAAYFBMVEV8FRIFAwRODAyoLCLmyYMAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAAPanAAAAIHRSTlP//////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAOIKAJ8AAAICSURBVHja7d1BDoIwEAXQit7/zG5kQ1ISYOoM9P0tmPo2P8Vgp70mSwMGBgYGBi4Ifv/SdrL8sv3MHQIMDAwMDPxUcCuc7XcGBgYGBgYGBgYGBgYGBh4B/hQIMDDwNfB633bxUdlbExh4FvCRUgAGBn52afU2ASPBZXZawMBJ4MjSynzgBwaeFRxZWsDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwA49AAZ2joeWBgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBr4H+OpADGBgYGBgYOD4QVHAwMDAwMDAceCIgejAwMC5pRWNBQYGztl4RECBgYFzHx4isMDAwEoLGBgYGBh4JnAPdxYNDAycBz5yDRgYuM4P8S3wZTVgYGB/8gAGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGNiQOGBhYaQEDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDO8fDKQ/AwEoLGBi4dmmdHZZ8BdlbExh4FnBkaa33/RPcWxMYGBgYGHg2cHaAgYHPg6sFGBgYGBgYGBgYGBgYGHgUeLlBgIGBgYGBK4NnCTAwMDAwcKF8AQdPFXCIMJtlAAAAAElFTkSuQmCC")}.sbi-main{--in1:#4e0c0c;--in2:#7c1512}.sbi-hero .sbi-sp,.sbi-hero .sbi-fr{background-image:url("data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAPAAAAFwCAMAAACxTAbMAAAAYFBMVEU4RRwFAwQgKhBWairmyYMAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAC1WB6wAAAAIHRSTlP//////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAOIKAJ8AAAIRSURBVHja7d3LDoIwEAXQ+vj/b3YDiSGC0Acd6Lk7EqQeF5NWoJMegyUBAwMDAwMHBL+mpI08pyw/c4UAAwMDAwPfFZwCZ/mdgYGBgYGBgYGBgYGBgYFbgN8BAgwMXAaez1sO3ipbYwIDjwI+UhSAgYHvXbTWJgEtwWFmWsDAncA1i1bPBT8w8KjgmkULGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBjYpgfAwPbxUKWBgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBY4P3NHwDBgaOB85p3ggMDBwD/AtVigYGBu4H/vcDAAMDxwEfKVZH0MDAwOeD90xA9l4bGBg4zsRjuMUDMPDF/8T7Ps5ZOAADA/e/IZ57Ew0YGBgYGBgYGBh4ZHDpQ2nAwMAeLgUGBvaSBzAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDCwJnHAwMCKFjAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDCwTQ+AgYEVLWBg4LZFq7RZY80GkcDAo4BrFq35vDPBa2MCAwMDAwOPBu4dYGDgfHC0AAMDAwMDAwMDAwMDAwO3Aj8vEGBgYGBg4MjgUQIMDAwMDBwoH70zGLAA+g9hAAAAAElFTkSuQmCC")}.sbi-hero{--in1:#202a10;--in2:#38451c}.sbi-back .sbi-sp,.sbi-back .sbi-fr{background-image:url("data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAPAAAAFwCAMAAACxTAbMAAAAYFBMVEV+NVAFAwRNHDCrWHT0zdIAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA8LlTdAAAAIHRSTlP//////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAOIKAJ8AAAINSURBVHja7d1BDoIwEAXQit7/zG5kQwKGMoWBeX+NgefipyB22qtYGjAwMDAwcELw+5e2kemX5WfuEGBgYGBg4KeCW+IsrxkYGBgYGBgYGBgYGBgYeAT4kyDAwMDHwPNxy5OPytY5gYGrgPeUAjAw8LNLa20RMBKcZqUFDHwROLK0rrzhBwauCo4sLWBgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYJseAAPbx0NLAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDA+cH/xv4BgwMnBMcOdAGGBj4XHD0QCpgYODzwCMGygEDAwMDAwPH3ez3LGSAgYFzgHsKDRgYWGkBAwP3gR/9EA8YuMADAGBg4PuDt24kgIGB8/8gvudLAAYGzvli2pEFCTAwsBfEgYGBmz9qAQMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAxsSBwwMrLSAgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBge3jYZcHYGClBQwMnLq0Igco9wymAgauCI4srfm4M8Fr5wQGBgYGBq4GvjrAwMD94GwBBgYGBgYGBgYGBgYGBh4Fnm4QYGBgYGDgzOAqAQYGBgYGTpQvQZIVMFmx61EAAAAASUVORK5CYII=")}.sbi-back{--in1:#4d1c30;--in2:#7e3550}.sbi-pg{left:23%;top:4%;width:73%;height:92%;font-family:'Galmuri11','Noto Sans KR',sans-serif;color:#3a2114;background:#e6d9b8;box-shadow:inset 5px 0 0 #b9a67c,inset -5px -5px 0 #cbb98f}.sbi-pg em{font-family:'Galmuri11','Noto Sans KR',sans-serif;letter-spacing:0;color:#8a5a30}.sbi-pg b{letter-spacing:0;font-size:max(15px,2.5vh)}.sbi-pg i{height:0;border-top:3px dotted #a07c50;background:none}
.sbi-bk{background:var(--in2);box-shadow:inset 0 0 0 6px var(--in1),inset 0 0 0 9px #e6c983}
/* 이야기책 표지 */
.bk{--lc:#7c1512;--ll:#a82c22;--ld:#4e0c0c;--ly:#e6c983;--li:var(--e-main)}.bk-purple{--lc:#4b2370;--ll:#6f3a9c;--ld:#2a1242;--ly:#e0cbf4;--li:var(--e-back)}.bk-rose{--lc:#7e3550;--ll:#ab5874;--ld:#4d1c30;--ly:#f4cdd2;--li:var(--e-back)}
.bk-lf,.bk-purple .bk-lf,.bk-rose .bk-lf{border-radius:0;background:linear-gradient(90deg,var(--ld) 0 18px,#050304 18px 24px,transparent 24px),var(--lc);box-shadow:inset 0 0 0 4px #050304,inset 8px 8px 0 var(--ll),inset -8px -8px 0 var(--ld)}
.bk-lf-in,.bk-purple .bk-lf-in,.bk-rose .bk-lf-in{inset:34px 30px 34px 50px;border:4px solid var(--ly);outline:0;box-shadow:none}
.bk-lf-in::before,.bk-lf-in::after{content:'';left:-10px;right:-10px;width:auto;height:16px;transform:none;background:linear-gradient(var(--ly),var(--ly)) 0 0/16px 16px no-repeat,linear-gradient(var(--ly),var(--ly)) 100% 0/16px 16px no-repeat}.bk-lf-in::before{top:-10px}.bk-lf-in::after{bottom:-10px}
.bk-lf small,.bk-purple .bk-lf small,.bk-rose .bk-lf small{font:400 15px 'Galmuri11','Noto Sans KR',sans-serif;letter-spacing:.05em;color:var(--ly)}
.bk-lf em{width:56px;height:56px;font-size:0;background:var(--li) center/100% 100% no-repeat;image-rendering:pixelated}
.bk-lf b,.bk-purple .bk-lf b,.bk-rose .bk-lf b{font:700 clamp(30px,3.2vw,54px)/1.3 'Galmuri11','Noto Sans KR',sans-serif;letter-spacing:.02em;background:none;-webkit-text-fill-color:currentColor;color:#f4e9cc;filter:none;text-shadow:4px 4px 0 rgba(10,2,4,.8)}
.bk-lf i{height:0!important;border-top:3px dotted var(--ly);background:none!important}.bk-lf span{font-family:'Galmuri11','Noto Sans KR',sans-serif!important;font-size:14px!important;letter-spacing:0!important}
.bk-lb{border-radius:0!important}
.skip,.ix-skip,.ci-skip,#vs{border-radius:0!important;padding:9px 16px!important;border:3px solid #050304!important;border-radius:0!important;background:#33261f!important;box-shadow:inset 3px 3px 0 #624c3b,inset -3px -3px 0 #1a110d!important;color:#eee2c6!important;text-shadow:1px 1px 0 #050304!important;font:700 14px/1 'Galmuri11','Noto Sans KR',sans-serif!important;letter-spacing:0!important;opacity:0}
.ci-skip,#vs{opacity:1!important}.skip:hover,.ix-skip:hover,.ci-skip:hover{background:#4d3a2e!important}
/* 큰 제목 연출 */
.fx,.fx *,.arc,.arc *{font-family:'Galmuri11','Noto Sans KR',sans-serif!important}
.fx .main{font-weight:700!important;letter-spacing:.06em!important;text-shadow:5px 5px 0 rgba(20,2,4,.9),0 0 30px var(--c,#7c1512)!important}
.fx .sub{font-size:16px!important;letter-spacing:.12em!important}
.fx .tag{display:inline-block;margin-bottom:16px!important;padding:8px 40px 20px 42px;background:var(--plate) 0 0/100% 100% no-repeat;image-rendering:pixelated;color:#f4e9cc;text-shadow:2px 2px 0 #250505;font-size:19px!important;font-weight:700!important;letter-spacing:.12em!important;color:#f4e9cc!important;opacity:1!important}
.cvx .tag{background-image:var(--plate-v)}.cv-og .tag,.cv-vp .tag{background-image:var(--plate)}
.cvx .main{text-shadow:4px 4px 0 rgba(8,2,10,.95),0 0 26px var(--c)!important}.cv-vp .main{color:#efe0ff!important}
.clr .main{background:none!important;color:#f0d488!important}
.pt{border-radius:0!important}
.bld{background:radial-gradient(ellipse at 50% 55%,rgba(110,40,14,.45),rgba(5,3,4,.75) 70%),var(--wood) 0 0/360px 300px!important;image-rendering:pixelated}
.bld .main{color:#f4e9cc!important}.bld .sub{color:#cbbb98!important}
.bld .ham{width:120px;height:104px;bottom:34px;margin-left:-84px;transform-origin:3% 42%;background:var(--g-ham) center/100% 100% no-repeat;image-rendering:pixelated}
.bld .plank{height:18px;border:3px solid #050304;border-radius:0;background:linear-gradient(180deg,#a87440 0 3px,#7a5230 3px 9px,#4e3419 9px)}
.bld .ground{height:3px;background:repeating-linear-gradient(90deg,#8a6a3e 0 6px,transparent 6px 12px)}
.bld .dust,.bld .hit,.bld .sp{border-radius:0}.bld .sp{width:6px;height:6px}.bld .dust{width:12px;height:12px;background:#a98c5e}
.bld .hit{bottom:50px}.bld .hit:before{border-radius:0;inset:-26px;background:linear-gradient(#ffd98a,#ffd98a) center/100% 6px no-repeat,linear-gradient(#ffd98a,#ffd98a) center/6px 100% no-repeat}
.bld .ttk{color:#f4e9cc;text-shadow:4px 4px 0 #7c1512}
.rv-bang{-webkit-text-stroke:0!important;color:#f4e9cc!important;text-shadow:5px 5px 0 #7c1512,0 0 0 #000!important}.rv-db{border-radius:0!important;border:3px solid #1c0f08!important}
.rv-tt b{display:inline-block!important;padding:8px 56px 26px 60px;background:var(--plate) 0 0/100% 100% no-repeat;image-rendering:pixelated;color:#f4e9cc;text-shadow:2px 2px 0 #250505;color:#f4e9cc!important;text-shadow:4px 4px 0 #250505!important}
.arc-tt b{letter-spacing:.06em!important;text-shadow:3px 3px 0 #2a103f}.arc-tt small{letter-spacing:.2em;font-size:14px}.arc-tt span{font-size:16px!important}.arc-tt em{font-size:14px!important}
.arc-face{border-radius:0;box-shadow:0 0 0 4px #050304,0 0 0 7px #cdbd95,0 0 0 10px #050304}
.sfl-t,.sfl-s{font-family:'Galmuri11','Noto Sans KR',sans-serif!important}
/* 채집 · 벌목 · 채굴 (Lua: 한 턴에 한 번). 세 번 치고 → 쓰러짐/쪼개짐/수확 → 자원 */
.gt{flex-direction:column;background:radial-gradient(ellipse at 50% 50%,var(--gb),rgba(5,3,4,.75) 70%),var(--wood) 0 0/360px 300px!important;image-rendering:pixelated}
.gt .stage{position:relative;width:320px;height:270px}.gt .stage *{position:absolute}
.gt i,.gt b.t{background:center/100% 100% no-repeat;image-rendering:pixelated}
.gt .ground{left:0;right:0;bottom:25px;height:3px;background:repeating-linear-gradient(90deg,#8a6a3e 0 6px,transparent 6px 12px)}
.gt .tl{animation:gtSw 2.1s both}.gt .tg{animation:gtSh 2.1s both}
@keyframes gtSw{0%{opacity:0;transform:rotate(var(--w))}4%{opacity:1}13%{transform:rotate(calc(var(--w) - 9deg));animation-timing-function:cubic-bezier(.6,0,1,1)}20%{transform:rotate(var(--h))}25%{transform:rotate(calc(var(--h) - 5deg))}43%{transform:rotate(calc(var(--w) - 9deg));animation-timing-function:cubic-bezier(.6,0,1,1)}50%{transform:rotate(var(--h))}55%{transform:rotate(calc(var(--h) - 5deg))}73%{transform:rotate(calc(var(--w) - 14deg));animation-timing-function:cubic-bezier(.6,0,1,1)}80%{transform:rotate(var(--h))}90%{opacity:1;transform:rotate(calc(var(--h) - 5deg))}100%{opacity:0;transform:rotate(calc(var(--h) - 20deg))}}
@keyframes gtSh{0%,19.9%,28%,49.9%,58%,79.9%,88%,100%{transform:none}21%,51%,81%{transform:translateX(7px)}24%,54%,84%{transform:translateX(-4px)}}
.gt u{width:8px;height:8px;opacity:0;text-decoration:none;box-shadow:0 0 0 2px #050304;animation:gtP .55s forwards}
@keyframes gtP{0%{opacity:1;transform:none}70%{opacity:1}100%{opacity:0;transform:translate(var(--x),var(--y)) rotate(200deg)}}
.gt .ttk{font-size:34px;font-weight:700;color:#f4e9cc;text-shadow:4px 4px 0 #7c1512;opacity:0;white-space:nowrap;animation:gtT .5s both}
@keyframes gtT{0%{opacity:0;transform:scale(.4) rotate(-10deg)}25%{opacity:1;transform:scale(1.2) rotate(-6deg)}70%{opacity:1;transform:rotate(-6deg)}100%{opacity:0;transform:translateY(-12px) rotate(-6deg)}}
.gt .got{left:50%;top:70px;width:112px;height:112px;margin-left:-56px;animation:gtG .5s 2.15s both}
@keyframes gtG{0%{opacity:0;transform:translateY(60px) scale(.3)}55%{opacity:1;transform:translateY(-14px) scale(1.15)}100%{opacity:1;transform:none}}
.gt .tx{margin-top:6px;text-align:center}.gt .main{font-size:38px;color:#e6c983!important;animation:gtG .4s 2.3s both}.fx.gt .tag{animation:bldIn .3s .05s both}
.gt-wood{--gb:rgba(60,84,30,.5)}.gt-iron{--gb:rgba(70,80,96,.5)}.gt-food{--gb:rgba(96,84,26,.5)}
.gt .axe{left:52px;bottom:54px;width:104px;height:128px;transform-origin:30% 93%;--w:-34deg;--h:60deg;background-image:var(--g-axe)}
.gt .tree{left:136px;bottom:59px;width:160px;height:184px;transform-origin:62% 100%;background-image:var(--g-tree);animation:gtSh 2.1s both,gtFall .62s 1.72s cubic-bezier(.6,0,.9,.6) forwards}.gt .stump{left:180px;bottom:26px;width:72px;height:44px;background-image:var(--g-stump)}
@keyframes gtFall{0%{transform:none;opacity:1}85%{transform:rotate(82deg);opacity:1}100%{transform:rotate(84deg);opacity:0}}
.gt .pick{left:2px;bottom:74px;width:136px;height:128px;transform-origin:47% 94%;--w:-38deg;--h:50deg;background-image:var(--g-pick)}
.gt .rock,.gt .rl,.gt .rr{left:126px;bottom:22px;width:152px;height:112px;background-image:var(--g-rock)}.gt .rock{animation:gtSh 2.1s both,gtOff 1ms 1.72s forwards}
.gt .rl{background-image:var(--g-rockl);opacity:0;animation:gtL .5s 1.72s forwards}.gt .rr{background-image:var(--g-rockr);opacity:0;animation:gtR .5s 1.72s forwards}
@keyframes gtOff{to{opacity:0}}@keyframes gtL{0%{opacity:1;transform:none}60%{opacity:1}100%{opacity:.25;transform:translate(-34px,6px) rotate(-16deg)}}@keyframes gtR{0%{opacity:1;transform:none}60%{opacity:1}100%{opacity:.25;transform:translate(34px,6px) rotate(16deg)}}
.gt .sick{left:34px;bottom:48px;width:120px;height:128px;transform-origin:20% 94%;--w:-42deg;--h:42deg;background-image:var(--g-sick)}
.gt .bush,.gt .be{left:118px;bottom:22px;width:160px;height:104px;background-image:var(--g-bush)}.gt .bush{animation:gtSh 2.1s both,gtOff 1ms 1.72s forwards}.gt .be{background-image:var(--g-bushe);opacity:0;animation:gtOn 1ms 1.72s forwards}@keyframes gtOn{to{opacity:1}}
/* 이동 막힘 (전투 컷인이 먼저 나오지 않아도 꾸밈이 붙도록 여기로 옮김) */
.lk{position:fixed;inset:0;background:#000;display:flex;align-items:center;justify-content:center;z-index:9999;animation:lkIn .35s ease both}
.lk-t{color:#e01818;font-weight:900;font-size:min(4.6vh,5.2vw);line-height:1.5;text-align:center;letter-spacing:.08em;text-shadow:0 0 12px #ff0000aa,0 0 2px #ff5a5a;animation:lkSh .09s steps(2) infinite,lkFl 1.6s ease-in-out infinite;padding:0 6vw}
.lk-s{font-size:.45em;letter-spacing:.5em;color:#ff4a4a;opacity:.85;margin-bottom:.4em}
.lk-d{font-size:.55em;color:#b81212;margin-top:.7em}
@keyframes lkIn{from{opacity:0}to{opacity:1}}
.lk~.skip{display:none}
@keyframes lkSh{0%{transform:translate(2px,-1px)}25%{transform:translate(-3px,2px)}50%{transform:translate(1px,3px)}75%{transform:translate(-2px,-2px)}100%{transform:translate(3px,1px)}}
@keyframes lkFl{0%,100%{opacity:1}45%{opacity:.75}50%{opacity:.35}55%{opacity:.85}}
.lk{background:radial-gradient(ellipse,rgba(110,8,8,.45),rgba(0,0,0,.4) 70%),var(--wood) 0 0/360px 300px #000;image-rendering:pixelated;font-family:'Galmuri11','Noto Sans KR',sans-serif}
.lk-t{font-weight:700;letter-spacing:.02em}.lk-s{letter-spacing:.3em}
/* 이야기 글 */
.ix{font-family:'Galmuri14','Galmuri11','Noto Sans KR',sans-serif}.ix-q,.ix-n p{font-family:'Galmuri14','Galmuri11','Noto Sans KR',sans-serif;font-weight:400}.ix-sfx,.ix-tbc{font-family:'Galmuri11','Noto Sans KR',sans-serif;font-style:normal;font-weight:700}
.ix-tap{font-family:'Galmuri11','Noto Sans KR',sans-serif;font-size:15px;letter-spacing:.1em}
.ix-sys{position:relative;padding:20px 26px 20px;border:12px solid transparent;border-image:var(--fr) 28/21px stretch;background:var(--wood) padding-box;image-rendering:pixelated;border-radius:0;box-shadow:none;text-align:left;color:#ddd2b8}
.ix-sys{min-width:min(320px,80vw)}.ix-sys b{width:max-content;max-width:calc(100% + 40px);margin:-54px 0 6px -34px;padding:9px 40px 20px 26px;background:var(--plate) 0 0/100% 100% no-repeat;image-rendering:pixelated;color:#f4e9cc;text-shadow:2px 2px 0 #250505;font:700 clamp(18px,1.6vw,22px)/1.25 'Galmuri11','Noto Sans KR',sans-serif}
.ix-sys p{color:#ddd2b8;font-family:'Galmuri14','Galmuri11','Noto Sans KR',sans-serif;font-size:clamp(16px,1.25vw,18px);line-height:1.65}.ix-sys p::before{color:#c5382c;content:'▪ '}
/* 저장 코드 창 */
.sv{font-family:'Galmuri11','Noto Sans KR',sans-serif}.sv-box{overflow:visible;padding:10px 16px 16px;border:12px solid transparent;border-image:var(--fr) 28/21px stretch;background:var(--wood) padding-box;image-rendering:pixelated;border-radius:0;box-shadow:none;color:#ddd2b8}
.sv-h b{margin:-34px 0 0 -26px;padding:9px 40px 21px 26px;background:var(--plate) 0 0/100% 100% no-repeat;image-rendering:pixelated;color:#f4e9cc;text-shadow:2px 2px 0 #250505;font-size:21px;font-weight:700;letter-spacing:0}.sv-h b{white-space:nowrap}.sv-h small{white-space:nowrap;border:2px solid #7c6846;color:#e6c983;font-size:12px}
.sv-x,.bk-x{border:0!important;background:none!important;color:#ddd2b8!important;font-size:22px;font-family:'Galmuri11','Noto Sans KR',sans-serif}
.sv-p{font-family:'Galmuri14','Galmuri11','Noto Sans KR',sans-serif;font-size:16px;line-height:1.6;color:#cbbb98}.sv-p b{color:#f4e9cc}
.sv-t{border:3px solid #3b2d24;background:#070405;color:#eee2c6;border-radius:0}.sv-s{color:#a8977a;font-size:13px}
.sv-b{border:3px solid #050304;border-radius:0;background:#33261f;box-shadow:inset 3px 3px 0 #624c3b,inset -3px -3px 0 #1a110d;color:#eee2c6;text-shadow:1px 1px 0 #050304;font:700 16px/1.2 'Galmuri11','Noto Sans KR',sans-serif;letter-spacing:0}.sv-go{border:3px solid #050304;border-radius:0;background:#cdbd95;box-shadow:inset 3px 3px 0 #f2e7c8,inset -3px -3px 0 #8d7a52;color:#1c0d08;text-shadow:none}.sv-msg{color:#e6c983;font-size:15px}
/* 이야기책: 종이와 글은 그대로, 책 틀 · 버튼 · 상태창만 */
.bk{--bf:var(--fr)}.bk-purple{--bf:var(--fr-v)}
.bk-book{padding:15px}
.bk-book::before,.bk-purple .bk-book::before,.bk-rose .bk-book::before{border:15px solid transparent;border-radius:0;border-image:var(--bf) 28/26px stretch;background:var(--wood) padding-box;image-rendering:pixelated;box-shadow:none}
.bk-pg{border-radius:0}
.bk-top,.bk-purple .bk-top,.bk-rose .bk-top{font:700 16px/1.3 'Galmuri11','Noto Sans KR',sans-serif;letter-spacing:0;color:#f4e9cc}.bk-top span{padding:7px 32px 16px 20px;background:var(--plate) 0 0/100% 100% no-repeat;image-rendering:pixelated;color:#f4e9cc;text-shadow:2px 2px 0 #250505}.bk-purple .bk-top span{background-image:var(--plate-v)}
.bk-top i,.bk-purple .bk-top i,.bk-rose .bk-top i{height:0;border-top:3px dotted #4a3a2c;background:none}
.bk-nav,.bk-purple .bk-nav,.bk-rose .bk-nav{font:700 16px 'Galmuri11','Noto Sans KR',sans-serif;letter-spacing:0;color:#cbbb98}
.bk-btn,.bk-purple .bk-btn,.bk-rose .bk-btn{border:3px solid #050304;border-radius:0;background:#33261f;box-shadow:inset 3px 3px 0 #624c3b,inset -3px -3px 0 #1a110d;color:#eee2c6;text-shadow:1px 1px 0 #050304;font:700 15px/1.2 'Galmuri11','Noto Sans KR',sans-serif;letter-spacing:0}.bk-btn:hover{background:#4d3a2e;box-shadow:inset 3px 3px 0 #7a6048,inset -3px -3px 0 #1a110d!important}
.bk-go,.bk-purple .bk-go,.bk-rose .bk-go{border:3px solid #050304;border-radius:0;background:#cdbd95;box-shadow:inset 3px 3px 0 #f2e7c8,inset -3px -3px 0 #8d7a52;color:#1c0d08;text-shadow:none}
.bk-load,.bk-purple .bk-load,.bk-rose .bk-load{font-family:'Galmuri11','Noto Sans KR',sans-serif;color:#cbbb98}
.bk-actb,.bk-purple .bk-actb,.bk-rose .bk-actb{border:3px solid #050304;border-radius:0;background:#9c211b;box-shadow:inset 3px 3px 0 #d5503c,inset -3px -3px 0 #450a0a;color:#f9eed2;text-shadow:2px 2px 0 #250505;animation:none}.bk-actb b{font-family:'Galmuri11','Noto Sans KR',sans-serif;letter-spacing:.04em;padding:0}.bk-actb small{font-family:'Galmuri11','Noto Sans KR',sans-serif}
.bk-win{position:relative;margin:2.6em auto 1.5em;max-width:24em;padding:18px 14px 12px;border:12px solid transparent;border-image:var(--fr) 28/21px stretch;background:var(--wood) padding-box;image-rendering:pixelated;border-radius:0;box-shadow:none;color:#ddd2b8;font:400 17px/1.6 'Galmuri14','Galmuri11','Noto Sans KR',sans-serif;transform:scaleY(.02)}
.bk-win.on{animation:bkWinIn .5s both}
@keyframes bkWinIn{0%{opacity:0;transform:scale(.06,.025);filter:brightness(7);animation-timing-function:steps(5)}1%{opacity:1}40%{opacity:1;transform:scale(1,.025);filter:brightness(7);animation-timing-function:steps(6)}99%{filter:brightness(1.6)}100%{opacity:1;transform:none;filter:none}}
.bk-win-h{display:block;width:fit-content;margin:-52px 0 4px -26px;padding:0;border:0;font-size:0}
.bk-win-h b{display:flex;align-items:center;gap:10px;min-height:54px;box-sizing:border-box;padding:6px 34px 16px 18px;background:var(--plate) 0 0/100% 100% no-repeat;image-rendering:pixelated;color:#f4e9cc;text-shadow:2px 2px 0 #250505;font:700 21px/1.15 'Galmuri11','Noto Sans KR',sans-serif;letter-spacing:0}
.bk-win-h b::before{content:'';flex:none;width:13px;height:25px;background:var(--t-bang) center/100% 100% no-repeat}.bk-win-get .bk-win-h b::before{width:26px;height:26px;background-image:var(--t-bag)}.bk-win-war .bk-win-h b::before{width:26px;height:26px;background-image:var(--t-war)}
.bk-win-r{align-items:center;gap:11px;padding:5px 0;border-bottom:3px dotted #3b2d24}.bk-win-r:last-child{border-bottom:0}.bk-win-r span{color:#ddd2b8}.bk-win-r b{margin-left:auto;font:700 19px/1.3 'Galmuri11','Noto Sans KR',sans-serif;color:#f4e9cc}
.bk-win-r b.up{color:#b9c25a}.bk-win-r b.dn{color:#e2604c}.bk-win-p{color:#ddd2b8;padding:5px 0}
.bk-win-r i{flex:none;width:42px;height:42px;background:center/28px 28px no-repeat #070405;box-shadow:inset 0 0 0 3px #3b2d24}
.bk-win.on .bk-win-h{animation:bkStamp .3s .55s both}.bk-win.on>:not(.bk-win-h){animation:bkRow .24s steps(4) 1s both}.bk-win.on>:nth-child(3){animation-delay:1.18s}.bk-win.on>:nth-child(4){animation-delay:1.36s}.bk-win.on>:nth-child(n+5){animation-delay:1.54s}
@keyframes bkStamp{0%{opacity:0;transform:scale(2.3) rotate(-9deg)}45%{opacity:1;transform:scale(.9) rotate(2deg)}70%{transform:scale(1.07) rotate(-1deg)}100%{opacity:1;transform:none}}
@keyframes bkRow{0%{opacity:0;clip-path:inset(0 0 100% 0)}1%{opacity:1}100%{opacity:1;clip-path:inset(0)}}
@media(max-width:600px){.sv-h b{font-size:17px;padding:8px 28px 18px 20px}.fx .tag{font-size:16px!important;padding:6px 30px 16px 32px}.bk-top{padding:8px 12px}}
`;
const esc=s=>String(s||'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function hexText(h){try{if(!h)return '';const b=new Uint8Array(h.match(/../g).map(x=>parseInt(x,16)));return new TextDecoder().decode(b)}catch{return ''}}
function particles(){let s='';const P=[[12,65,2,5,.5],[42,78,1.5,6,.8],[70,58,2.5,4.5,.3],[28,72,1,7,1],[55,82,2,5.5,.6],[85,50,1.5,6.5,1.2],[8,40,2,5,1.5],[90,68,1,4,.4]];
 for(const[x,y,z,d,dl]of P)s+=`<div class="pt" style="left:${x}%;top:${y}%;width:${z}px;height:${z}px;animation-duration:${d}s;animation-delay:${dl}s"></div>`;return s}
/* ---------- 아르카나 달성: 카드가 돌다가 아르카나가 떠오름 (그림은 깃허브 arcana/이름.webp, 뒷면 arcana/back.webp) ---------- */
function arcInfo(a){
 const t=String(a||'').replace(/[【】]/g,'').trim(),m=t.match(/^([0IVXL]+)\s*-\s*(.+)$/);
 const name=(m?m[2]:t).trim(),key=name.toLowerCase().replace(/^the\s+/,'').replace(/[^a-z]+/g,'_').replace(/^_+|_+$/g,'');
 return {num:m?m[1]:'',name,key};
}
const ARC_CSS=`
.arc{position:fixed;inset:0;overflow:hidden;background:radial-gradient(ellipse at 50% 42%,#1d1236 0%,#0a0614 55%,#030208 100%);font-family:'Cinzel','Noto Serif KR',serif;--W:min(54vw,34vh,300px);--Y:42%}
.arc-st i{position:absolute;background:#e9dcff;border-radius:50%;opacity:.2;animation:arcTw 2.8s ease-in-out infinite}@keyframes arcTw{50%{opacity:.9}}
.arc-ring{position:absolute;left:50%;top:var(--Y);width:calc(var(--W)*1.9);height:calc(var(--W)*1.9);translate:-50% -50%;opacity:0;animation:arcRin 1s ease .2s forwards,arcRot 40s linear infinite}
.arc-ring svg{width:100%;height:100%;display:block}.arc-ring line,.arc-ring circle,.arc-ring polygon{stroke:#c9a35a;stroke-width:1.2;fill:none}.arc-ring text{fill:#c9a35a;font-size:11px;text-anchor:middle;letter-spacing:1px}
.arc-ring2{width:calc(var(--W)*1.45);height:calc(var(--W)*1.45);animation:arcRin 1s ease .4s forwards,arcRot 25s linear infinite reverse}
@keyframes arcRin{from{opacity:0;scale:.6}to{opacity:.55;scale:1}}@keyframes arcRot{to{rotate:360deg}}
.arc-rays{position:absolute;left:50%;top:var(--Y);width:260vmax;height:260vmax;translate:-50% -50%;background:repeating-conic-gradient(from 0deg,color-mix(in srgb,var(--c) 30%,#ffd98a 70%) 0 4deg,transparent 4deg 18deg);opacity:0;-webkit-mask:radial-gradient(circle,#000 0,transparent 30%);mask:radial-gradient(circle,#000 0,transparent 30%);animation:arcRay 1.2s ease 3.1s forwards,arcRot 60s linear 3.1s infinite}
@keyframes arcRay{to{opacity:.35}}
.arc-pt{position:absolute;left:50%;top:var(--Y);width:8px;height:8px;margin:-4px;border-radius:50%;background:#fff;box-shadow:0 0 30px 12px #b98cff;opacity:0;animation:arcPt 1s ease forwards}
@keyframes arcPt{0%{opacity:0;transform:scale(0)}60%{opacity:1;transform:scale(1.6)}100%{opacity:0;transform:scale(3)}}
.arc-stage{position:absolute;left:50%;top:var(--Y);perspective:1100px}
.arc-glow{position:absolute;left:calc(var(--W)*-.9);top:calc(var(--W)*-1.15);width:calc(var(--W)*1.8);height:calc(var(--W)*2.3);border-radius:50%;background:radial-gradient(ellipse,#ffcf7a99,transparent 65%);opacity:0;animation:arcGl .9s ease 3.25s forwards}@keyframes arcGl{40%{opacity:.9}to{opacity:.4}}
.arc-wrap{position:absolute;left:calc(var(--W)*-.5);top:calc(var(--W)*-.75);width:var(--W);height:calc(var(--W)*1.5);opacity:0;transform-style:preserve-3d;animation:arcWp .3s ease .7s forwards}@keyframes arcWp{to{opacity:1}}
.arc-card{position:absolute;inset:0;transform-style:preserve-3d;transform:scale(.25) rotateY(180deg);animation:arcSpin 2.6s cubic-bezier(.15,.6,.25,1) .7s forwards}
@keyframes arcSpin{0%{transform:scale(.25) rotateY(180deg)}100%{transform:scale(1) rotateY(1800deg)}}
.arc-face{position:absolute;inset:0;border-radius:4.5%/3%;background:#140c22 center/cover;backface-visibility:hidden;-webkit-backface-visibility:hidden;box-shadow:0 0 0 1px #c9a35a88,0 10px 40px #000a}
.arc-back{transform:rotateY(180deg)}
.arc-flash{position:absolute;inset:0;background:radial-gradient(circle at 50% 42%,#fff,#ffe9b8 30%,transparent 70%);opacity:0;animation:arcFl .7s ease 3.25s forwards;pointer-events:none}@keyframes arcFl{25%{opacity:.95}to{opacity:0}}
.arc-dust b{position:absolute;top:calc(var(--Y) + var(--W)*.6);width:3px;height:3px;border-radius:50%;background:#ffd98a;box-shadow:0 0 6px #ffd98a;opacity:0;animation:arcDu 2.6s ease-out infinite}
@keyframes arcDu{0%{opacity:0;transform:none}20%{opacity:1}100%{opacity:0;transform:translate(var(--x),-46vh)}}
.arc-tt{position:absolute;left:0;right:0;top:calc(var(--Y) + var(--W)*.75 + 26px);text-align:center;padding:0 12px}
.arc-tt small{display:block;color:#b996ff;font-size:11px;letter-spacing:.6em;opacity:0;animation:arcUp .8s ease 3.6s forwards}
.arc-tt b{display:block;color:#f3d68e;font-size:clamp(20px,6.5vw,32px);font-weight:700;margin-top:10px;text-shadow:0 0 18px #c9a35a;opacity:0;letter-spacing:.5em;white-space:nowrap;animation:arcNm 1.2s ease 3.8s forwards}
.arc-tt .arc-ln{width:0;height:1px;margin:12px auto;background:linear-gradient(90deg,transparent,#c9a35a,transparent);animation:arcLn 1s ease 4.2s forwards}
.arc-tt span{display:block;color:#e6dccb;font:500 14px 'Noto Serif KR',serif;opacity:0;animation:arcUp .8s ease 4.5s forwards}
.arc-tt em{display:block;margin-top:22px;color:#fff8;font:12px sans-serif;font-style:normal;opacity:0;animation:arcUp .8s ease 5.4s forwards}
@keyframes arcUp{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}@keyframes arcNm{to{opacity:1;letter-spacing:.06em}}@keyframes arcLn{to{width:min(240px,70vw)}}
`;
function arcFx(a,s,c){
 const I=arcInfo(a),img=GH_BASE?ghv(GH_BASE+'arcana/'+I.key+'.webp'):'',bk=GH_BASE?ghv(GH_BASE+'arcana/back.webp'):'';
 const title=(I.num?I.num+' · ':'')+I.name.toUpperCase();
 let ticks='',runes='',stars='',dust='';
 const nums=['0','I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII','XIII','XIV','XV','XVI','XVII','XVIII','XIX','XX','XXI'];
 for(let i=0;i<60;i++)ticks+=`<line x1="200" y1="14" x2="200" y2="${i%5?24:32}" transform="rotate(${i*6} 200 200)"/>`;
 nums.forEach((n,i)=>runes+=`<text x="200" y="52" transform="rotate(${(i*360/22).toFixed(2)} 200 200)">${n}</text>`);
 for(let i=0;i<60;i++)stars+=`<i style="left:${(i*37)%100}%;top:${(i*53)%100}%;animation-delay:${(i%7)*.4}s;width:${1+i%3}px;height:${1+i%3}px"></i>`;
 for(let i=0;i<26;i++)dust+=`<b style="left:${30+(i*17)%40}%;animation-delay:${(3+(i%9)*.18).toFixed(2)}s;--x:${(i*29)%60-30}px"></b>`;
 return {ms:12000,pre:[img,bk].filter(Boolean),html:`<style>${ARC_CSS}</style><div class="arc" style="--c:#${/^[0-9a-fA-F]{6}$/.test(c||'')?c:'c9a35a'}">
 <div class="arc-st">${stars}</div><div class="arc-rays"></div>
 <div class="arc-ring"><svg viewBox="0 0 400 400"><circle cx="200" cy="200" r="186"/><circle cx="200" cy="200" r="170"/>${ticks}${runes}</svg></div>
 <div class="arc-ring arc-ring2"><svg viewBox="0 0 400 400"><circle cx="200" cy="200" r="190"/><polygon points="200,20 356,290 44,290"/><polygon points="200,380 44,110 356,110"/></svg></div>
 <div class="arc-pt"></div>
 <div class="arc-stage"><div class="arc-glow"></div><div class="arc-wrap"><div class="arc-card"><div class="arc-face" style="background-image:url('${esc(img)}')"></div><div class="arc-face arc-back" style="background-image:url('${esc(bk)}')"></div></div></div></div>
 <div class="arc-dust">${dust}</div><div class="arc-flash"></div>
 <div class="arc-tt"><small>ARCANA AWAKENED</small><b>${esc(title)}</b><div class="arc-ln"></div>${s?`<span>${esc(s)}</span>`:''}<em>화면을 눌러 닫기</em></div></div>`};
}
// 채집 연출: 도구 · 대상 · 튀는 조각 색 · 맞는 자리 · 소리 글자
const GT={wood:{h:'<i class="stump"></i><i class="tree"></i><i class="tl axe"></i>',c:['#c98f55','#8f5e36','#5f9438'],at:[184,84],w:'퍽!'},
 iron:{h:'<i class="rl"></i><i class="rr"></i><i class="rock"></i><i class="tl pick"></i>',c:['#ffcf7a','#8f959e','#fff2c0'],at:[158,92],w:'깡!'},
 food:{h:'<i class="be"></i><i class="bush"></i><i class="tl sick"></i>',c:['#5f9438','#c8342a','#3f6b2a'],at:[160,70],w:'사각!'}};
const FX={
 potion:(a)=>({ms:6200,html:`<div class="fx rj" style="--sc:${Math.max(.7,Math.min(1.6,innerHeight/600,innerWidth/400))}"><div class="pt-bl"></div><div class="pt-st">
  <svg class="pt-bt" viewBox="0 0 90 140"><defs><linearGradient id="ptg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#ff9fd2"/><stop offset="1" stop-color="#d42a83"/></linearGradient></defs>
  <path d="M38 14h14v22c18 8 28 24 28 46 0 30-16 52-35 52S10 112 10 82c0-22 10-38 28-46z" fill="rgba(255,220,240,.12)" stroke="#ffd6ec" stroke-width="2.5"/>
  <path d="M41 30h8v9c17 8 27 23 27 43 0 28-14 48-31 48S14 110 14 82c0-20 10-35 27-43z" fill="url(#ptg)" opacity=".9"/><ellipse cx="30" cy="70" rx="5" ry="12" fill="#fff" opacity=".35"/></svg>
  <div class="pt-sm"></div><div class="pt-pl"></div>
  ${[[31,-20,3.9],[36,14,4.1],[28,-36,4.3],[39,30,4.0],[34,4,4.5]].map(([l,x,d])=>`<i class="pt-sp" style="left:${l}%;--x:${x}px;--d:${d}s"></i>`).join('')}
  <div class="pt-tx"><b>회춘의 비약</b><small>${esc(a)} — 전성기의 모습으로</small></div></div></div>`}),
 revolt:()=>{const im=GH_BASE?ghv(GH_BASE+'event/revolt.webp'):'';
  const db=[[8,26,1.1,.1,320],[22,18,1.3,.3,-260],[37,30,1.0,.2,410],[51,22,1.4,.5,-380],[66,28,1.2,.15,300],[80,20,1.0,.6,-340],[92,24,1.3,.35,280],[15,16,1.2,.7,-300],[45,34,.9,.8,360],[73,18,1.3,.9,-420]];
  const bang=[['우당탕!',10,24,-12,.15],['쾅!',64,18,10,.45],['탕탕!!',18,56,8,.75],['와장창!',56,46,-8,1.05],['우당탕탕!!',22,74,-4,1.3]];
  return {ms:5000,pre:im?[im]:[],html:`<div class="fx rv"><div class="rv-a"><div class="rv-fl"></div>
  ${db.map(([l,s,d,dl,r])=>`<i class="rv-db" style="left:${l}%;--s:${s}px;--d:${d}s;--dl:${dl}s;--r:${r}deg"></i>`).join('')}
  ${bang.map(([t,l,tp,r,dl])=>`<div class="rv-bang" style="left:${l}%;top:${tp}%;--r:${r}deg;--dl:${dl}s">${t}</div>`).join('')}</div>
  <div class="rv-b"><div class="rv-im" style="background-image:url('${im}')"></div><div class="rv-vg"></div><div class="rv-wf"></div>
  <div class="rv-tt"><b>포로 반란!</b><small>정산 중 포로들이 들고일어났다</small></div></div></div>`}},
 prologue:()=>({ms:8000,html:`<div class="fx pro"><div class="vig"></div>${particles()}
  <div class="ln" style="top:0;left:0;animation-delay:.3s"></div><div class="ln" style="bottom:0;right:0;animation-delay:.5s"></div>
  <div class="cn" style="top:28px;left:28px;border-top-width:1px;border-left-width:1px;animation-delay:.3s"></div><div class="cn" style="top:28px;right:28px;border-top-width:1px;border-right-width:1px;animation-delay:.4s"></div>
  <div class="cn" style="bottom:28px;left:28px;border-bottom-width:1px;border-left-width:1px;animation-delay:.5s"></div><div class="cn" style="bottom:28px;right:28px;border-bottom-width:1px;border-right-width:1px;animation-delay:.6s"></div>
  <div class="tx"><div class="sub">the curtain rises</div><div class="main">OVERTURE<div class="ul"></div></div></div></div>`}),
 boss:(a,s,c)=>({ms:7000,html:`<div class="fx boss" style="--c:#${c||'c84a3a'}"><div class="glow"></div><div class="flash"></div><div class="bars t"></div><div class="bars b"></div>
  <div class="tx"><div class="tag">RIVAL</div><div class="main">${esc(a)}</div>${s?`<div class="sub">${esc(s)}</div>`:''}</div></div>`}),
 // 지역 이동 막힘 (천사 내습 중): 화면이 검게 · 흔들리는 붉은 글씨
 lock:()=>({ms:3200,html:`<div class="lk"><div class="lk-t"><div class="lk-s">S Y S T E M</div>『이동 명령이 거부되었습니다』<div class="lk-d">『알 수 없는 상위 권한이 시스템에 개입하고 있습니다』</div></div></div>`}),
 clear:()=>({ms:8000,html:`<div class="fx" style="position:fixed;top:0;left:0;width:100vw;height:100vh;background:#0a0a0f;display:flex;align-items:center;justify-content:center;z-index:9999;animation:imScreen 8s ease-in-out forwards;"><style>@keyframes imScreen{0%{opacity:1;visibility:visible}80%{opacity:1;visibility:visible}95%{opacity:0;visibility:visible}100%{opacity:0;visibility:hidden;pointer-events:none}}@keyframes imPt{0%,100%{transform:translateY(0);opacity:0}10%{opacity:0.5}90%{opacity:0.5}100%{transform:translateY(-70px);opacity:0}}@keyframes imCnIn{0%{opacity:0}25%{opacity:1}80%{opacity:1}100%{opacity:0}}@keyframes imLnIn{0%{width:0}20%{width:100%}80%{width:100%}100%{width:0}}@keyframes imTxtIn{0%{opacity:0;transform:scale(0.88)}15%{opacity:1;transform:scale(1)}72%{opacity:1;transform:scale(1)}100%{opacity:0;transform:scale(1.06)}}@keyframes imSubIn{0%{opacity:0;transform:translateY(8px)}18%{opacity:1;transform:translateY(0)}70%{opacity:1}100%{opacity:0}}@keyframes imMainIn{0%{opacity:0;transform:translateY(8px)}20%{opacity:1;transform:translateY(0)}68%{opacity:1}100%{opacity:0}}@keyframes imUlSweep{0%{width:0}25%{width:90px}65%{width:90px}100%{width:0}}</style><div style="position:absolute;inset:0;background:radial-gradient(ellipse at center,rgba(20,18,30,0.2) 0%,rgba(0,0,0,0.95) 100%);pointer-events:none;"></div><div style="position:absolute;width:2px;height:2px;background:rgba(160,165,175,0.4);border-radius:50%;left:12%;top:65%;animation:imPt 5s ease-in-out 0.5s 2"></div><div style="position:absolute;width:1.5px;height:1.5px;background:rgba(160,165,175,0.3);border-radius:50%;left:42%;top:78%;animation:imPt 6s ease-in-out 0.8s 2"></div><div style="position:absolute;width:2.5px;height:2.5px;background:rgba(160,165,175,0.35);border-radius:50%;left:70%;top:58%;animation:imPt 4.5s ease-in-out 0.3s 2"></div><div style="position:absolute;width:1px;height:1px;background:rgba(160,165,175,0.5);border-radius:50%;left:28%;top:72%;animation:imPt 7s ease-in-out 1s 2"></div><div style="position:absolute;width:2px;height:2px;background:rgba(160,165,175,0.25);border-radius:50%;left:55%;top:82%;animation:imPt 5.5s ease-in-out 0.6s 2"></div><div style="position:absolute;width:1.5px;height:1.5px;background:rgba(160,165,175,0.3);border-radius:50%;left:85%;top:50%;animation:imPt 6.5s ease-in-out 1.2s 2"></div><div style="position:absolute;width:2px;height:2px;background:rgba(160,165,175,0.2);border-radius:50%;left:8%;top:40%;animation:imPt 5s ease-in-out 1.5s 2"></div><div style="position:absolute;width:1px;height:1px;background:rgba(160,165,175,0.4);border-radius:50%;left:90%;top:68%;animation:imPt 4s ease-in-out 0.4s 2"></div><div style="position:absolute;top:0;left:0;height:1px;background:linear-gradient(90deg,transparent,rgba(160,165,175,0.25),transparent);animation:imLnIn 7s ease-in-out 0.3s both"></div><div style="position:absolute;bottom:0;right:0;height:1px;background:linear-gradient(90deg,transparent,rgba(160,165,175,0.25),transparent);animation:imLnIn 7s ease-in-out 0.5s both"></div><div style="position:absolute;top:28px;left:28px;width:36px;height:36px;border-top:1px solid rgba(160,165,175,0.35);border-left:1px solid rgba(160,165,175,0.35);animation:imCnIn 7s ease-in-out 0.3s both"></div><div style="position:absolute;top:28px;right:28px;width:36px;height:36px;border-top:1px solid rgba(160,165,175,0.35);border-right:1px solid rgba(160,165,175,0.35);animation:imCnIn 7s ease-in-out 0.4s both"></div><div style="position:absolute;bottom:28px;left:28px;width:36px;height:36px;border-bottom:1px solid rgba(160,165,175,0.35);border-left:1px solid rgba(160,165,175,0.35);animation:imCnIn 7s ease-in-out 0.5s both"></div><div style="position:absolute;bottom:28px;right:28px;width:36px;height:36px;border-bottom:1px solid rgba(160,165,175,0.35);border-right:1px solid rgba(160,165,175,0.35);animation:imCnIn 7s ease-in-out 0.6s both"></div><div style="z-index:10;text-align:center;animation:imTxtIn 7s ease-in-out 0.8s both">  <div style="font-family:Georgia,'Noto Serif KR',serif;font-size:12px;letter-spacing:8px;color:rgba(160,165,175,0.7);text-transform:uppercase;margin-bottom:20px;animation:imSubIn 6.5s ease-in-out 1s both">the ACT clear</div>  <div style="font-family:Georgia,'Noto Serif KR',serif;font-size:clamp(20px,6vw,42px);font-weight:400;color:#c8cdd8;letter-spacing:clamp(3px,1.6vw,14px);white-space:nowrap;position:relative;animation:imMainIn 6s ease-in-out 1.4s both">   CONGRATULATIONS    <div style="position:absolute;bottom:-14px;left:50%;transform:translateX(-50%);height:1px;background:linear-gradient(90deg,transparent,rgba(160,165,175,0.6),transparent);animation:imUlSweep 5.5s ease-in-out 1.8s both"></div>  </div></div></div>`}),
 promo:(a,s,c)=>({ms:6500,html:`<div class="fx prm" style="--c:#${c||'b4a078'}"><div class="beam"></div><div class="ring"></div><div class="ring r2"></div><div class="flash"></div>${particles()}
  <div class="tx"><div class="tag">전직</div><div class="main">${esc(a)}</div>${s?`<div class="sub">${esc(s)}</div>`:''}</div></div>`}),
 reborn:(a,s,c)=>({ms:11600,run:()=>fxReborn(c),html:`<div class="fx cvx" style="--c:#${c||'60c890'};--d:11.6s;--tt:7.9s"><canvas class="cv"></canvas><div class="cvt"><div class="tag">${esc(s)}</div><div class="main">${esc(a)}</div></div></div>`}),
 sysfail:()=>({ms:4200,html:`<div class="fx sfl"><div class="sfl-scan"></div><div class="sfl-box"><div class="sfl-t" data-t="SYSTEM : FAILED">SYSTEM : FAILED</div><div class="sfl-s">[ ERROR ]</div></div></div>`}),
 summon:(a,s,c)=>({ms:10000,run:()=>fxSummon(c),html:`<div class="fx cvx" style="--c:#${c||'ff5a28'};--d:10s;--tt:7s"><canvas class="cv"></canvas><div class="cvt"><div class="tag">${esc(s)}</div><div class="main">${esc(a)}</div></div></div>`}),
 fairymilk:(a,s,c)=>({ms:13000,run:()=>fxFairyMilk(c),html:`<div class="fx cvx" style="--c:#${c||'8fd8ff'};--d:13s;--tt:6.9s"><canvas class="cv"></canvas><div class="cvt" style="animation-duration:5.4s"><div class="tag">${esc(s)}</div><div class="main">${esc(a)}</div></div></div>`}),   // '타락' 글자는 우유가 다 떨어진 뒤 크게 등장
 corrupt:(a,s,c)=>({ms:9000,run:()=>fxCorrupt(c),html:`<div class="fx cvx" style="--c:#${c||'c490e8'};--d:9s;--tt:6s"><canvas class="cv"></canvas><div class="cvt"><div class="tag">${esc(s)}</div><div class="main">${esc(a)}</div></div></div>`}),
 ogre:(a,s)=>({ms:9000,run:()=>fxOgre(),html:`<div class="fx cvx cv-og" style="--c:#e8402a;--d:9s;--tt:6s"><canvas class="cv"></canvas><div class="cvt"><div class="tag">${esc(s)}</div><div class="main">${esc(a)}</div></div></div>`}),
 blight:(a,s)=>({ms:9000,run:()=>fxBlight(),html:`<div class="fx cvx cv-bl" style="--c:#4fbe72;--d:9s;--tt:6s"><canvas class="cv"></canvas><div class="cvt"><div class="tag">${esc(s)}</div><div class="main">${esc(a)}</div></div></div>`}),
 vamp:(a,s)=>({ms:9000,run:()=>fxVamp(),html:`<div class="fx cvx cv-vp" style="--c:#a050ff;--d:9s;--tt:6s"><canvas class="cv"></canvas><div class="cvt"><div class="tag">${esc(s)}</div><div class="main">${esc(a)}</div></div></div>`}),
 build:(a,s)=>({ms:3600,html:`<div class="fx bld"><div class="stage"><div class="ground"></div><div class="plank"></div>
  <div class="dust d1"></div><div class="dust d2"></div><div class="dust d3"></div>
  <div class="sp s1"></div><div class="sp s2"></div><div class="sp s3"></div><div class="sp s4"></div><div class="hit"></div>
  <div class="ham"></div>
  <div class="ttk k1">뚝딱!</div><div class="ttk k2">뚝딱!</div></div>
  <div class="tx"><div class="main">${esc(a)}</div><div class="sub">${esc(s||'건설 시작')}</div></div></div>`}),
 // 채집: a = "wood|벌목|목재 +30"
 gather:a=>{const [k,t,n]=String(a||'').split('|'),K=GT[k]||GT.food;let p='';
  [.42,1.05,1.68].forEach((d,h)=>{for(let i=0;i<(h===2?9:6);i++){const v=(h*7+i*5)%9;p+=`<u style="left:${K.at[0]+(v-4)*3}px;bottom:${K.at[1]+(i%3)*7}px;background:${K.c[(i+h)%K.c.length]};--x:${(i%2?1:-1)*(22+v*8)}px;--y:${-18-(i*13)%58}px;animation-delay:${d}s"></u>`}
   p+=`<span class="ttk" style="left:${[30,150,70][h]}px;top:${[34,6,14][h]}px;animation-delay:${d}s">${K.w}</span>`});
  return {ms:3500,html:`<div class="fx gt gt-${GT[k]?k:'food'}"><div class="stage"><div class="ground"></div>${K.h}${p}<i class="got" style="background-image:var(--i-${GT[k]?k:'food'})"></i></div><div class="tx"><div class="tag">${esc(t)}</div><div class="main">${esc(n)}</div></div></div>`}},
 arcana:(a,s,c)=>arcFx(a,s,c),
 preend:()=>({ms:7500,html:`<div class="fx pre"><div class="red"></div><div class="scan"></div><div class="tx"><div class="sub">the gods intervene</div><div class="main" data-t="THE END BEGINS" style="position:relative">THE END BEGINS</div></div></div>`}),
};


/*CVFX-BEGIN  타락 / 마족 전생 연출: 캔버스에 직접 그림 (한 번 재생, 화면에서 사라지면 바로 멈춤) */
function rng32(a){return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const hexRGB=c=>{const n=parseInt(c,16)||0;return[(n>>16)&255,(n>>8)&255,n&255]};
const sm=(a,b,x)=>{x=Math.min(1,Math.max(0,(x-a)/(b-a)));return x*x*(3-2*x)};
function fxCanvas(ms,draw){
 const cv=document.querySelector('canvas.cv');if(!cv)return;
 const x=cv.getContext('2d'),dpr=Math.min(window.devicePixelRatio||1,1.5);let w=0,h=0;
 const fit=()=>{w=cv.clientWidth||innerWidth;h=cv.clientHeight||innerHeight;cv.width=Math.round(w*dpr);cv.height=Math.round(h*dpr);x.setTransform(dpr,0,0,dpr,0,0)};fit();
 const t0=performance.now();
 const loop=now=>{if(!cv.isConnected)return;if((cv.clientWidth||innerWidth)!==w||(cv.clientHeight||innerHeight)!==h)fit();
  const t=(now-t0)/1000;draw(x,w,h,t);if(t*1000<ms)requestAnimationFrame(loop)};
 requestAnimationFrame(loop);
}
/* 마족 전생: 검은 실이 모여 고치가 됨 → 두근두근 → 위에서부터 녹아내리며 안에서 나옴 */
function fxReborn(c){
 const[R,G,B]=hexRGB(c||'60c890'),rnd=rng32(7),N=190,ST=[],DR=[];
 for(let i=0;i<N;i++)ST.push({t0:rnd()*2.7,d:.9+rnd()*.6,a0:rnd()*6.283,turn:(1.1+rnd()*1.5)*(rnd()<.5?-1:1),k:.7+rnd()*.34,yo:(rnd()-.5)*.5,lw:.8+rnd()*1.9,hi:rnd()<.3,md:rnd()*1.35});
 for(let i=0;i<18;i++)DR.push({x:(rnd()-.5)*1.5,y:-.35+rnd()*1.1,d:rnd()*1.2,l:.3+rnd()*.9,w:1.8+rnd()*3.4});
 const BEATS=[3.45,4.15,4.75,5.2,5.55,5.8],TB=6.05;
 fxCanvas(11600,(x,w,h,t)=>{
  const cx=w/2,cy=h*.42,m=Math.min(w,h),rx=Math.min(m*.165,h*.155),ry=rx*1.75,D=Math.hypot(w,h)*.6,u=Math.max(0,t-TB),floor=ry*1.04;
  let beat=0;
  for(let i=0;i<BEATS.length;i++){const q=t-BEATS[i];if(q>-.25)beat+=(.6+i*.14)*(Math.exp(-((q/.07)**2))+.65*Math.exp(-(((q-.17)/.07)**2)))}
  x.fillStyle='#040204';x.fillRect(0,0,w,h);
  const gl=u?.5+.3*sm(0,2,u)+.05*Math.sin(t*4):.3+.3*sm(0,3,t)+beat*.5;
  const g=x.createRadialGradient(cx,cy,0,cx,cy,Math.max(w,h)*.55);
  g.addColorStop(0,`rgba(${R},${G},${B},${Math.min(.9,gl*.6)})`);g.addColorStop(.45,`rgba(${R>>1},${G>>1},${B>>1},${Math.min(.5,gl*.24)})`);g.addColorStop(1,'rgba(0,0,0,0)');
  x.fillStyle=g;x.fillRect(0,0,w,h);
  x.lineCap='round';x.lineJoin='round';
  const sc=1+beat*.06;x.save();x.translate(cx,cy);x.scale(sc,sc);
  // 안에서 나오는 빛의 형체 (녹은 자리부터 드러남)
  if(u){const a=sm(.25,1.9,u),pul=1+.035*Math.sin(t*4.2);x.save();x.translate(0,-ry*.03);x.scale(rx*.62*pul/100,ry*.88*pul/100);
   const fg=x.createRadialGradient(0,0,0,0,0,100);fg.addColorStop(0,`rgba(255,255,255,${a*.95})`);fg.addColorStop(.38,`rgba(${(R+255)>>1},${(G+255)>>1},${(B+255)>>1},${a*.8})`);fg.addColorStop(1,`rgba(${R},${G},${B},0)`);
   x.fillStyle=fg;x.beginPath();x.arc(0,0,100,0,6.283);x.fill();x.restore()}
  // 고치 몸통: 녹는 선 아래만 남음 (윗선은 흘러내리듯 울퉁불퉁)
  let landed=0;for(const s of ST)if(t>s.t0+s.d)landed++;
  const mp=sm(0,1.5,u),yM=-ry*1.05+2.1*ry*mp;
  if(mp<1){x.save();if(u){x.beginPath();x.moveTo(-rx*1.3,ry*1.2);for(let i=0;i<=24;i++){const px=-rx*1.3+rx*2.6*i/24;x.lineTo(px,yM+Math.sin(i*1.7+t*2.2)*ry*.035+Math.abs(Math.sin(i*.9))*ry*.09*Math.min(1,u))}x.lineTo(rx*1.3,ry*1.2);x.closePath();x.clip()}
   x.fillStyle=`rgba(3,2,4,${Math.min(1,landed/N*1.25)*(1-sm(.15,1.3,u))})`;x.beginPath();x.ellipse(0,0,rx*.98,ry*.98,0,0,6.283);x.fill();x.restore()}
  // 바닥에 고이는 웅덩이
  if(u){const e=sm(.3,2.4,u);x.fillStyle='#050307';x.beginPath();x.ellipse(0,floor,rx*(.3+1.35*e),ry*.075*e,0,0,6.283);x.fill();x.strokeStyle=`rgba(${R},${G},${B},${.4*e})`;x.lineWidth=1.2;x.stroke()}
  // 실: 날아와 감김 → 위쪽부터 녹아 바닥으로 흘러내림
  for(const s of ST){const p=(t-s.t0)/s.d;if(p<=0)continue;const done=p>=1,u1=done?1:p,u0=done?.62:Math.max(0,p-.45),ms=u?sm(s.md,s.md+1.1,u):0,ep=ms*ms;
   x.beginPath();for(let j=0;j<=44;j++){const q=u0+(u1-u0)*j/44,e=1-(1-q)**3,a=s.a0+s.turn*6.283*q,rr=1-e;let px=Math.cos(a)*(rx*s.k*e+D*rr),py=Math.sin(a)*(ry*s.k*e+D*rr)+s.yo*ry*e*.3;
    if(ep){px=px*(1+.6*ep)+Math.sin(py*.045+s.a0)*rx*.08*ep;py+=(floor-py)*ep}
    j?x.lineTo(px,py):x.moveTo(px,py)}
   if(!done||s.hi){x.strokeStyle=`rgba(${R},${G},${B},${done?.2:.3})`;x.lineWidth=s.lw+1.5;x.stroke()}
   x.strokeStyle='#060308';x.lineWidth=s.lw;x.stroke()}
  // 흘러내리는 방울
  if(u)for(const d of DR){const q=sm(d.d,d.d+.9,u);if(q<=0)continue;const fade=1-sm(d.d+1.3,d.d+2.1,u);if(fade<=0)continue;const x0=d.x*rx*.55,y0=d.y*ry*.9+ry*.9*sm(d.d+.5,d.d+2,u)*(1-d.y*.5),y1=Math.min(floor,y0+d.l*ry*.7*q);
   x.beginPath();x.moveTo(x0,y0);x.lineTo(x0,y1);x.strokeStyle=`rgba(${R},${G},${B},${.25*fade})`;x.lineWidth=d.w+1.6;x.stroke();x.strokeStyle=`rgba(5,3,7,${fade})`;x.lineWidth=d.w;x.stroke();
   if(y1<floor){x.fillStyle=`rgba(5,3,7,${fade})`;x.beginPath();x.arc(x0,y1,d.w*.95,0,6.283);x.fill()}}
  x.restore();
 });
}
/* 타락: 뱀 같은 검은 마법문자 줄이 감아 올라감 → 조여듦 → 물듦 */
/* 요정 타락 (S004~S009): 우유병에 퐁당(바닥까지 가라앉았다 떠오름) → 뚜껑 → 마구 흔들기 → 뚜껑이 튀고 까맣게 변한 요정이 나옴 */
function fxFairyMilk(c){
 const[R,G,B]=hexRGB(c||'8fd8ff'),col=a=>`rgba(${R},${G},${B},${a})`,rnd=rng32(5);
 const T={fly:.5,drop:1.6,sink:2.0,rise:2.6,up:3.2,cap:3.3,capOn:3.6,sh0:3.8,sh1:5.8,pop:6.2,out:6.25,fade:7.0,rv0:7.4,rv1:9.2,tag:9.25,end:13000};
 const TAG=document.querySelector('.fx.cvx .cvt .tag');if(TAG){TAG.style.opacity='0'}let tagOn=false;   // '-타락-'은 우유가 다 떨어진 뒤에
 const DROP=Array.from({length:14},()=>({a:-Math.PI/2+(rnd()-.5)*2.2,v:120+rnd()*160,r:2+rnd()*4}));
 const BUB=Array.from({length:18},()=>({x:(rnd()-.5)*120,p:rnd(),s:2+rnd()*5}));
 const SB=Array.from({length:10},(_,i)=>({t0:T.sink+i*.07,x:(rnd()-.5)*16,s:2+rnd()*3}));   // 가라앉을 때 뽀글뽀글
 const DRIP=Array.from({length:22},(_,i)=>({x:(rnd()-.5)*30,t0:T.out+.2+i*.13+rnd()*.1}));
 const cl=(v,a,b)=>Math.max(a,Math.min(b,v)),ease=v=>1-Math.pow(1-cl(v,0,1),3),lerp=(a,b,v)=>a+(b-a)*v;
 const back=v=>{v=cl(v,0,1);const k=1.9;return 1+(k+1)*Math.pow(v-1,3)+k*Math.pow(v-1,2)};   // 살짝 넘쳤다 돌아옴
 const bottle=x=>{x.beginPath();x.moveTo(-36,-182);x.lineTo(36,-182);x.lineTo(36,-170);x.lineTo(30,-166);x.lineTo(30,-118);
  x.bezierCurveTo(30,-92,80,-86,80,-48);x.lineTo(80,128);x.quadraticCurveTo(80,152,56,152);x.lineTo(-56,152);x.quadraticCurveTo(-80,152,-80,128);
  x.lineTo(-80,-48);x.bezierCurveTo(-80,-86,-30,-92,-30,-118);x.lineTo(-30,-166);x.lineTo(-36,-170);x.closePath()};
 // 요정 = 다른 타락 연출처럼 빛 덩어리 (동그란 빛, 요정마다 색) · 타락하면 까만 덩어리 + 색 테두리 빛
 // 요정 = 빛 덩어리 (살짝 세로 타원) · 타락하면 까만 덩어리 · coat = 묻은 우유 (1 = 전신 하양, 0 = 다 떨어짐)
 const fairy=(x,px,py,s,rot,t,blk,coat)=>{
  const r=18*s*(1+Math.sin(t*5)*.04);coat=coat||0;
  x.save();x.translate(px,py);x.rotate(rot);x.scale(.62,1);
  x.globalCompositeOperation=blk?'source-over':'lighter';
  if(!blk){
   let g=x.createRadialGradient(0,0,0,0,0,r*3);g.addColorStop(0,col(.55));g.addColorStop(1,col(0));x.fillStyle=g;x.beginPath();x.arc(0,0,r*3,0,6.283);x.fill();
   g=x.createRadialGradient(0,0,0,0,0,r);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.45,col(.95));g.addColorStop(1,col(0));x.fillStyle=g;x.beginPath();x.arc(0,0,r,0,6.283);x.fill();
  }else{
   let g=x.createRadialGradient(0,0,r*.7,0,0,r*2.5);g.addColorStop(0,col(.6*(1-coat)));g.addColorStop(1,col(0));x.fillStyle=g;x.beginPath();x.arc(0,0,r*2.5,0,6.283);x.fill();
   if(coat>0){g=x.createRadialGradient(0,0,r*.7,0,0,r*2.3);g.addColorStop(0,`rgba(255,255,250,${.45*coat})`);g.addColorStop(1,'rgba(255,255,250,0)');x.fillStyle=g;x.beginPath();x.arc(0,0,r*2.3,0,6.283);x.fill()}
   g=x.createRadialGradient(0,0,0,0,0,r*1.05);g.addColorStop(0,'rgba(4,2,6,1)');g.addColorStop(.8,'rgba(10,6,14,1)');g.addColorStop(1,'rgba(10,6,14,0)');x.fillStyle=g;x.beginPath();x.arc(0,0,r*1.05,0,6.283);x.fill();
   x.strokeStyle=col(.9*(1-coat));x.lineWidth=Math.max(1,r*.08);x.beginPath();x.arc(0,0,r*.9,0,6.283);x.stroke();
   if(coat>0){   // 우유막: 위에서부터 흘러내려 까만 몸이 드러남 (아래로 늘어진 물방울 자국)
    x.save();x.beginPath();x.arc(0,0,r*1.06,0,6.283);x.clip();
    const ly=lerp(r*1.15,-r*1.15,coat);x.beginPath();x.moveTo(-r*1.3,r*1.3);x.lineTo(-r*1.3,ly);
    for(let k=-40;k<=40;k++){const xx=k*r/30,amp=r*.16*Math.min(1,(1-coat)*3)*Math.min(1,coat*4);x.lineTo(xx,ly+Math.sin(xx/r*9+t*1.5)*amp+Math.sin(xx/r*4-1)*amp*.6)}   // 물결처럼 둥근 우유 가장자리
    x.lineTo(r*1.3,ly);x.lineTo(r*1.3,r*1.3);x.closePath();
    const mg=x.createLinearGradient(-r,-r,r,r);mg.addColorStop(0,'#ffffff');mg.addColorStop(1,'#efe9dc');x.fillStyle=mg;x.fill();
    x.fillStyle='rgba(255,255,255,.8)';x.beginPath();x.ellipse(-r*.4,Math.max(ly,-r*.6)+r*.25,r*.18,r*.3,0,0,6.283);x.fill();x.restore()}
  }
  x.restore()};
 const pop=(x,txt,px,py,sz,al,rot)=>{if(al<=0)return;x.save();x.translate(px,py);x.rotate(rot||0);x.globalAlpha=al;x.font=`900 ${sz}px 'Galmuri11','Noto Sans KR',sans-serif`;x.textAlign='center';
  x.lineWidth=sz*.16;x.strokeStyle='#1a0a14';x.strokeText(txt,0,0);x.fillStyle='#fff6e8';x.fillText(txt,0,0);x.restore()};
 const ring=(x,px,py,q,u)=>{if(q<0||q>1)return;x.strokeStyle=`rgba(255,255,255,${.8*(1-q)})`;x.lineWidth=2*u;x.beginPath();x.ellipse(px,py,(10+q*50)*u,(3+q*8)*u,0,0,6.283);x.stroke()};
 fxCanvas(T.end,(x,w,h,t)=>{
  x.clearRect(0,0,w,h);const u=Math.min(w,h)/640,cx=w/2,cy=h*.5;
  const gl=x.createRadialGradient(cx,cy,0,cx,cy,Math.max(w,h)*.6);gl.addColorStop(0,col(.16));gl.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=gl;x.fillRect(0,0,w,h);
  const sh=t>T.sh0&&t<T.sh1?Math.sin(Math.PI*cl((t-T.sh0)/(T.sh1-T.sh0),0,1)):0,wob=t>T.sh1&&t<T.sh1+.9?Math.exp(-(t-T.sh1)*5)*Math.sin((t-T.sh1)*30):0;
  const rot=sh*Math.sin(t*19)*.5+wob*.15,dx=sh*Math.sin(t*13)*70*u,dy=sh*Math.cos(t*23)*22*u;
  const inS=ease(t/.6),by=cy+60*u+(1-inS)*-40*u,lv=0;
  // 병 속 요정 높이 (우유 표면 = 0, 바닥 쪽이 +)
  let fy=null;
  if(t>=T.sink&&t<T.rise)fy=lerp(-6,118,ease((t-T.sink)/(T.rise-T.sink)));   // 바닥까지 쑥
  else if(t>=T.rise&&t<T.up)fy=lerp(118,4,back((t-T.rise)/(T.up-T.rise)));   // 퐁 하고 떠오름
  else if(t>=T.up&&t<T.out)fy=4+Math.sin((t-T.up)*4)*3;
  x.save();x.globalAlpha=cl(t/.4,0,1)*(1-cl((t-T.fade)/.5,0,1));x.translate(cx+dx,by+dy);x.rotate(rot);x.scale(u*(.9+.1*inS),u*(.9+.1*inS));
  x.save();bottle(x);x.clip();
  x.fillStyle='rgba(190,220,255,.10)';x.fillRect(-90,-190,180,350);
  if(fy!==null){const tumb=sh>0;fairy(x,tumb?Math.sin(t*11)*45:Math.sin(t*2)*6,tumb?30+Math.cos(t*9)*60:fy,1.35,tumb?t*14:Math.sin(t*3)*.2+(t<T.up?(t-T.sink)*2:0),t,false)}
  const ang=-rot*.9+sh*Math.sin(t*17)*.25,wv=Math.sin(t*6)*3+(t>T.sink&&t<T.sink+.6?Math.sin((t-T.sink)*30)*6*(1-(t-T.sink)/.6):0);
  x.save();x.rotate(ang);x.beginPath();x.moveTo(-200,lv+wv);
  for(let i=-200;i<=200;i+=10)x.lineTo(i,lv+Math.sin(i*.05+t*(6+sh*20))*(2+sh*8)+wv);
  x.lineTo(200,400);x.lineTo(-200,400);x.closePath();x.fillStyle='rgba(255,253,245,.82)';x.fill();
  x.strokeStyle='rgba(255,255,255,.95)';x.lineWidth=3;x.stroke();x.restore();
  for(const b of SB){const k=t-b.t0;if(k<0||k>1)continue;const y0=lerp(-6,118,ease((b.t0-T.sink)/(T.rise-T.sink)));x.beginPath();x.arc(b.x+Math.sin(k*9)*3,y0-k*(y0+4)-6,b.s,0,6.283);x.strokeStyle=`rgba(255,255,255,${.9*(1-k)})`;x.lineWidth=1.5;x.stroke()}
  ring(x,0,lv,(t-T.sink)/.6,1);ring(x,0,lv,(t-T.sink-.18)/.6,1);ring(x,0,lv,(t-T.up+.1)/.6,1);
  if(sh>0)for(const b of BUB){const p=(b.p+t*.9)%1;x.beginPath();x.arc(b.x*(1-p*.3),140-p*150,b.s,0,6.283);x.strokeStyle='rgba(255,255,255,.7)';x.lineWidth=1.5;x.stroke()}
  x.restore();
  bottle(x);x.shadowColor=col(.8);x.shadowBlur=12;x.lineWidth=2.5;x.strokeStyle='rgba(235,245,255,.85)';x.stroke();x.shadowBlur=0;
  x.fillStyle='rgba(255,255,255,.28)';x.beginPath();x.roundRect(-66,-40,12,150,6);x.fill();x.beginPath();x.roundRect(-24,-160,6,36,3);x.fill();
  x.font="900 18px 'Galmuri11','Noto Sans KR',sans-serif";x.textAlign='center';x.fillStyle='rgba(120,160,200,.55)';x.fillText('MILK',0,90);
  if(t>T.cap){let cyy=t<T.capOn?lerp(-320,-184,ease((t-T.cap)/(T.capOn-T.cap))):-184,cr=0,ca=1;
   if(t>T.pop){const q=t-T.pop;cyy=-184-q*900+q*q*900;cr=q*14;ca=cl(1-(q-.6)/.4,0,1)}
   x.save();x.translate(0,cyy);x.rotate(cr);x.globalAlpha*=ca;x.fillStyle='#c33a3a';x.strokeStyle='#5a1414';x.lineWidth=3;
   x.beginPath();x.roundRect(-40,-14,80,20,6);x.fill();x.stroke();x.fillStyle='rgba(255,255,255,.35)';x.fillRect(-32,-10,40,4);x.restore()}
  x.restore();
  const T2=(px,py)=>{const c2=Math.cos(rot),s2=Math.sin(rot);return[cx+dx+(px*c2-py*s2)*u,by+dy+(px*s2+py*c2)*u]};
  if(t>T.fly&&t<T.sink){let px,py,sc=1.8;
   if(t<T.drop){const q=ease((t-T.fly)/(T.drop-T.fly));px=lerp(-w*.38,0,q);py=lerp(-h*.3,-250*u,q)-Math.sin(q*Math.PI)*60*u}
   else{const q=(t-T.drop)/(T.sink-T.drop);px=0;py=lerp(-250,-10,q*q)*u;sc=1.8-q*.45}
   fairy(x,cx+px,by+py,u*sc,Math.sin(t*5)*.2,t,false);
   for(let i=1;i<8;i++){const q=t-i*.05;if(q<T.fly)break;const e=ease((q-T.fly)/(T.drop-T.fly));x.fillStyle=col(.6-i*.07);x.beginPath();x.arc(cx+lerp(-w*.38,0,e)+Math.sin(i*7)*8,by+lerp(-h*.3,-250*u,e)+i*4,3*u,0,6.283);x.fill()}}
  if(t>T.sink&&t<T.sink+.6)for(const d of DROP){const q=t-T.sink,[ox,oy]=T2(0,-170);x.fillStyle=`rgba(255,253,245,${1-q/.6})`;x.beginPath();x.arc(ox+Math.cos(d.a)*d.v*q*u,oy+(Math.sin(d.a)*d.v*q+300*q*q)*u,d.r*u,0,6.283);x.fill()}
  if(t>T.sink&&t<T.sink+.6){const[ox,oy]=T2(60,-150);pop(x,'퐁당!',ox+24*u,oy,34*u,1-cl((t-T.sink-.4)/.2,0,1),-.15)}
  if(t>T.up-.15&&t<T.up+.4){const[ox,oy]=T2(-60,-110);pop(x,'뽀글',ox-20*u,oy,28*u,1-cl((t-T.up-.2)/.2,0,1),.1)}
  if(t>T.capOn-.05&&t<T.capOn+.4){const[ox,oy]=T2(-70,-200);pop(x,'뽁!',ox,oy,40*u,1-cl((t-T.capOn-.25)/.15,0,1),.1)}
  if(sh>.15){pop(x,'쉐킷',cx-170*u+Math.sin(t*20)*6,cy-120*u,50*u,sh,-.2);pop(x,'쉐킷!',cx+180*u+Math.cos(t*20)*6,cy+40*u,50*u,sh,.18);
   x.strokeStyle=`rgba(255,255,255,${.5*sh})`;x.lineWidth=3*u;for(const sd of[-1,1])for(let i=0;i<3;i++){const yy=cy+(i*50-40)*u,xx=cx+sd*(140+Math.abs(Math.sin(t*19))*30)*u;x.beginPath();x.moveTo(xx,yy);x.lineTo(xx+sd*40*u,yy);x.stroke()}}
  if(t>T.pop&&t<T.pop+.5){const[ox,oy]=T2(50,-210);pop(x,'뻥!',ox+30*u,oy,52*u,1-cl((t-T.pop-.35)/.15,0,1),.12)}
  if(t>=T.out){const q=ease((t-T.out)/.55),q2=ease((t-T.fade)/.7),hx=cx+Math.sin(t*1.7)*12*u,hy=lerp(lerp(by-170*u,cy-200*u,q),cy-30*u,q2)+Math.sin(t*2.4)*8*u;
      const cv0=cl((t-T.rv0)/(T.rv1-T.rv0),0,1),coat=1-cv0*cv0*(3-2*cv0);   // 천천히 흘러내림
   fairy(x,hx,hy,u*lerp(1.6,2.6,q)*lerp(1,1.5,q2),Math.sin(t*2)*.1,t,true,coat);
   if(t>=T.tag&&t<T.tag+.5){const k=(t-T.tag)/.5;x.strokeStyle=col(.9*(1-k));x.lineWidth=4*u;x.beginPath();x.ellipse(hx,hy,(40+k*240)*u*.62,(40+k*240)*u,0,0,6.283);x.stroke();x.fillStyle=col(.25*(1-k));x.fillRect(0,0,w,h)}   // 다 드러나는 순간 번쩍
   if(t>=T.tag&&!tagOn&&TAG){tagOn=true;TAG.textContent='타락';TAG.style.cssText='font:900 40px "Noto Serif KR",serif;letter-spacing:16px;color:#fff;text-shadow:0 0 12px var(--c),0 0 30px var(--c),0 0 60px var(--c);margin-bottom:18px;opacity:1';
    TAG.animate([{transform:'scale(2.6)',opacity:0,filter:'blur(8px)'},{transform:'scale(.9)',opacity:1,filter:'blur(0)',offset:.55},{transform:'scale(1.05)',offset:.8},{transform:'scale(1)',opacity:1}],{duration:700,easing:'ease-out',fill:'forwards'})}
   for(const d of DRIP){const k=t-d.t0;if(k<0||k>.9||d.t0>T.rv1)continue;x.fillStyle=`rgba(255,253,245,${1-k/.9})`;x.beginPath();x.ellipse(hx+d.x*u,hy+(20+k*k*420)*u,2.5*u,4*u,0,0,6.283);x.fill()}
   if(t>T.tag){const q3=ease((t-T.tag)/.8);x.strokeStyle=col(.55*q3);x.lineWidth=1.5*u;x.beginPath();x.arc(hx,hy,lerp(40,110,q3)*u,0,6.283);x.stroke();x.strokeStyle=col(.25*q3);x.beginPath();x.arc(hx,hy,lerp(50,124,q3)*u,0,6.283);x.stroke()}}   // 다른 타락처럼 둥근 테
 })}
function fxCorrupt(c){
 const[R,G,B]=hexRGB(c||'c490e8'),rnd=rng32(11),GL=[],M=44,SMAX=50,TC=5.75;
 for(let i=0;i<16;i++){const segs=[];let p=[(rnd()*3|0)-1,(rnd()*3|0)-1];for(let j=0;j<5;j++){const q=[(rnd()*3|0)-1,(rnd()*3|0)-1];if(q[0]!==p[0]||q[1]!==p[1])segs.push([p,q]);p=rnd()<.65?q:[(rnd()*3|0)-1,(rnd()*3|0)-1]}if(!segs.length)segs.push([[-1,-1],[1,1]]);GL.push(segs)}
 const CH=[0,1,2].map(i=>({ph:i*2.094,d:i*.38,g:Array.from({length:M},()=>rnd()*16|0)})),RING=Array.from({length:30},()=>rnd()*16|0);
 const glyph=(x,gi,px,py,sz,rot,al,bright)=>{if(al<=0)return;x.save();x.translate(px,py);x.rotate(rot);x.scale(sz,sz*1.25);x.beginPath();for(const[a,b]of GL[gi]){x.moveTo(a[0],a[1]);x.lineTo(b[0],b[1])}
  x.lineWidth=.8;x.strokeStyle=`rgba(${R},${G},${B},${al*(bright?.95:.32)})`;x.stroke();x.lineWidth=.36;x.strokeStyle=`rgba(6,2,10,${al})`;x.stroke();x.restore()};
 fxCanvas(9000,(x,w,h,t)=>{
  const cx=w/2,cy=h*.4,H=Math.min(h*.66,Math.min(w,h)*1.05,760),yb=cy+H/2,Rb=H*.2;
  const cor=sm(.8,5.2,t),sq=sm(4.9,TC,t),af=t>TC?t-TC:0;
  x.fillStyle='#040206';x.fillRect(0,0,w,h);x.lineCap='round';x.lineJoin='round';
  const bg=x.createRadialGradient(cx,cy,0,cx,cy,Math.max(w,h)*.6);
  bg.addColorStop(0,`rgba(${R},${G},${B},${.1+cor*.14+(af?Math.max(0,.45-af*.3):0)})`);bg.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=bg;x.fillRect(0,0,w,h);
  const R1=Rb*(1-.34*cor-.34*sq)*(af?Math.max(.15,1-af*1.6):1),fade=af?Math.max(0,1-af/.7):1,pts=[];
  CH.forEach(ch=>{const head=Math.min(Math.max(0,t-ch.d)*10.5,SMAX);
   for(let i=0;i<M;i++){const s=head-i;if(s<0)continue;const th=s*.42+ch.ph+t*.55,z=Math.sin(th),rad=R1*(.72+.28*Math.sin(s/SMAX*3.1416))+Math.sin(s*.9-t*5)*H*.012;
    pts.push({z,px:cx+Math.cos(th)*rad,py:yb-s/SMAX*H+z*H*.018,sz:H*.0125*(1+.3*z)*(i?1:1.5),rot:-Math.cos(th)*.8,g:ch.g[i],b:!i||Math.sin(s*.35-t*4)>.82})}});
  for(const p of pts)if(p.z<0)glyph(x,p.g,p.px,p.py,p.sz,p.rot,.42*fade,p.b);
  // 가운데 형체: 옅은 빛 → 아래에서부터 검게 물듦
  const body=(col,a0,a1)=>{x.save();x.translate(cx,cy);x.scale(H*.105/100,H*.5/100);const gd=x.createRadialGradient(0,0,0,0,0,100);gd.addColorStop(0,`rgba(${col},${a0})`);gd.addColorStop(.55,`rgba(${col},${a1})`);gd.addColorStop(1,`rgba(${col},0)`);x.fillStyle=gd;x.beginPath();x.arc(0,0,100,0,6.283);x.fill();x.restore()};
  body('236,228,255',.95,.5);
  for(let k=0;k<8;k++){x.save();x.beginPath();x.rect(0,yb-cor*H*1.12+(k-4)*H*.03,w,h);x.clip();body('14,4,24',.34,.3);x.restore()}
  if(af){x.save();x.translate(cx,cy);x.scale(H*.075/100,H*.43/100);x.beginPath();x.arc(0,0,100,0,6.283);x.restore();x.strokeStyle=`rgba(${R},${G},${B},${Math.min(.7,af*1.2)*(.75+.25*Math.sin(t*5))})`;x.lineWidth=1.6;x.shadowColor=`rgb(${R},${G},${B})`;x.shadowBlur=18;x.stroke();x.shadowBlur=0}
  for(const p of pts)if(p.z>=0)glyph(x,p.g,p.px,p.py,p.sz,p.rot,fade,p.b);
  if(af){
   const rr=H*.36*(1-Math.exp(-af*4.5)),al=Math.min(1,af*3)*Math.max(0,1-Math.max(0,af-2.4)/.8);
   for(const k of[1,.86]){x.strokeStyle=`rgba(${R},${G},${B},${al*.55})`;x.lineWidth=1.2;x.beginPath();x.ellipse(cx,cy,rr*k,rr*k,0,0,6.283);x.stroke()}
   RING.forEach((gi,i)=>{const a=i/30*6.283+t*.35;glyph(x,gi,cx+Math.cos(a)*rr*.93,cy+Math.sin(a)*rr*.93,H*.0115,a+1.571,al,i%5===0)});
   if(af<1.2){x.strokeStyle=`rgba(${R>>1},${G>>2},${B>>1},${(1-af/1.2)*.9})`;x.lineWidth=5*(1-af/1.2)+1;x.beginPath();x.ellipse(cx,cy,af*Math.max(w,h)*.6,af*Math.max(w,h)*.6,0,0,6.283);x.stroke()}
   if(af<.4){x.fillStyle=`rgba(${Math.min(255,R+40)},${Math.min(255,G+40)},${Math.min(255,B+40)},${(1-af/.4)*.7})`;x.fillRect(0,0,w,h)}
  }
 });
}
/* 악마 소환: 육망성이 그려지고 → 불기둥(원통) → 악마 등장 */
function fxSummon(c){
 const[R,G,B]=hexRGB(c||'ff5a28'),rnd=rng32(31),P=[],T={draw:.3,run:2.9,fire:3.6,rise:5.4,boom:6.7};
 const GL=[];for(let i=0;i<16;i++){const segs=[];let p=[(rnd()*3|0)-1,(rnd()*3|0)-1];for(let j=0;j<5;j++){const q=[(rnd()*3|0)-1,(rnd()*3|0)-1];if(q[0]!==p[0]||q[1]!==p[1])segs.push([p,q]);p=rnd()<.65?q:[(rnd()*3|0)-1,(rnd()*3|0)-1]}if(!segs.length)segs.push([[-1,-1],[1,1]]);GL.push(segs)}
 const RUNE=Array.from({length:36},()=>rnd()*16|0),HX=[0,1,2].map(i=>({ph:i*2.094,d:i*.3,g:Array.from({length:40},()=>rnd()*16|0)}));
 // 불꽃 스프라이트 (흰 → 노랑 → 주황 → 빨강)
 const SPR=[[255,240,200],[255,190,90],[255,110,40],[200,30,15]].map(col=>{const s=document.createElement('canvas');s.width=s.height=64;const g=s.getContext('2d'),gd=g.createRadialGradient(32,32,0,32,32,32);
  gd.addColorStop(0,`rgba(${col},1)`);gd.addColorStop(.4,`rgba(${col},.55)`);gd.addColorStop(1,`rgba(${col},0)`);g.fillStyle=gd;g.fillRect(0,0,64,64);return s});
 // 육망성 경로 (단위원 위 좌표): 외원 → 내원 → 삼각형 2개 → 안쪽 원
 const star=a=>[Math.cos(a-1.5708),Math.sin(a-1.5708)];
 const TRI=[[0,2.094,4.189],[1.047,3.142,5.236]].map(tr=>tr.map(a=>star(a)));
 const LINES=[];TRI.forEach(tr=>{for(let i=0;i<3;i++)LINES.push([tr[i],tr[(i+1)%3]])});
 fxCanvas(10000,(x,w,h,t)=>{
  const cx=w/2,gy=h*.7,RX=Math.min(w*.4,h*.5,420),RY=RX*.34,PH=Math.min(h*.62,RX*1.7);
  const rot=t>T.run?Math.pow(t-T.run,1.6)*.35:0,fire=sm(T.fire,T.fire+.35,t),af=t>T.boom?t-T.boom:0,end=af?Math.max(0,1-af/1.1):1;
  const P2=(u,v,s)=>{s=s||1;const a=rot,ux=u*Math.cos(a)-v*Math.sin(a),vy=u*Math.sin(a)+v*Math.cos(a);return[cx+ux*RX*s,gy+vy*RY*s]};
  x.fillStyle='#050203';x.fillRect(0,0,w,h);x.lineCap='round';x.lineJoin='round';
  // 바닥 빛
  const gl=.15+sm(T.draw,T.run,t)*.25+fire*.4+(af?Math.max(0,.6-af*.5):0);
  x.save();x.translate(cx,gy);x.scale(1,RY/RX);const bg=x.createRadialGradient(0,0,0,0,0,RX*1.5);bg.addColorStop(0,`rgba(${R},${G},${B},${gl})`);bg.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=bg;x.beginPath();x.arc(0,0,RX*1.5,0,6.283);x.fill();x.restore();
  const sky=x.createRadialGradient(cx,gy-PH*.5,0,cx,gy-PH*.5,Math.max(w,h)*.7);sky.addColorStop(0,`rgba(${R},${G>>1},${B>>1},${fire*.22*end})`);sky.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=sky;x.fillRect(0,0,w,h);
  // ---- 마법진 ----
  const pulse=t>T.run?.75+.25*Math.sin(t*9):1,ink=Math.max(.25,end)*(af?1:1);
  let pen=null;
  const stroke=(pts,k)=>{if(k<=0)return;const n=pts.length-1,m=Math.max(1,Math.ceil(n*k));
   x.beginPath();x.moveTo(...pts[0]);for(let i=1;i<=m;i++){const f=Math.min(1,(n*k-(i-1)));const a=pts[i-1],b=pts[i];x.lineTo(a[0]+(b[0]-a[0])*Math.min(1,f),a[1]+(b[1]-a[1])*Math.min(1,f))}
   if(k<1){const i=Math.min(n,Math.floor(n*k)),f=n*k-i,a=pts[i],b=pts[Math.min(n,i+1)];pen=[a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f]}
   x.stroke()};
  const circ=(s,k,a0)=>{const pts=[];for(let i=0;i<=96;i++){const a=(a0||0)+i/96*6.283;pts.push(P2(Math.cos(a),Math.sin(a),s))}stroke(pts,k)};
  const line=(a,b,s,k)=>{const pts=[];for(let i=0;i<=16;i++){const f=i/16;pts.push(P2((a[0]+(b[0]-a[0])*f)*s,(a[1]+(b[1]-a[1])*f)*s))}stroke(pts,k)};
  const D=t-T.draw,seg=(a,b)=>Math.min(1,Math.max(0,(D-a)/(b-a)));
  const drawCircle=()=>{
   circ(1,seg(0,.7),-1.5708);circ(.9,seg(.55,1.05),1.5708);
   LINES.forEach((L,i)=>line(L[0],L[1],.9,seg(1.05+i*.2,1.25+i*.2)));
   circ(.45,seg(2.25,2.55),-1.5708);
  };
  for(const pass of[0,1]){
   x.strokeStyle=pass?`rgba(255,${200+40*pulse|0},${150+60*pulse|0},${.95*ink})`:`rgba(${R},${G},${B},${.85*ink*pulse})`;
   x.lineWidth=pass?1.4:4.5;x.shadowColor=`rgb(${R},${G},${B})`;x.shadowBlur=pass?6:22;pen=null;drawCircle();
  }
  x.shadowBlur=0;
  // 룬 (두 원 사이)
  const ra=sm(T.draw+2.3,T.draw+2.7,t)*ink;
  if(ra>0)RUNE.forEach((gi,i)=>{const a=i/36*6.283,[px,py]=P2(Math.cos(a)*.95,Math.sin(a)*.95);x.save();x.translate(px,py);x.scale(RX*.022,RY*.022*1.3);x.beginPath();for(const[p,q]of GL[gi]){x.moveTo(p[0],p[1]);x.lineTo(q[0],q[1])}x.lineWidth=.22;x.strokeStyle=`rgba(255,${180+60*pulse|0},120,${ra})`;x.stroke();x.restore()});
  // 펜 불똥
  if(pen&&t<T.run){x.globalCompositeOperation='lighter';x.drawImage(SPR[0],pen[0]-14,pen[1]-14,28,28);
   if(rnd()<.7)P.push({x:pen[0],y:pen[1],vx:(rnd()-.5)*90,vy:-30-rnd()*70,b:t,l:.35+rnd()*.35,r:2.5+rnd()*3,k:1});x.globalCompositeOperation='source-over'}
  // ---- 불기둥 (원통) ----
  if(t>=T.fire&&t<T.boom+.5){const n=af?0:Math.round(12*fire+4);
   for(let i=0;i<n;i++){const a=rnd()*6.283,rr=Math.pow(rnd(),.35)*.95;const[px,py]=P2(Math.cos(a)*rr,Math.sin(a)*rr);
    P.push({x:px,y:py,up:PH*(.45+rnd()*.75)*(rr>.7?1:.7),b:t,l:.8+rnd()*.6,r:RX*(.04+rnd()*.05),k:2})}}
  // 터질 때 바깥으로
  if(af&&af<.06)for(let i=0;i<50;i++){const a=rnd()*6.283,v=RX*(.8+rnd()*1.6),hy=rnd();P.push({x:cx+Math.cos(a)*RX*.5*rnd(),y:gy-PH*hy*.8,vx:Math.cos(a)*v,vy:Math.sin(a)*v*.4-PH*.2*rnd(),b:t,l:.5+rnd()*.6,r:RX*(.03+rnd()*.04),k:3})}
  // 원통 벽 + 나선 룬 (지금 타락 연출처럼)
  if(fire>0&&end>0){const H1=PH*fire;
   const wall=x.createLinearGradient(cx-RX,0,cx+RX,0);const wa=.28*end;wall.addColorStop(0,'rgba(0,0,0,0)');wall.addColorStop(.08,`rgba(${R},${G},${B},${wa})`);wall.addColorStop(.25,`rgba(${R},${G>>1},${B>>1},${wa*.35})`);wall.addColorStop(.75,`rgba(${R},${G>>1},${B>>1},${wa*.35})`);wall.addColorStop(.92,`rgba(${R},${G},${B},${wa})`);wall.addColorStop(1,'rgba(0,0,0,0)');
   x.globalCompositeOperation='lighter';x.fillStyle=wall;for(let k=0;k<14;k++){x.globalAlpha=Math.pow(1-k/14,1.5);x.fillRect(cx-RX,gy-H1*(k+1)/14,RX*2,H1/14+1)}x.globalAlpha=1;x.globalCompositeOperation='source-over';
   HX.forEach(ch=>{for(let i=0;i<40;i++){const s=((t-T.fire-ch.d)*14-i);if(s<0||s>40)continue;const th=s*.4+ch.ph+t*.8,z=Math.sin(th),px=cx+Math.cos(th)*RX*.97,py=gy-s/40*PH*fire+z*RY;
    x.save();x.translate(px,py);x.rotate(-Math.cos(th)*.6);x.scale(RX*.03,RX*.038);x.beginPath();for(const[p,q]of GL[ch.g[i]]){x.moveTo(p[0],p[1]);x.lineTo(q[0],q[1])}
    x.lineWidth=.32;x.strokeStyle=`rgba(255,${z>0?190:120},${z>0?120:70},${(z>0?.85:.3)*end*(1-s/40*.6)})`;x.stroke();x.restore()}});
  }
  // ---- 불꽃 입자 ----
  x.globalCompositeOperation='lighter';
  for(let i=P.length-1;i>=0;i--){const p=P[i],a=(t-p.b)/p.l;if(a>=1){P.splice(i,1);continue}
   let px,py,r,al,si;
   if(p.k===2){const e=1-Math.pow(1-a,1.6);px=p.x+(cx-p.x)*e*.3+Math.sin(t*7+p.b*13)*RX*.02;py=p.y-p.up*e;r=p.r*(1+a*.6)*(1-a*.5);al=(1-a)*.5;si=Math.min(3,Math.floor(a*3.2+.6))}
   else{px=p.x+p.vx*a*p.l;py=p.y+p.vy*a*p.l+a*a*40;r=p.r*(1-a*.4);al=(1-a)*(p.k===3?.6:.9);si=Math.min(3,Math.floor(a*4+(p.k===3?1:0)))}
   x.globalAlpha=al;x.drawImage(SPR[si],px-r*1.6,py-r*1.6,r*3.2,r*3.2)}
  x.globalAlpha=1;x.globalCompositeOperation='source-over';
  // ---- 악마의 형체 (불 속에서 드러남) ----
  const fig=sm(T.rise,T.boom,t),fy=gy-PH*.42,fH=PH*.62;
  if(fig>0){x.save();x.translate(cx,fy);
   const body=(col,a0,s)=>{x.save();x.scale(fH*.19*s/100,fH*.5*s/100);const gd=x.createRadialGradient(0,0,0,0,0,100);gd.addColorStop(0,`rgba(${col},${a0})`);gd.addColorStop(.6,`rgba(${col},${a0*.6})`);gd.addColorStop(1,`rgba(${col},0)`);x.fillStyle=gd;x.beginPath();x.arc(0,0,100,0,6.283);x.fill();x.restore()};
   x.globalCompositeOperation='lighter';const au=fig*(af?.75+.25*Math.sin(t*4):1);
   x.save();x.scale(fH*.42/100,fH*.7/100);const ag=x.createRadialGradient(0,0,0,0,0,100);ag.addColorStop(0,`rgba(${R},${G>>1},${B>>1},${.55*au})`);ag.addColorStop(.5,`rgba(${R},${G>>2},${B>>2},${.25*au})`);ag.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=ag;x.beginPath();x.arc(0,0,100,0,6.283);x.fill();x.restore();
   x.globalCompositeOperation='source-over';
   body('8,1,4',.97*fig,1);body('8,1,4',.8*fig,.8);
   // 뿔
   x.fillStyle=`rgba(10,2,6,${fig*.95})`;for(const sg of[-1,1]){x.beginPath();x.moveTo(sg*fH*.035,-fH*.36);x.quadraticCurveTo(sg*fH*.12,-fH*.42,sg*fH*.1,-fH*.52);x.quadraticCurveTo(sg*fH*.08,-fH*.42,sg*fH*.015,-fH*.37);x.fill()}
   // 눈
   const eo=sm(T.boom-.5,T.boom-.2,t);if(eo>0){x.globalCompositeOperation='lighter';for(const sg of[-1,1]){const ex=sg*fH*.028,ey=-fH*.3;x.drawImage(SPR[2],ex-fH*.03,ey-fH*.015,fH*.06,fH*.03);x.fillStyle=`rgba(255,230,180,${eo})`;x.beginPath();x.ellipse(ex,ey,fH*.012,fH*.004*eo+.5,0,0,6.283);x.fill()}x.globalCompositeOperation='source-over'}
   x.restore()}
  // 섬광 · 충격파
  if(af){if(af<.35){x.fillStyle=`rgba(255,200,150,${(1-af/.35)*.5})`;x.fillRect(0,0,w,h)}
   if(af<1){const rr=af*Math.max(w,h)*.7;x.strokeStyle=`rgba(${R},${G},${B},${(1-af)*.8})`;x.lineWidth=6*(1-af)+1;x.beginPath();x.ellipse(cx,gy,rr,rr*.34,0,0,6.283);x.stroke()}}
  if(t>=T.fire&&t<T.fire+.3){x.fillStyle=`rgba(255,160,90,${(1-(t-T.fire)/.3)*.45})`;x.fillRect(0,0,w,h)}
 });
}
/* 라이벌 타락 3종 (오우거 · 블라이트 · 뱀파이어): 가운데 빛 덩어리(타락 연출과 같은 모양) 위에 그림 */
const ORB={rx:.105,ry:.5};
function orbDraw(x,cx,cy,H,s,rgb,a0){
 x.save();x.translate(cx,cy);x.scale(H*ORB.rx*s/100,H*ORB.ry*s/100);
 const g=x.createRadialGradient(0,0,0,0,0,100);g.addColorStop(0,`rgba(${rgb},${a0})`);g.addColorStop(.55,`rgba(${rgb},${a0*.5})`);g.addColorStop(1,`rgba(${rgb},0)`);
 x.fillStyle=g;x.beginPath();x.arc(0,0,100,0,6.283);x.fill();x.restore();
}
const orbW=y=>ORB.rx*.62*Math.sqrt(Math.max(0,1-Math.pow(y/(ORB.ry*.8),2)));   // 높이 y에서 빛 덩어리의 반폭 (H 기준)
function figPt(rnd){const y=(rnd()*2-1)*ORB.ry*.7;return[(rnd()*2-1)*orbW(y),y]}
const lerp=(a,b,k)=>a+(b-a)*k,mix=(p,q,k)=>p.map((v,i)=>Math.round(lerp(v,q[i],k)));
/* 오우거: 몸이 불타오르며 커지고 붉게 변함 */
function fxOgre(){
 const rnd=rng32(23),P=[],TB=5.8,BE=[2.4,3.3,4.1,4.7,5.2,5.55];
 fxCanvas(9000,(x,w,h,t)=>{
  const cx=w/2,cy=h*.43,H=Math.min(h*.5,Math.min(w,h)*.8,560),heat=sm(.7,5.6,t),af=t>TB?t-TB:0;
  let beat=0;for(const b of BE)if(t>b-.05)beat=Math.max(beat,Math.exp(-(t-b)*7));
  const s=1+.4*heat+.05*beat,sh=t<TB?heat*(2+beat*7):Math.max(0,8-af*14);
  const ox=(rnd()-.5)*sh,oy=(rnd()-.5)*sh;
  x.fillStyle='#070203';x.fillRect(0,0,w,h);
  const bg=x.createRadialGradient(cx,cy,0,cx,cy,Math.max(w,h)*.6);bg.addColorStop(0,`rgba(220,50,20,${.08+heat*.3+beat*.12})`);bg.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=bg;x.fillRect(0,0,w,h);
  if(t<TB+.6)for(let i=0;i<2+heat*16;i++){const p=figPt(rnd);P.push({x:p[0],y:p[1],b:t,l:.5+rnd()*.8,v:.18+rnd()*.32,d:(rnd()-.5)*.08,r:.02+rnd()*.035})}
  const X=cx+ox,Y=cy+oy;
  // 불꽃(뒤)
  x.globalCompositeOperation='lighter';
  for(let i=P.length-1;i>=0;i--){const p=P[i],a=(t-p.b)/p.l;if(a>=1){P.splice(i,1);continue}
   const px=X+(p.x+p.d*a)*H*s,py=Y+p.y*H*s-a*p.v*H,r=p.r*H*(1-a*.6)*(.8+heat*.6);
   const c=a<.3?mix([255,230,140],[255,120,40],a/.3):mix([255,120,40],[150,10,5],(a-.3)/.7);
   const g=x.createRadialGradient(px,py,0,px,py,r);g.addColorStop(0,`rgba(${c},${(1-a)*.85})`);g.addColorStop(1,`rgba(${c},0)`);x.fillStyle=g;x.beginPath();x.arc(px,py,r,0,6.283);x.fill()}
  x.globalCompositeOperation='source-over';
  // 몸: 옅은 빛 → 붉은 거구
  const col=mix([236,228,255],[220,36,22],heat);
  orbDraw(x,X,Y,H,s*(1+beat*.06),col.join(','),.95);
  if(heat>.2){x.save();x.globalCompositeOperation='lighter';orbDraw(x,X,Y,H,s*.7,'255,170,70',(heat-.2)*.55*(.6+.4*Math.sin(t*9))+beat*.3);x.restore()}
  if(af){const rr=af*Math.max(w,h)*.7;x.strokeStyle=`rgba(255,80,40,${Math.max(0,.8-af*.6)})`;x.lineWidth=6*Math.max(.2,1-af);x.beginPath();x.arc(X,Y,rr,0,6.283);x.stroke();
   if(af<.45){x.fillStyle=`rgba(255,70,30,${(1-af/.45)*.75})`;x.fillRect(0,0,w,h)}}
 });
}
/* 블라이트: 몸에 줄기가 자라고 붉은 꽃이 여기저기 핌 */
function fxBlight(){
 const rnd=rng32(41),V=[],F=[],PT=[],TB=5.8;
  for(let i=0;i<10;i++){const top=-.22-rnd()*.14,ph=rnd()*6.283,fq=(7+rnd()*6)*(i%2?1:-1),t0=.6+rnd()*1.4,pts=[];
  for(let k=0;k<=60;k++){const y=lerp(.4,top,k/60);pts.push([Math.sin(y*fq+ph)*orbW(y)*1.05,y])}
  V.push({pts,t0,dur:2.6+rnd()*1.2,w:1.4+rnd()*1.6});
  for(let f=0;f<3;f++){const k=12+(rnd()*48|0);F.push({v:i,k,r:.022+rnd()*.022,rot:rnd()*6.283})}}
 F.push({head:1,x:-.01,y:-.34,r:.038,rot:0,at:4.6},{head:1,x:.03,y:-.3,r:.026,rot:1,at:4.9});
 fxCanvas(9000,(x,w,h,t)=>{
  const cx=w/2,cy=h*.44,H=Math.min(h*.6,Math.min(w,h)*.95,680),gr=sm(.8,5.4,t),af=t>TB?t-TB:0;
  x.fillStyle='#030604';x.fillRect(0,0,w,h);
  const bg=x.createRadialGradient(cx,cy,0,cx,cy,Math.max(w,h)*.6);bg.addColorStop(0,`rgba(60,170,90,${.07+gr*.2})`);bg.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=bg;x.fillRect(0,0,w,h);
  orbDraw(x,cx,cy,H,1,mix([236,228,255],[110,200,120],gr).join(','),.9);
  const P=(p)=>[cx+p[0]*H,cy+p[1]*H];
  x.lineCap='round';x.lineJoin='round';
  const prog=V.map(v=>Math.max(0,Math.min(1,(t-v.t0)/v.dur)));
  V.forEach((v,i)=>{const n=Math.floor(prog[i]*60);if(n<1)return;
   x.beginPath();let q=P(v.pts[0]);x.moveTo(q[0],q[1]);for(let k=1;k<=n;k++){q=P(v.pts[k]);x.lineTo(q[0],q[1])}
   x.strokeStyle='#123a1c';x.lineWidth=v.w+2.5;x.stroke();x.strokeStyle='#3f9a52';x.lineWidth=v.w;x.stroke();
   for(let k=6;k<=n;k+=7){const a=P(v.pts[k]),b=P(v.pts[k-1]),an=Math.atan2(a[1]-b[1],a[0]-b[0])+(k%14?1.2:-1.2);
    x.save();x.translate(a[0],a[1]);x.rotate(an);x.fillStyle='#4fae62';x.beginPath();x.ellipse(H*.012,0,H*.013,H*.0055,0,0,6.283);x.fill();x.restore()}});
  for(const f of F){let bx,by,b;
   if(f.head){b=sm(f.at,f.at+.7,t);bx=cx+f.x*H;by=cy+f.y*H}
   else{const pv=prog[f.v];if(pv*60<f.k)continue;const tk=V[f.v].t0+V[f.v].dur*f.k/60;b=sm(tk+.2,tk+.9,t);const q=P(V[f.v].pts[f.k]);bx=q[0];by=q[1]}
   if(b<=0)continue;const r=f.r*H*b;
   x.save();x.translate(bx,by);x.rotate(f.rot+t*.15);x.shadowColor='rgba(255,40,40,.8)';x.shadowBlur=12*b;
   for(let p=0;p<5;p++){x.rotate(1.2566);x.fillStyle=p%2?'#d4202c':'#b8121e';x.beginPath();x.ellipse(r*.55,0,r*.55,r*.36,0,0,6.283);x.fill()}
   x.shadowBlur=0;x.fillStyle='#ffd25a';x.beginPath();x.arc(0,0,r*.22,0,6.283);x.fill();x.restore()}
  if(af){const rr=af*Math.max(w,h)*.7;x.strokeStyle=`rgba(90,220,120,${Math.max(0,.75-af*.6)})`;x.lineWidth=5*Math.max(.2,1-af);x.beginPath();x.arc(cx,cy,rr,0,6.283);x.stroke();
   for(let i=0;i<26;i++){const k=(i*.137+af*.18)%1,px=cx+Math.sin(i*2.3+af)*w*.45,py=-20+k*(h+40);x.save();x.translate(px,py);x.rotate(i+af*2);x.fillStyle=`rgba(200,25,35,${Math.min(1,af*1.5)*.8})`;x.beginPath();x.ellipse(0,0,6,3.5,0,0,6.283);x.fill();x.restore()}
   if(af<.4){x.fillStyle=`rgba(120,240,150,${(1-af/.4)*.6})`;x.fillRect(0,0,w,h)}}
 });
}
/* 뱀파이어: 보라색 핏줄이 여기저기 돋아나 온몸을 덮음 → 검게 */
function fxVamp(){
 const rnd=rng32(57),VN=[],TB=5.8;
 for(let i=0;i<30;i++){const p=figPt(rnd),t0=.9+Math.pow(rnd(),1.4)*3.4,segs=[];
  const grow=(x0,y0,an,n,dep,o)=>{let px=x0,py=y0;for(let k=0;k<n;k++){an+=(rnd()-.5)*.9;const nx=px+Math.cos(an)*.018,ny=py+Math.sin(an)*.018;segs.push([px,py,nx,ny,o+k,dep]);
   if(dep<2&&rnd()<.28)grow(nx,ny,an+(rnd()<.5?1:-1)*(.6+rnd()*.6),3+(rnd()*4|0),dep+1,o+k+1);px=nx;py=ny}};
  grow(p[0],p[1],rnd()*6.283,5+(rnd()*5|0),0,0);VN.push({p,t0,segs})}
 fxCanvas(9000,(x,w,h,t)=>{
  const cx=w/2,cy=h*.44,H=Math.min(h*.6,Math.min(w,h)*.95,680),dk=sm(3.6,5.7,t),af=t>TB?t-TB:0,pu=.6+.4*Math.sin(t*6);
  x.fillStyle='#050207';x.fillRect(0,0,w,h);
  const bg=x.createRadialGradient(cx,cy,0,cx,cy,Math.max(w,h)*.6);bg.addColorStop(0,`rgba(140,50,220,${.06+sm(1,5,t)*.18})`);bg.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=bg;x.fillRect(0,0,w,h);
  orbDraw(x,cx,cy,H,1,'236,228,255',.95*(1-dk));
  if(dk>0){for(let k=0;k<5;k++)orbDraw(x,cx,cy,H,1.02,'6,1,10',dk*.55)}
  // 핏줄이 돋은 자리부터 검게 번짐
  x.save();x.beginPath();x.rect(0,0,w,h);x.clip();
  for(const v of VN){const a=sm(v.t0+.3,v.t0+2.4,t)*(1-dk);if(a<=0)continue;const r=H*.07*a;const g=x.createRadialGradient(cx+v.p[0]*H,cy+v.p[1]*H,0,cx+v.p[0]*H,cy+v.p[1]*H,r);g.addColorStop(0,'rgba(10,2,16,.85)');g.addColorStop(1,'rgba(10,2,16,0)');x.fillStyle=g;x.beginPath();x.arc(cx+v.p[0]*H,cy+v.p[1]*H,r,0,6.283);x.fill()}
  x.restore();
  x.lineCap='round';x.shadowColor='rgb(170,70,255)';
  for(const v of VN){const st=(t-v.t0)*9;if(st<=0)continue;
   for(const[a,b,c,d,o,dep]of v.segs){if(o>st)continue;const al=Math.min(1,st-o);x.shadowBlur=10*pu;
    x.strokeStyle=`rgba(${190-dep*20},${80-dep*15},255,${al*(.75+.25*pu)})`;x.lineWidth=(2.6-dep*.6)*(H/600);
    x.beginPath();x.moveTo(cx+a*H,cy+b*H);x.lineTo(cx+(a+(c-a)*al)*H,cy+(b+(d-b)*al)*H);x.stroke()}}
  x.shadowBlur=0;
  if(af){const rr=af*Math.max(w,h)*.7;x.strokeStyle=`rgba(150,60,240,${Math.max(0,.75-af*.6)})`;x.lineWidth=5*Math.max(.2,1-af);x.beginPath();x.arc(cx,cy,rr,0,6.283);x.stroke();
   if(af<.5){x.fillStyle=`rgba(0,0,0,${(1-af/.5)*.85})`;x.fillRect(0,0,w,h)}}
 });
}
/*CVFX-END*/

function ensureHead(){
 if(document.getElementById('dfx-style'))return;
 const f=document.createElement('link');f.rel='stylesheet';f.href='https://fonts.googleapis.com/css2?family=Cinzel:wght@500;700;900&family=Noto+Serif+KR:wght@500;700&display=swap';document.head.appendChild(f);
 const f2=document.createElement('link');f2.rel='stylesheet';f2.href='https://cdn.jsdelivr.net/npm/galmuri@2.40.3/dist/galmuri.css';document.head.appendChild(f2);
 const st=document.createElement('style');st.id='dfx-style';st.textContent=CSS+PX_CSS;document.head.appendChild(st);
 try{document.fonts.load('700 20px Galmuri11','가1');document.fonts.load('17px Galmuri14','가')}catch{}
}
// 창을 닫지 않고 연출만 재생 (책 안 타락 버튼용 → 끝나면 책으로 돌아감)
async function fxInline(kind,a,s,c){
 const make=FX[kind];if(!make)return;
 try{
  ensureHead();const f=make(a,s,c);
  document.body.innerHTML=f.html+'<div class="skip">건너뛰기 ▶▶</div>';
  if(f.run)try{f.run()}catch(e){err('fx run',e)}
  let done;const end=new Promise(r=>done=r);
  const t=setTimeout(done,f.ms);
  const sk=()=>{clearTimeout(t);done()};
  const tt=setTimeout(()=>document.body.addEventListener('click',sk,{once:true}),1200);
  await end;clearTimeout(tt);document.body.removeEventListener('click',sk);
 }catch(e){err('fxinline',e)}
}
async function play(kind,a,s,c){
 const make=FX[kind];if(!make||playing)return;playing=true;diag.played++;
 try{
  ensureHead();const f=make(a,s,c);
  if(f.pre&&f.pre.length)await Promise.race([Promise.all(f.pre.map(u=>new Promise(r=>{const im=new Image();im.onload=im.onerror=r;im.src=u}))),new Promise(r=>setTimeout(r,3000))]);
  document.body.innerHTML=f.html+'<div class="skip">건너뛰기 ▶▶</div>';
  if(f.run)try{f.run()}catch(e){err('fx run',e)}
  let done;const end=new Promise(r=>done=r);
  const t=setTimeout(done,f.ms);
  setTimeout(()=>document.body.addEventListener('click',()=>{clearTimeout(t);done()},{once:true}),1200);
  await host.showContainer('fullscreen');
  await end;
 }catch(e){err('play',e)}
 document.body.innerHTML='';try{await host.hideContainer()}catch(e){err('close',e)}
 playing=false;
}

/* ---------- 공격 · 방어 전투 연출 (Lua가 결과를 계산해 넘김, 그림은 깃허브 battle 폴더) ----------
   P = {m:'atk'|'def', o:'fail'|'win'|'great'|'lose', us:아군 그림, ur:{anim,shot,pose}|null, en:적 그림, es:적 투사체,
        vt:마을 그림, gr:땅, cv:동굴 Lv, ttl:지역 이름, log:[전투 기록], rows:[[이름,값,색]], badge} */
const BT_CSS=`
/* 전투 창: 알림창과 같은 틀 (검은 나무 · 뼈 테두리 · 피 제목판) */
.bt{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;background:radial-gradient(ellipse at 50% 45%,rgba(70,12,8,.5),rgba(5,3,4,.82) 72%),var(--wood) 0 0/360px 300px #0b0707;image-rendering:pixelated;font-family:'Galmuri11','Noto Sans KR',sans-serif;z-index:9999}
.bt-wrap{width:812px;transform-origin:center}
.bt-card,.sc-card{position:relative;width:804px;box-sizing:border-box;border:12px solid transparent;border-image:var(--fr) 28/21px stretch;background:var(--wood) padding-box;image-rendering:pixelated;border-radius:0;box-shadow:none;padding:0 8px 12px;margin-top:22px}
.bt-card::after{content:'';position:absolute;right:-20px;bottom:-22px;width:96px;height:36px;background:var(--patch) 0 0/100% 100%;pointer-events:none}
.bt-tt{position:relative;z-index:3;display:flex;align-items:center;gap:5px;width:fit-content;min-height:58px;box-sizing:border-box;margin:-34px 0 -4px -16px;padding:5px 42px 15px 26px;background:var(--plate) 0 0/100% 100% no-repeat;image-rendering:pixelated;color:#f4e9cc;text-shadow:2px 2px 0 #250505;font-weight:700;font-size:25px;line-height:1.2}
.bt-tt i{font-style:normal;display:inline-block;animation:btBob 1s steps(4) infinite}.bt-tt i+i{animation-delay:.15s}
@keyframes btBob{0%,60%,100%{transform:translateY(0)}30%{transform:translateY(-7px)}}
.bt-win{position:relative;height:320px;overflow:hidden;border:3px solid #7c6846;box-shadow:0 0 0 3px #050304;background-repeat:repeat-x;background-size:auto 320px;image-rendering:auto;animation:btSky 40s linear infinite;transition:height .4s}
.bt-win.bt-nb{background-size:cover;background-position:center 62%;background-repeat:no-repeat;animation:none}.bt-nb .bt-gr{display:none}
.bt-bn{position:absolute;z-index:6;font-size:13px;font-weight:700;color:#f4e9cc!important;background:#7c1512!important;border:2px solid #050304!important;box-shadow:inset 2px 2px 0 #b83a2c;padding:1px 9px;white-space:nowrap;transform:translateX(-50%);text-shadow:1px 1px 0 #250505}
@keyframes btSky{to{background-position:-630px 0}}
.bt-magma .bt-win::before{content:'';position:absolute;inset:0;background:linear-gradient(rgba(90,20,10,.55),rgba(160,60,20,.25))}
.bt-gr{position:absolute;inset:0;background-position:bottom;background-size:100% auto;background-repeat:no-repeat}
.bt-win img{position:absolute;pointer-events:none}
.bt-o{opacity:0}
.bt-bar{position:relative;margin-top:15px;height:28px;box-sizing:border-box;padding:6px;background:#070405;box-shadow:inset 0 0 0 3px #3b2d24}
.bt-fill{height:100%;width:0;background:repeating-linear-gradient(90deg,transparent 0 9px,#070405 9px 12px),linear-gradient(180deg,#d24a38 0 4px,#9c211b 4px 11px,#5e100e 11px)}
.bt-pct{position:absolute;right:11px;top:0;line-height:28px;font-size:14px;font-weight:700;color:#f4e9cc;text-shadow:2px 2px 0 #050304,-1px -1px 0 #050304}
.bt-tip{margin-top:9px;text-align:center;font-family:'Galmuri14','Galmuri11','Noto Sans KR',sans-serif;font-size:17px;color:#cbbb98;min-height:24px}
.bt-log{position:absolute;left:9px;top:9px;z-index:9;font-size:14px;font-weight:700;color:#f4e9cc;background:rgba(9,5,5,.9);border:3px solid #050304;box-shadow:inset 0 0 0 2px #7c6846;padding:5px 11px;opacity:0;transition:opacity .2s;max-width:70%}
.bt-ban{left:50%;top:10px;width:180px;transform:translateX(-50%) scale(.2);opacity:0;z-index:8;image-rendering:pixelated}
.bt-ban[src*="win"]{content:var(--win)}.bt-ban[src*="lose"]{content:var(--lose)}
.bt-big,.sc-big{position:absolute;left:50%;top:132px;transform:translateX(-50%);z-index:9;padding:7px 46px 21px 48px;background:var(--plate) 0 0/100% 100% no-repeat;image-rendering:pixelated;color:#f4e9cc;text-shadow:2px 2px 0 #250505;color:#f4e9cc!important;font-size:30px;font-weight:700;line-height:1.2;letter-spacing:.12em;white-space:nowrap;opacity:0}
.bt-res{display:none}.bt-rs{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:13px}
.bt-rc{background:#070405;box-shadow:inset 0 0 0 3px #3b2d24;padding:9px 14px;font-size:15px;color:#eee2c6}.bt-rc span{display:block;font-size:13px;color:#a8977a}.bt-rc b{font-size:16px;line-height:1.4;font-weight:700}
.bt-rc .n{color:#ea6a55}.bt-rc .p{color:#b9c25a}.bt-rc .o{color:#e6c983}
.bt-badge{margin-top:9px;text-align:center;font-size:15px;font-weight:700;color:#f9eed2;background:#7c1512;border:3px solid #050304;box-shadow:inset 0 3px 0 #b83a2c,inset 0 -3px 0 #450a0a;padding:7px;text-shadow:1px 1px 0 #250505}
.bt-badge.ok{background:#424b1e;box-shadow:inset 0 3px 0 #76852f,inset 0 -3px 0 #23290e}
.bt-ok{display:block;margin:13px auto 0;padding:11px 58px;border:3px solid #050304;border-radius:0;background:#cdbd95;box-shadow:inset 3px 3px 0 #f2e7c8,inset -3px -3px 0 #8d7a52;color:#1c0d08;text-shadow:none;font:700 19px/1.2 'Galmuri11','Noto Sans KR',sans-serif;cursor:pointer}.bt-ok:hover{background:#e2d3ab}
.bt-skip{position:absolute;right:80px;bottom:-46px;padding:6px 14px;border:3px solid #050304;border-radius:0;background:#33261f;box-shadow:inset 3px 3px 0 #624c3b,inset -3px -3px 0 #1a110d;color:#eee2c6;text-shadow:1px 1px 0 #050304;font:700 13px/1.2 'Galmuri11','Noto Sans KR',sans-serif;cursor:pointer}
`;
const btImg=n=>GH_BASE?ghv(GH_BASE+'battle/'+n+'.webp'):'';
/* ---------- 컷인 (숨은 네임드 참전 · 등장 대사 · 각성) : 그림은 깃허브 cutin 폴더 ID_cutin.webp ----------
   s: calm(침착) · hot(열정) · sly(음흉) / join·enter·awake: 대사 / img2: 각성 그림 */
const CUTIN={
 C014:{n:'안젤라',s:'calm',join:'......',py:30},
 C024:{n:'하겐',s:'hot',join:'젊은이들에게만 맡겨둘순 없지!',py:30},
 C004:{n:'유하오란',s:'hot',join:'덤벼라 악당 놈들!',py:15},
 C053:{n:'미네아',s:'calm',join:'...죽어',py:35},
 C073:{n:'엘레스트라',s:'sly',join:'무능한 것들, 사라지거라',py:10},
 C501:{n:'나이엘라',s:'hot',enter:'사악한 것들은 용서하지 않아',awake:'정령 합일',img2:'C501_2',py:28},
 C091:{n:'아견',s:'hot',join:'....이번엔 지킨, 다!',py:20},
 E005:{n:'바르가스',s:'hot',skill:'부숴주마!',py:20},
 GODARMOR:{n:'어센션',s:'gold',skill:'신의 분노를 맛보아라!',py:15},
 DEMONM:{n:'악마 (남)',m:'최후의 한발',s:'hot',skill:'최후의 한방',py:20,d:2},   // 일반 유닛 필살기: 2초
 DEMONF:{n:'악마 (여)',m:'매료',s:'calm',skill:'매혹',py:20,d:2},
 E008:{n:'네프루카',s:'gold',skill:'세케무(Sekhem) 역병 기류|발생 장치 MK13',py:30},
 AURIEL:{n:'아리엘',s:'gold',skill:'여신의 자비',py:20,rain:1},   // rain: 빗줄기
 ARIELA:{n:'아리엘',s:'gold',skill:'여신의 이름으로!',py:30},   // 3차전 필살기 1회차 (처음 나타날 때)
 ARIELB:{n:'아리엘',s:'gold',skill:'벌하리라!',py:10},
 ARIELC:{n:'아리엘',s:'gold',skill:'시원하지?',py:30},   // 아군 아리엘 필살기 (온천)   // 3차전 필살기 2회차 (체력 30% 아래)
};
const CI_CSS=`
.ci{position:fixed;inset:0;z-index:10000;overflow:hidden;pointer-events:auto;font-family:'Noto Sans KR',sans-serif}
.ci-dim{position:absolute;inset:0;background:rgba(0,0,0,.62);animation:ciDim 3.6s ease both}
.ci-band{position:absolute;left:50%;top:50%;width:200vmax;max-width:none;height:min(66vw,46vh);transform:translate(-50%,-50%) rotate(-18deg);overflow:hidden;border-top:4px solid var(--c);border-bottom:4px solid var(--c);box-shadow:0 0 40px var(--g);background:#0b0912;animation:ciBand 3.6s cubic-bezier(.2,.9,.2,1) both}
.ci-band img{position:absolute;left:50%;top:0;height:100%;width:auto;min-width:122vw;max-width:none;object-fit:cover;transform:translateX(-50%);animation:ciFace 3.6s linear both}
.ci-line,.ci-name{position:absolute;color:#fff;transform:rotate(-18deg);animation:ciTxt 3.6s ease both}
.ci-line{left:5vw;top:calc(50% - min(33vw,23vh) - 12vh);transform-origin:left;font-size:clamp(18px,5.6vw,30px);font-weight:800;text-shadow:0 2px 8px #000,0 0 14px #000;white-space:nowrap}
.ci-name{right:5vw;top:calc(50% + min(33vw,23vh) + 2vh);transform-origin:right;text-align:right}
.ci-name i{display:block;font-style:normal;font-size:11px;letter-spacing:3px;color:var(--c)}
.ci-name b{display:block;font-size:clamp(24px,8vw,40px);font-weight:900;text-shadow:0 0 12px var(--g)}
.ci-skip{position:absolute;right:12px;top:12px;z-index:2;color:#fff;font-size:13px;font-weight:900;background:rgba(0,0,0,.35);border:1px solid rgba(255,255,255,.6);border-radius:8px;padding:4px 10px;cursor:pointer}
.ci.calm{--c:#b07cff;--g:#8a4dff88}
.ci.hot{--c:#ff7a3c;--g:#ff3c1e99}.ci.hot .ci-band{animation:ciBand 3.6s cubic-bezier(.2,.9,.2,1) both,ciShake .5s .3s linear 2}
.ci.gold{--c:#e8c84a;--g:#e8a01e99}.ci.gold .ci-band{animation:ciBand 3.6s cubic-bezier(.2,.9,.2,1) both,ciShake .5s .3s linear 2}
.ci.sly{--c:#5fd18a;--g:#1e7a4a99}.ci.sly .ci-band img{animation:ciFace 3.6s linear both,ciGlitch .35s .3s steps(2) 3}
@keyframes ciDim{0%{opacity:0}10%,85%{opacity:1}100%{opacity:0}}
@keyframes ciBand{0%{transform:translate(50%,-50%) rotate(-18deg)}15%,85%{transform:translate(-50%,-50%) rotate(-18deg)}100%{transform:translate(-150%,-50%) rotate(-18deg)}}
@keyframes ciFace{0%{margin-left:3%}100%{margin-left:-3%}}
@keyframes ciTxt{0%,15%{opacity:0}25%,85%{opacity:1}100%{opacity:0}}
@keyframes ciShake{0%,100%{margin-top:0}25%{margin-top:-6px}75%{margin-top:6px}}
@keyframes ciGlitch{0%{filter:none}50%{filter:hue-rotate(90deg) contrast(1.6);margin-left:-2%}100%{filter:none}}

/* PC: 그림 전체가 화면을 덮음 (테두리 없음) */
.cf{position:fixed;inset:0;z-index:10000;overflow:hidden;font-family:'Noto Sans KR',sans-serif;background:#000;animation:cfIn 3.6s cubic-bezier(.2,.9,.2,1) both}
.cf>img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;animation:cfZoom 3.6s linear both}
.cf:after{content:'';position:absolute;left:0;right:0;bottom:0;height:38%;background:linear-gradient(transparent,#000d);pointer-events:none}
.cf-fl{position:absolute;inset:0;z-index:3;background:#fff;opacity:0;pointer-events:none;animation:cfFl 3.6s ease both}
.cf-line{position:absolute;left:5vw;bottom:8vh;z-index:2;color:#fff;font-weight:900;font-size:min(5vh,3.4vw);line-height:1.3;text-shadow:0 2px 8px #000,0 0 14px #000;animation:cfTxt 3.6s ease both}
.cf-name{position:absolute;right:5vw;bottom:7vh;z-index:2;text-align:right;animation:cfTxt 3.6s ease both}
.cf-name i{display:block;font-style:normal;font-size:min(2vh,1.4vw);letter-spacing:3px;color:var(--c)}
.cf-name b{display:block;color:#fff;font-size:min(9vh,6vw);font-weight:900;text-shadow:0 0 16px var(--g),0 2px 6px #000}
.cf .ci-skip{z-index:4}
.cf.calm{--c:#b07cff;--g:#8a4dff}.cf.hot{--c:#ff7a3c;--g:#ff3c1e}.cf.gold{--c:#e8c84a;--g:#e8a01e}.cf.sly{--c:#5fd18a;--g:#1e7a4a}
.cf.hot>img,.cf.gold>img{animation:cfZoom 3.6s linear both,cfShake .5s .4s linear 2}
.cf.sly>img{animation:cfZoom 3.6s linear both,ciGlitch .35s .4s steps(2) 3}
@keyframes cfIn{0%{clip-path:inset(0 0 0 100%)}9%{clip-path:inset(0 0 0 0)}91%{clip-path:inset(0 0 0 0);opacity:1}100%{clip-path:inset(0 100% 0 0);opacity:.6}}
@keyframes cfFl{0%,7%{opacity:0}10%{opacity:.5}18%,100%{opacity:0}}
@keyframes cfZoom{0%{transform:scale(1.1)}100%{transform:scale(1)}}
@keyframes cfTxt{0%,12%{opacity:0;transform:translateY(12px)}20%,88%{opacity:1;transform:none}100%{opacity:0}}
/* 빗줄기 (rain:1) */
.ci,.cf{font-family:'Galmuri11','Noto Sans KR',sans-serif}.ci-band{border-width:0;box-shadow:0 0 0 4px #050304,0 0 0 10px #cdbd95,0 0 0 14px #050304}
.ci-line,.cf-line{font-weight:700;text-shadow:4px 4px 0 #000,0 0 16px #000}.ci-name b,.cf-name b{font-weight:700;text-shadow:5px 5px 0 #000,0 0 18px var(--g)}
.ci-name i,.cf-name i{display:inline-block;padding:5px 24px 13px;background:var(--plate) 0 0/100% 100% no-repeat;image-rendering:pixelated;color:#f4e9cc;text-shadow:2px 2px 0 #250505;font-size:14px;font-weight:700;letter-spacing:.04em}
.ci-rain{position:absolute;inset:0;z-index:1;pointer-events:none;background:repeating-linear-gradient(100deg,transparent 0 46px,rgba(255,255,255,.16) 46px 49px);mix-blend-mode:screen;animation:ciRain .6s linear infinite}
@keyframes ciRain{0%{background-position:0 0}100%{background-position:-540px 0}}
@keyframes cfShake{0%,100%{margin-top:0}25%{margin-top:-8px}75%{margin-top:8px}}
`;
// 컷인 하나 (그림을 못 받으면 건너뜀) — 끝나면 resolve
async function cutinPlay(c){
 const id=String(c.id||'').match(/^[A-Z]\d+|^[A-Z]{3,}/);const D=id&&CUTIN[id[0]];if(!D)return;
 const line=D[c.k]||(c.k==='join'?D.join:'');if(!line)return;
 const base=(c.k==='awake'&&D.img2?D.img2:id[0]);
 const pc=innerWidth>700&&innerWidth>innerHeight;   // PC(가로로 넓은 화면): 그림 전체 · 모바일: 띠
 let full=pc&&GH_BASE?ghv(GH_BASE+'cutin/'+base+'_full.webp'):'';
 if(full&&!await decodeImg(full))full='';
 const url=full||(GH_BASE?ghv(GH_BASE+'cutin/'+base+'_cutin.webp'):'');
 if(!url||(!full&&!await decodeImg(url)))return;
 if(!document.getElementById('ci-style')){const st=document.createElement('style');st.id='ci-style';st.textContent=CI_CSS;document.head.appendChild(st)}
 const tag=c.k==='join'?'HIDDEN · 참전':c.k==='awake'?'각성':c.k==='skill'?'필살기':'';
 const fs=line.length>12?' style="line-height:1.25;font-size:clamp(13px,min(4.2vw,4.4vh),24px);top:calc(50% - min(33vw,23vh) - 6vh)"':'';   // 긴 대사: 두 줄
 const el=document.createElement('div');el.className=(full?'cf ':'ci ')+(D.s||'calm');
 const L=line.split('|').map(esc).join('<br>');
 const rain=D.rain?'<div class="ci-rain"></div>':'';
 if(full)el.innerHTML=`<img src="${url}" style="object-position:50% ${D.py??35}%">${rain}<div class="cf-line">「 ${L} 」</div><div class="cf-name">${tag?`<i>${tag}</i>`:''}<b>${esc(D.n)}</b></div><div class="cf-fl"></div><button class="ci-skip">건너뛰기 ▶▶</button>`;
 else el.innerHTML=`<div class="ci-dim"></div><div class="ci-band"><img src="${url}">${rain}</div><div class="ci-line"${fs}>「 ${L} 」</div><div class="ci-name">${tag?`<i>${tag}</i>`:''}<b>${esc(D.n)}</b></div><button class="ci-skip">건너뛰기 ▶▶</button>`;
 document.body.appendChild(el);
 const dur=(D.d||3.6)*1000;
 if(dur!==3600){void el.offsetWidth;for(const a of el.getAnimations({subtree:true})){const t=a.effect.getTiming();if(Math.abs(t.duration-3600)<1)a.effect.updateTiming({duration:dur})}}
 await new Promise(res=>{const t=setTimeout(res,dur);el.querySelector('.ci-skip').onclick=()=>{clearTimeout(t);res()}});
 el.remove();
}
const BT_HIT={arl:'arl_h01',nif:'hit_nif',vmp:'hit_vmp',oni:'hit_oni',hob:'hit_hob',gob:'hit_gob',knight:'hit_knight',wolf:'hit_wolf',drake:'hit_drake',pal:'hit_elite',archer:'hit_archer',mage:'hit_mage',elfr:'hit_elfr',humr:'hit_humr',cow:'hit_cow',cap:'hit_cap',gen:'hit_gen',cata:'hit_cata',champ:'hit_champ',asc:'asc3_h',dm:'hit_dm',df:'hit_df',glad:'hit_glad'};
const BT_LOOT={gob:'lgob',knight:'lknight',wolf:'lwolf',drake:'ldrake',pal:'lelite',archer:'larcher',mage:'lmage',elfr:'lelfr',humr:'lhumr',dm:'ldm',df:'ldf',glad:'lglad',cow:'lcow',champ:'lchamp'};
const BT_STAND={gob:1,knight:1,wolf:1,drake:1,pal:1};   // 1번이 서 있는 그림인 세트 (나머지는 1~3이 모두 달리기)
const BT_STAND0={hob:1,archer:1,elfr:1,mage:1,cow:1,cap:1,gen:1,champ:1,dm:1,df:1,glad:1};
const BT_VN={R001:'v_start',R015:'v_start',R005:'v_start',R002:'v_cross',R010:'v_cross',R003:'v_elf',R004:'v_elf',R007:'v_verd',R008:'v_elven',R009:'v_holy',R013:'v_holy',R012:'luxor',R006:'v_naval'};   // 지역별 마을 그림 (한 장)
/* 홉고블린 그림(hob0~3·hit_hob)이 아직 없으면 예전 그림(knight)으로 */
const HOB_FB={hob0:'knight1',hob1:'knight2',hob2:'knight3',hob3:'knight4',hit_hob:'hit_knight',hobn0:'hob0',hobn1:'hob1',hobn2:'hob2',hobn3:'hob3',hit_hobn:'hit_hob'};   // hobn = 방패가 깨진 뒤
const hobNames=N=>{if([...N].some(n=>/^(hit_)?hob\d?$/.test(n))){Object.keys(HOB_FB).forEach(n=>N.add(n));Object.values(HOB_FB).forEach(n=>N.add(n));N.add('shield_y')}},hobFill=U=>{for(const k in HOB_FB)if(!U[k]&&U[HOB_FB[k]])U[k]=U[HOB_FB[k]]};
// A시리즈 지휘관 (A0xx-2) 전투 그림: 높이 h · 발밑에서 왼쪽 ox · 발밑 아래 ob · 너비 w · 컷 ms · 타격 hm · fx 기록 문구가 뜰 때만 공격
const ACMSP={'10':{h:105.5,ox:39.4,ob:1.4,w:131,m:60,a:[70,110,40,70,70,40,70,90,90,150],hk:[40,80,90,80,110],hm:220},   // 격투가 CatClaw v3
 '11':{h:114.5,ox:45.1,ob:1.1,w:141.5,m:80,a:[85,80,90,85,95,150,60,85,100,110],hk:[90,185],hm:585},
 '12':{h:124.5,ox:49.1,ob:1.1,w:146,m:80,a:[80,80,90,125,50,95,70,80,90,90],hk:[90,185],hm:425,fx:'의 장난!'},
 '13':{h:109.5,ox:62.6,ob:1.1,w:153.5,m:75,a:[75,105,55,85,65,55,95,70,90,105],hk:[90,185],hm:235},
 '14':{h:139.5,ox:62.8,ob:1.1,w:129,m:80,a:[90,105,145,135,130,80,90,130,115,100],hk:[95,170],hm:790,fx:'의 광역 마법!',fire:685},
 '15':{h:136.5,ox:49.1,ob:1.1,w:154,m:80,a:[60,85,90,155,45,45,105,80,100,95],hk:[90,185],hm:480},
 '17':{h:152.5,ox:55.2,ob:4.9,w:162,m:80,a:[70,80,85,145,55,45,120,75,90,95],hk:[90,185],hm:480,fx:'의 치유!'}},
 PFIRE={h:101,ox:53.6,ob:14.1,w:107,f:[55,50,45,55,70,70,70,65,70,80]};   // 마법사 보라 불꽃: 대상 발밑
const acmF=(C,ms)=>{let t=0;for(let k=0;k<C.length;k++){t+=C[k];if(ms<t)return k}return -1};
const BT_SZ={nif:141,vmp:186,oni:140,hob:90,drake:120,wolf:120,elfr:120,humr:120,cow:120,cap:120,gen:150,cata:150,champ:150,asc:223,arl:186,dm:140,df:140,glad:140},BT_ESZ={e_ogre:150},BT_SZ0=60;   // 장군·챔피언·투석기 150 · 무등 탄 기수 120 · 일반 병사 60   // 0번 서 있는 그림이 따로 있는 세트 (못 받으면 1번으로)
const NIF={MV:[93,88,82,85,69,61,92,59,67,73,89,79,92,111],AT:[55,53,54,62,93,47,33,34,49,89,58,47,43,49,55],UT:[73,70,78,80,84,73,74,79,89,225,220,97,87,88,79,73],UL:1.569,HOLD:5,XT:[93,88,82,100,72,82,92,135,515,165,117,108,97,88,88,107,142,237,216,365],XH:146,XAX:19};   // 엑스트라: 이기면 선베드에서 잡지 읽기 (01~08 변신 → 09~20 반복)   // 니플락시스: 이동(1~7 출발지 · 8~14 도착지) · 공격 · 갈채하라!(끝 컷 5초 유지)
const ONI={MV:[74,70,66,65,69,74,70,66,65,69],AT:[56,50,54,62,66,85,90,44,48,35,47,57,48,43,86,82,60],UT:[72,67,74,89,125,95,81,75,67,62,53,53,163,124,65,65,65,65,89],AX:74,UH:266,UAX:101,UB:4,RK:[[22.4,-204.8,10],[54.2,-255.6,25],[86,-299.1,40],[117.7,-335.4,55]],RW:185,RH:164};   // 바르가스: 걷기 반복 · 공격(11~12 타격) · 캐치볼(01~15 + 바위 없는 16~19 · 바위는 따로 날림)
const VMP={MV:[85,80,68,64,54,62,68,57,57,71,58,57],AT:[75,74,60,55,55,55,55,55,55,55,60,66,86,100],UT:[94,78,72,65,65,65,65,65,65,109,136,158,78,65,470,358,450,84,79,210],UL:3.221,UH:357,UAX:222,UB:7,XT:[96,93,83,70,65,65,80,105,134,115,89,115,90,84,86,85,85,88,93,130],AX:114};   // 알카드: 박쥐 이동(1~6 변신 · 7~12 반복) · 공격 · 소용돌이(2배 캔버스 · 같은 픽셀 배율 · 04~09 두 번) · 엑스트라(매혹)
const nifFi=(A,ms)=>{let t=0;for(let k=0;k<A.length;k++){t+=A[k];if(ms<t)return k}return A.length-1},nifN=(p,k)=>p+String(k+1).padStart(2,'0');
// 네프루카의 룩소르 자이라 습격 (이벤트 연출 · 결과는 Lua 고정값) — a = "미라,마족병사" 무리 수
async function nefRaidPlay(a){
 if(playing)return;playing=true;diag.played++;
 const wait=ms=>new Promise(r=>setTimeout(r,ms));
 try{
  ensureHead();
  if(!document.getElementById('bt-style')){const st=document.createElement('style');st.id='bt-style';st.textContent=BT_CSS;document.head.appendChild(st)}
  // a = "미라 무리,마족병사 무리" (예전 저장: 숫자 하나 = 전체 무리 수)
  const ap=String(a||'').split(',');let cm,cd;
  if(ap.length>1){cm=Math.max(0,parseInt(ap[0])||0);cd=Math.max(0,parseInt(ap[1])||0)}else{const n0=Math.max(1,Math.min(5,parseInt(a)||5));cm=Math.min(3,n0);cd=n0-cm}
  const ord=[];{let m=cm,d=cd;for(const k of['mum','mum','dsol','mum','dsol','mum','dsol']){if(k==='mum'&&m>0){ord.push(k);m--}else if(k==='dsol'&&d>0){ord.push(k);d--}}}
  if(!ord.length)ord.push('mum');
  const n=ord.length;
  const SQ=ord.slice(0,5).map((k,i)=>({k,t0:.6+i*1.3,h:k==='mum'?94:120,xa:490+(i%3)*16,el:null,arr:null,hitT:-9}));
  const last=SQ[SQ.length-1].t0;
  // 네프루카(아누비스트): 지시(전진 · 위치 지정) → 화살 피격 → 태양 선풍기로 모래폭풍 (15컷에서 스위치 · 폭풍은 23~30 / 17~24 반복) → 폭풍이 마을로
  const AN={M:[140,90,84,76,74,69,75,115,245,75,56,45,57,100,290,87,85,93,102,160],F:[155,66,59,56,54,51,48,51,55,65,62,53,48,45,62,66,75,81,102,450],FX:[0,-.5,-1.5,-4,-6,-5.5,-2.5,3.5,13.5,29,49,70,89,103,111,114,112.5,110,109,109],S:[175,123,115,136,130,155,186,142,116,100,137,198,190,248,135,118,100,100,100,100,100,100,100,100,100,100,100,100,100,100],X:[135,118,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100],K:.198};
  const sumMs=(A,a,b)=>A.slice(a,b).reduce((p,c)=>p+c,0)/1e3,fiA=(A,ms)=>{let t=0;for(let k=0;k<A.length;k++){t+=A[k];if(ms<t)return k}return A.length-1},nm=(p,k)=>p+String(k+1).padStart(2,'0');
  const NEFHIT=last+2.6,TS=NEFHIT+.7,TOR=TS+sumMs(AN.S,0,14),TMOVE=TOR+sumMs(AN.S,14,30),TIMP=TMOVE+1.5,END=TIMP+4.2;
  const CMD=[];{let pe=0;SQ.forEach((q,i)=>{const st=Math.max(q.t0-.25,pe),c=i===0?'F':'M',d=sumMs(AN[c],0,20);if(st+d<NEFHIT-.3){CMD.push({st,c,d});pe=st+d}})}
  const FWD=CMD.length&&CMD[0].c==='F'?CMD[0]:null,fwdX=t=>!FWD||t<FWD.st?0:t>=FWD.st+FWD.d?AN.FX[19]*AN.K:AN.FX[fiA(AN.F,(t-FWD.st)*1e3)]*AN.K;
  const ARW=[[3.2,0],[4.6,1],[6.0,2],[7.1,3]].filter(([t,i])=>i<n&&t<NEFHIT-.6);
  const names=['bg_desert','luxor','anu_h',...[...Array(30).keys()].flatMap(k=>{const n=String(k+1).padStart(2,'0');return[...(k<20?['anu_m'+n,'anu_f'+n]:[]),'anu_s'+n,'anu_e'+n,...(k<24?['anu_x'+n]:[])]}),'cloud','cloud2','arrow1','mum0','mum1','mum2','mum3','hit_mum','dsol0','dsol1','dsol2','dsol3','hit_dsol'];
  const U={};await Promise.race([Promise.all(names.map(async k=>{const u=btImg(k);if(u&&await decodeImg(u))U[k]=u})),wait(5000)]);
  const I=U;
  document.body.innerHTML=`<div class="bt"><div class="bt-wrap"><div class="bt-card">
<div class="bt-tt"><span>🌪 라이벌 습격 · 룩소르 자이라</span></div>
<div class="bt-win" id="w" style="background-image:url('${I.bg_desert||''}');background-size:cover;background-position:center 62%;animation:none">
<img id="lux" class="bt-o" src="${I.luxor||''}" style="left:auto;right:10px;bottom:40px;width:236px;z-index:3;opacity:1">
<img id="nef" class="bt-o" src="${I.anu_m01||''}" style="left:8px;bottom:24px;height:154px;z-index:7;opacity:1">
<img id="tor" class="bt-o" style="height:272px;bottom:5px;left:136px;z-index:8;opacity:0">
<canvas id="cv" width="760" height="320" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:9"></canvas>
<div id="fl" style="position:absolute;inset:0;background:#fff3c4;opacity:0;pointer-events:none;z-index:10"></div>
<div id="ban" style="position:absolute;left:50%;top:38%;transform:translate(-50%,-50%) scale(.3);opacity:0;font-weight:900;font-size:34px;color:#fff;text-shadow:0 3px 0 #6b4a2b,0 0 18px #e8c84a;white-space:nowrap;z-index:11">네프루카의 습격!</div></div>
<div class="bt-bar"><div class="bt-fill" id="pb" style="width:0"></div></div><div class="bt-tip" id="tip">네프루카가 부하들을 보내요</div>
<button class="bt-skip" id="bskip">건너뛰기 ›</button></div></div></div>`;
  const $=i=>document.getElementById(i);
  const fit=()=>{const w=document.querySelector('.bt-wrap');if(w)w.style.transform=`scale(${Math.min(1,(innerWidth-16)/812,(innerHeight-60)/450)})`};fit();addEventListener('resize',fit);
  await host.showContainer('fullscreen');
  const w=$('w'),nef=$('nef'),lux=$('lux'),tor=$('tor'),fl=$('fl'),ban=$('ban'),cv=$('cv'),x=cv.getContext('2d'),pb=$('pb'),tip=$('tip');
  const sm=(a,b,t)=>{t=Math.min(1,Math.max(0,(t-a)/(b-a)));return t*t*(3-2*t)};
  SQ.forEach((q,i)=>{const e=document.createElement('img');e.className='bt-o';e.src=I[q.k+'0']||'';e.style.cssText=`height:${q.h}px;bottom:${22+(i%2)*10}px;left:-140px;z-index:${6-(i%2)}`;w.appendChild(e);q.el=e});
  const X0=70,V=92;
  let shake=0,dust=[],BR=[],curP='',skip=false,hold=0,holdAt=null,cutDone=false;
  const AR=new Image();AR.src=I.arrow1||'';const CL=new Image();CL.src=I.cloud2||I.cloud||'';
  $('bskip').onclick=()=>{skip=true};
  const TX=TIMP+.6;   // 습격이 끝나면 여왕의 휴식 (선글라스 01~10 한 번 → 주스와 부채질 11~30 반복 · 미라가 부채질)
  const pose=t=>{if(t>=TX){const e=(t-TX)*1e3;return e<1e3?nm('anu_e',Math.floor(e/100)):nm('anu_e',10+Math.floor((e-1e3)/100)%20)}
   if(t>=TS){const e=(t-TS)*1e3,h=sumMs(AN.S,0,30)*1e3;return e<h?nm('anu_s',fiA(AN.S,e)):nm('anu_s',22+Math.floor((e-h)/100)%8)}
   if(t>=NEFHIT+.2&&t<NEFHIT+.46)return'anu_h';
   for(const c of CMD)if(t>=c.st&&t<c.st+c.d)return nm(c.c==='F'?'anu_f':'anu_m',fiA(AN[c.c],(t-c.st)*1e3));return'anu_m01'};
  const t0=performance.now();let done;const fin=new Promise(r=>done=r);
  const loop=now=>{
   if(holdAt!==null){requestAnimationFrame(loop);return}
   const t=(now-t0)/1000-hold;
   if(skip||t>=END+1.2){done();return}
   if(!cutDone&&t>=TOR-.3){cutDone=true;holdAt=now;cutinPlay({id:'E008',k:'skill'}).catch(()=>{}).finally(()=>{hold+=(performance.now()-holdAt)/1000;holdAt=null});requestAnimationFrame(loop);return}   // 회오리 직전: 세케무 컷인
   x.clearRect(0,0,760,320);
   const p=pose(t);if(p!==curP){curP=p;if(I[p])nef.src=I[p];nef._pt=t;const ex=p.startsWith('anu_e');nef.style.height=ex?'151.5px':'154px';nef.style.left=ex?'44.8px':'8px'}
   const pb2=Math.max(0,1-(t-(nef._pt||0))/.22);let nx=0;if(p==='anu_h')nx=Math.sin(t*70)*5*Math.max(0,1-(t-nef._pt)/.6);
   nef.style.transform=`translateX(${nx+fwdX(t)}px)`;
   SQ.forEach((q,i)=>{const e=q.el;if(t<q.t0){e.style.opacity=0;return}
    const xp=Math.min(q.xa,X0+(t-q.t0)*V);
    if(xp>=q.xa&&q.arr===null)q.arr=t;
    const hit=t-q.hitT<.45;let fr,lx=0,bob=0,rot=0;e.style.opacity=1;
    if(q.arr!==null){
     if(t>=TIMP){e.style.left=q.xa+'px';if(e._f!==q.k+'0'){e._f=q.k+'0';e.src=I[q.k+'0']||''}e.style.transform='';return}
     const cc=(t-q.arr)*2.2+i*.37,c=cc%1;lx=c<.35?sm(0,.35,c)*34:34*(1-sm(.35,1,c));rot=c<.35?8*sm(0,.35,c):0;bob=c<.35?Math.sin(c/.35*Math.PI)*10:0;
     if(c>=.3&&e._hc!==Math.floor(cc)){e._hc=Math.floor(cc);shake=Math.min(1.6,shake+.35);
      BR.push({x:q.xa+90+Math.random()*30,y:200+Math.random()*40,b:t});for(let j=0;j<5;j++)dust.push({x:q.xa+100,y:265+(Math.random()-.5)*30,vx:(Math.random()-.3)*140,vy:-Math.random()*90,b:t})}
     fr=c<.35?q.k+'2':q.k+'0';e.style.left=(q.xa+lx)+'px'}
    else{e.style.left=xp+'px';fr=hit?('hit_'+q.k):(q.k+(1+Math.floor(t*7+i)%3));bob=hit?0:Math.abs(Math.sin(t*14+i))*3}
    if(e._f!==fr){e._f=fr;e.src=I[fr]||''}
    e.style.transform=`translateY(${-bob}px) rotate(${rot}deg)`});
   for(let j=BR.length-1;j>=0;j--){const c=BR[j],k=(t-c.b)/.55;if(k>=1){BR.splice(j,1);continue}x.save();x.globalAlpha=k<.2?k/.2:1-(k-.2)/.8;const z=80*(0.8+k*.4);x.translate(c.x,c.y);x.rotate(Math.sin(t*30)*.08);x.drawImage(CL,-z/2,-z*.4,z,z*.8);x.restore()}
   const shot=(t1,tx,ty,dur)=>{const f=(t-t1)/dur;if(f<0||f>1)return;const sx=560,sy=150,px=sx+(tx-sx)*f,py=sy+(ty-sy)*f-Math.sin(f*Math.PI)*60;
    x.save();x.translate(px,py);x.rotate(Math.atan2(ty-sy,tx-sx)+(f-.5)*-1.2);x.drawImage(AR,-35,-8.5,70,17);x.restore()};
   ARW.forEach(([t1,i])=>{const q=SQ[i];const tx=Math.min(q.xa,X0+(t1+.5-q.t0)*V)+50;shot(t1,tx,215,.5);if(t>=t1+.5&&q.hitT<t1)q.hitT=t1+.5});
   shot(NEFHIT-.45,80,170,.5);
   if(t>=TOR&&t<TIMP+.5){tor.style.opacity=t>TIMP?Math.max(0,1-(t-TIMP)/.5):1;   // 모래폭풍: 01~16 자람 → 17~24 반복 · 마을 쪽으로 이동
    const e=(t-TOR)*1e3,h=sumMs(AN.X,0,24)*1e3,f=e<h?nm('anu_x',fiA(AN.X,e)):nm('anu_x',16+Math.floor((e-h)/100)%8);
    if(tor._f!==f){tor._f=f;tor.src=I[f]||''}
    const mv=sm(TMOVE,TIMP,t);tor.style.left=(8+fwdX(t)+128.5+mv*250)+'px';
    if(t>TMOVE&&Math.random()<.6)dust.push({x:340+mv*250+Math.random()*60,y:290,vx:(Math.random()-.5)*80,vy:-Math.random()*60,b:t})}
   else tor.style.opacity=0;
   if(t>=TIMP&&!lux._imp){lux._imp=1;shake=3;for(let j=0;j<40;j++)dust.push({x:560+(Math.random()-.5)*120,y:220+(Math.random()-.5)*80,vx:(Math.random()-.5)*300,vy:-Math.random()*200,b:t})}
   fl.style.opacity=t>=TIMP&&t<TIMP+.35?(1-(t-TIMP)/.35)*.8:0;
   shake=Math.max(0,shake-.05);lux.style.transform=`translate(${Math.sin(t*80)*shake*3}px,${Math.cos(t*61)*shake*1.5}px)`;
   for(let i=dust.length-1;i>=0;i--){const d=dust[i],k=(t-d.b)/.8;if(k>=1){dust.splice(i,1);continue}x.fillStyle=`rgba(210,175,110,${(1-k)*.75})`;x.beginPath();x.arc(d.x+d.vx*k,d.y+d.vy*k+k*k*60,5+k*9,0,6.283);x.fill()}
   if(t>TIMP){for(let j=0;j<5;j++){const ph=((t-TIMP)*.4+j/5)%1;x.fillStyle=`rgba(70,60,55,${.35*(1-ph)})`;x.beginPath();x.arc(560+j*30-60+Math.sin(t+j)*8,190-ph*90,14+ph*26,0,6.283);x.fill()}}
   pb.style.width=Math.min(100,t/END*100)+'%';
   tip.textContent=t<TOR-.3?'네프루카가 부하들을 한 무리씩 보내요':t<TIMP?'네프루카의 필살기 — 회오리!':'룩소르 자이라가 휩쓸렸어요';
   const bk=sm(TIMP+.2,TIMP+.6,t);ban.style.opacity=bk;ban.style.transform=`translate(-50%,-50%) scale(${.3+bk*.7})`;
   requestAnimationFrame(loop)};
  requestAnimationFrame(loop);
  await fin;
 }catch(e){err('nefraid',e)}
 document.body.innerHTML='';try{await host.hideContainer()}catch(e){err('close',e)}
 playing=false;
}
/* ---------- 모험가 수성 (adef): 둥지 앞 함정 칸 · 토벌대가 오른쪽에서 걸어와 함정을 밟음 · 우리 근접 무리가 달려나가 맞붙고 원거리는 둥지 앞에서 쏨
   P.sq 우리 무리 대표 · P.esq [{j,n,g,left}] 행군 순서 · P.tr [{s,k,kill,q,side,fq}] 터진 순서 · P.slots 함정 칸 수 */
const ADV_CODE={warrior:'war',monk:'monk',rogue:'rogue',clown:'clown',archer:'arch',mage:'wiz',priest:'pri',sage:'sage'};
const ADV_KO={warrior:'전사',monk:'격투가',rogue:'도적',clown:'광대',archer:'궁수',mage:'마법사',priest:'사제',sage:'현자'};
const ADV_RANGED={archer:1,mage:1,priest:1,sage:1,angel_a:1,angel_m:1};
// 그림 이름: 모험가 e_<직업>_<성별>0~3 · hit_ · atk_ (왼쪽을 봄) / 천사군 angm·angf·angg·anga 0~3 · hit_ · atk_ (오른쪽을 봄 → 뒤집음)
const ANG_SPR={angel:g=>g==='f'?'angf':'angm',angel_g:()=>'angg',angel_a:()=>'anga',angel_m:()=>'angc'};   // angc: 꼬마 천사
function advSpr(q){const a=ANG_SPR[q.j];if(a){const b=a(q.g);q.c=b;q.pre=b;q.hit='hit_'+b;q.atk='atk_'+b;q.fb=true;q.fly=q.j==='angel_a'||q.j==='angel_m'}else{q.pre='e_'+q.c;q.hit='hit_'+q.c;q.atk='atk_'+q.c}return q}
const ARH=152,ARO=(175-ARH)/2;   // 1·2차전 아리엘 그림 높이 (보이는 키 130) · 원래 175 자리의 가운데를 유지
const ADV_H={clown_m:110,clown_f:110,sage_m:110,sage_f:110,angm:100,angf:100,angg:110,anga:100,angc:64};   // 모험가 기본 100 · 광대·현자·큰 천사 110 · 꼬마 천사는 천사 비율 유지
const TRAP_KO={trap_tentacle:'촉수 함정',trap_ankle:'발목 구덩이',trap_pit:'구멍 함정',trap_rock:'낙석 함정',trap_lure:'유인 함정',trap_powder:'화약 통'};
const arielLaugh=()=>{try{if(GH_BASE){const au=new Audio(ghv(GH_BASE+'sfx/ariel_laugh.mp3'));au.volume=.8;au.play().catch(()=>{})}}catch{}};   // 아리엘 웃음소리
async function advDefPlay(P){
 if(playing)return;playing=true;diag.played++;
 const wait=ms=>new Promise(r=>setTimeout(r,ms));
 try{
  ensureHead();
  if(!document.getElementById('bt-style')){const st=document.createElement('style');st.id='bt-style';st.textContent=BT_CSS;document.head.appendChild(st)}
  const W=758,SX=s=>W*(.38+(s-1)*.12),GY=294,EH=74;
  const SEA=P.gr==='sea',NT=(SEA?'ship':'nest')+Math.min(5,Math.max(SEA?2:1,+P.nt||1));
  const NB={desert:'bg_desert',grass:'bg_grass',sea:'bg_sea',beach:'bg_beach',forest:'bg_forest'}[P.gr||'grass']||'';
  const runF=a=>BT_STAND[a]?[a+'1',a+'2',a+'3',a+'4']:BT_STAND0[a]?[a+'0',a+'1',a+'2',a+'3']:[a+'1',a+'1',a+'2',a+'3'];
  const OU=(Array.isArray(P.sq)?P.sq:[]).slice(0,7).map((q,i)=>({a:String(q.a||'gob'),s:q.s||'',p:q.p||'',i}));
  if(!OU.length)OU.push({a:'gob',s:'',p:'',i:0});
  const EN=(Array.isArray(P.esq)?P.esq:[]).slice(0,8).map((q,i)=>advSpr({c:(ADV_CODE[q.j]||'war')+'_'+(q.g==='f'?'f':'m'),j:q.j,g:q.g,n:+q.n||1,left:+q.left||0,rg:!!ADV_RANGED[q.j],i})).map(q=>(q.h=ADV_H[q.c]||100,q));
  const TR=(Array.isArray(P.tr)?P.tr:[]).filter(t=>t&&t.q&&EN[t.q-1]);
  const slots=Math.max(0,Math.min(5,+P.slots||0));
  const good=P.o==='win'||P.o==='great'||P.o==='pyrrhic';
  const names=new Set(['sky',NB,'ground_'+(P.gr||'grass'),NT,'burst','rock','fireball','arrow1','win','lose','trap_tentacle0','trap_tentacle_o1','trap_tentacle_o2','trap_tentacle_o3','trap_tentacle_o4','trap_tentacle_o5','trap_tentacle_a1','trap_tentacle_a2','trap_tentacle_a3','trap_tentacle_a4','trap_tentacle_a5','trap_tentacle_a6','trap_tentacle_a7','trap_tentacle_a8','trap_tentacle_a9','trap_tentacle_a10','trap_ankle0','trap_ankle1','trap_pit0','trap_pit1','trap_rock0','trap_rock1','trap_powder0','trap_powder1','trap_lure0','trap_rockfall','lgrif_idle','lgrif_fly','lgrif_flym','lgrif_atk','lgrif_eat']);
  const ARV=P.aur||P.ar===1;   // 아리엘이 보임: 1차전(하늘만 날아다님) · 2차전(여신의 자비)
  if(ARV)['aur_idle0','aur_idle1','aur_play0','aur_play1','aur_laugh0','aur_laugh1','aur_laugh2','aur_panic','aur_fear0','aur_fear1','aur_zap0','aur_zap1','aur_zap2','aur_zap3','aur_zap4','aur_dizzy','aur_leave0','aur_leave1','aur_leave2','harp0','harp1','harp2','wave_big','trap_ankle0','trap_pit0','trap_rock0','trap_lure0','trap_powder0'].forEach(n=>names.add(n));
  const UJ=P.uj?String(P.uj):'';if(UJ){USRV.names().forEach(n=>names.add(n));SUMV.names(P).forEach(n=>names.add(n))}   // {{user}}도 둥지 앞에서 같이 싸움
  const ARW=P.ar===3;   // 3차전: 전사 아리엘 (그림은 좌우 반전해 둠)
  if(ARW){for(let k=0;k<4;k++)names.add('arw_i'+k);for(let k=1;k<=48;k++)names.add('arw_a'+String(k).padStart(2,'0'));for(let k=10;k<=42;k++)names.add('arw_w'+k);for(let k=1;k<=8;k++)names.add('arw_d'+k);for(let k=0;k<=20;k++)names.add('arw_fx'+String(k).padStart(2,'0'));names.add('arw_h');
   if(good){['ard_fear0','ard_fear1','u_mv1','u_mv2','u_mv3'].forEach(n=>names.add(n));for(let k=0;k<5;k++)names.add('ard_zap'+k);for(let k=1;k<=4;k++)names.add('ard_drop'+k);for(let k=1;k<=30;k++)names.add('ard_fall'+String(k).padStart(2,'0'));for(const k of[1,5,6,7,8,9,10])names.add('ard_sw'+String(k).padStart(2,'0'));for(let k=1;k<=10;k++)names.add('ard_u'+String(k).padStart(2,'0'));names.add('ard_rise');for(let k=1;k<=5;k++)names.add('ard_pulse'+k)}}   // 3차전 승리: 아리엘 패배 연출
  OU.forEach(q=>{runF(q.a).forEach(n=>names.add(n));if(BT_HIT[q.a])names.add(BT_HIT[q.a]);if(q.s)names.add(q.s);if(q.p)names.add(q.p)});
  EN.forEach(q=>{[0,1,2,3].forEach(k=>names.add(q.pre+k));names.add(q.hit);if(q.rg)names.add(q.atk);if(q.j==='angel_a')names.add('arrow_gold');if(q.j==='angel_m')names.add('note')});
  hobNames(names);const U={};await Promise.race([Promise.all([...names].filter(Boolean).map(async n=>{const u=btImg(n);if(u&&await decodeImg(u))U[n]=u})),wait(5000)]);hobFill(U);
  const src=n=>U[n]||'';
  const esrc=(q,f)=>U[q.pre+f]||U[q.pre+'0']||'';
  const IM={};const img=n=>{if(!U[n])return null;if(!IM[n]){IM[n]=new Image();IM[n].src=U[n]}return IM[n]};
  await Promise.race([Promise.all(Object.keys(U).map(n=>{const i=img(n);return i.decode?i.decode().catch(()=>{}):null})),wait(4000)]);   // 처음부터 모두 풀어둠 (처음 쓰는 순간 비지 않게)
  // 우리 무리: 근접은 둥지 앞, 원거리는 그 뒤 · 그림 너비 재기
  const MEL=OU.filter(q=>!q.s),RNG=OU.filter(q=>q.s);
  OU.forEach(q=>{q.h=BT_SZ[q.a]||BT_SZ0});
  await Promise.all(OU.map(q=>new Promise(r=>{const im=new Image();const d=v=>{q.w=v;r()};im.onload=()=>d(q.h*im.naturalWidth/Math.max(1,im.naturalHeight));im.onerror=()=>d(q.h*.8);im.src=src(runF(q.a)[0]);setTimeout(()=>d(q.w||q.h*.8),1500)})));
  RNG.forEach((q,k)=>{q.hx=14+k*30;q.tx=q.hx});
  // 맞붙는 줄 (토벌대 근접 맨 앞) = 첫 함정 칸 · 근접 무리가 없으면 원거리 무리 맨 앞 그림에 닿는 곳 (멀리서 허공에 부딪히지 않게)
  const RFRONT=RNG.length?Math.max(...RNG.map(q=>q.hx+q.w*.82)):0;
  const CX=MEL.length?Math.round(SX(1)):Math.round(Math.max(RFRONT+6,40));
  MEL.forEach((q,k)=>{q.hx=40+k*20;q.tx=Math.max(q.hx+40,CX-4-q.w*.82-k*16)});
  // 토벌대 이동: 함정에 걸리면 한 칸 뒤로 (구멍은 빠졌다가 기어 나옴) · 근접은 맞붙는 줄, 원거리는 그 뒤에서 쏨
  // 아리엘: 오른쪽에서 날아옴(0~1.1) → 오호호(1.1~2.3) → 하프 · 우르르(2.3~) → 파도(3.1~) → 파도 끝나면 연주 멈춤 · 제자리 대기
  const AF=1.1,AL=2.6,CUT=0,TW0=P.aur?AL+.8:.5;   // AL: 필살기 컷인 (다른 컷인과 같음 · 그동안 시간 멈춤)
  const V=118,GAP=72,KB=W*.12,FLY=72;   // FLY: 공중 유닛 높이
  const WVH=175,WVW=Math.round(3482*WVH/218),WVS=1350,TSET=P.aur&&P.tset||{};   // 거대한 파도 한 줄기: 시작 · 높이 · 길이 · 속도(px/초) · 깔아 둔 함정
  const TWD=(W+40+WVW)/WVS,crestX=t=>W+20-(t-TW0)*WVS;   // 물마루(맨 앞) 위치: 오른쪽 → 왼쪽
  const T0=P.aur?TW0+TWD-.5:.4;   // 천사군 행군 시작 (파도 꼬리를 따라옴)
  const hitOf={};TR.forEach((t,ti)=>{hitOf[t.q-1]={t,ti}});
  let mr=0,rr=0;
  EN.forEach(q=>{q.stop=q.rg?Math.min(W-90,CX+150+44*rr++):CX+34*mr++;q.x0=W+40+GAP*q.i;
   const h=hitOf[q.i];
   if(h){q.trap=h.t;q.xs=SX(h.t.s)-EH*.42;q.tHit=T0+(q.x0-q.xs)/V;q.pit=h.t.k==='trap_pit'||h.t.k==='trap_tentacle';q.hold=q.tHit+(h.t.k==='trap_tentacle'?2.4:q.pit?1.9:h.t.k==='trap_lure'?1.6:.8);
    q.dead=q.left<=0&&h.t.kill>=q.n;q.xb=q.xs+KB;q.stop=Math.min(q.stop,q.xb);q.tArr=q.dead?1e9:q.hold+.35+Math.abs(q.xb-q.stop)/V}
   else q.tArr=T0+(q.x0-q.stop)/V});
  TR.forEach(t=>{const q=EN[t.q-1];[t.q-2,t.q].forEach(j=>{const o=EN[j];if(o&&t.side>0)(o.sideT=o.sideT||[]).push(q.tHit)});if(t.fq&&EN[t.fq-1])EN[t.fq-1].burnT=q.tHit+.5});
  const live=EN.filter(q=>!q.dead),arrM=live.filter(q=>!q.rg).map(q=>q.tArr),arrAll=live.map(q=>q.tArr);
  const tFirst=Math.max(2,arrM.length?Math.min(...arrM):arrAll.length?Math.min(...arrAll):3);
  const CH=1.0,tC=tFirst-CH;   // 우리 근접 돌격: 첫 근접 무리가 줄에 닿는 순간 맞닿게
  const TE=Math.max(tFirst+4,(arrAll.length?Math.max(...arrAll):tFirst)+2.6,ARW?Math.max(1.25+(.54+21/20+.6)*(P.a30!=null?2:1)+(48/30+.4)*3,tFirst+48/30+2)+1:0),AD=P.aur&&good?6.4:P.ar===1&&good?3.8:P.ar===3&&good?12.6:0,D0=TE+.4,TB=TE+.6+AD,TR2=TB+2;   // 아리엘 패배 연출 길이
  EN.forEach(q=>{if(!q.dead&&good&&q.left<=0)q.dieT=Math.max(q.tArr,tFirst)+.8+Math.random()*Math.max(.4,TE-.6-Math.max(q.tArr,tFirst)-.8)});
  if(!good)MEL.forEach((q,k)=>{q.dieT=tFirst+1.2+(k+Math.random())*(TE-tFirst-1.6)/Math.max(1,MEL.length)});
  // 발사체: [시각, 출발x,y, 대상 함수, 종류, 비행시간]
  const shots=[];
  RNG.forEach((q,k)=>{for(let s=1.2+k*.4;s<TE-.5;s+=1.25){shots.push({t:s,who:q,side:'us',k:q.s})}});
  live.filter(q=>q.rg&&q.j!=='priest').forEach((q,k)=>{for(let s=q.tArr+.3+k*.3;s<TE-.5;s+=q.j==='sage'?2.2:1.5)shots.push({t:s,who:q,side:'en',k:q.j})});
  const heals=[];live.filter(q=>q.j==='priest').forEach(q=>{for(let s=q.tArr+.8;s<TE-.5;s+=2.4)heals.push(s)});
  // 기록
  const logs=(Array.isArray(P.log)?P.log:[]).slice(0,9),nTL=logs.filter(l=>String(l).startsWith('함정')).length;
  const logT=logs.map((_,i)=>i<nTL&&TR[i]?EN[TR[i].q-1].tHit:tFirst+(i-nTL)*((TE-tFirst-.4)/Math.max(1,logs.length-nTL)));
  const rows=(P.rows||[]).map(r=>`<div class="bt-rc"><span>${esc(r[0])}</span><b class="${esc(r[2]||'')}">${esc(r[1])}</b></div>`).join('');
  const OK={win:'성 공',great:'대성공',lose:'방어 실패',pyrrhic:'상처뿐인 승리'}[P.o]||'';
  document.body.innerHTML=`<div class="bt"><div class="bt-wrap"><div class="bt-card">
<div class="bt-tt"><span id="bx">${P.ang?'천사군 습격':'모험가 습격'}</span><i>~</i><i>!</i></div>
<div class="bt-win${NB&&U[NB]?' bt-nb':''}" id="bw" style="background-image:url('${src(NB&&U[NB]?NB:'sky')}')"><div class="bt-gr" style="background-image:url('${src('ground_'+(P.gr||'grass'))}')"></div>
${ARV?`<div id="bdark" style="position:absolute;inset:0;background:#1b1736;opacity:0;pointer-events:none;z-index:6"></div><img id="bharp" class="bt-o" style="height:46px;z-index:7;transform-origin:50% 100%"><img id="baur" class="bt-o" style="height:${ARH}px;left:${W}px;top:${-21+ARO}px;z-index:7;filter:drop-shadow(0 0 10px rgba(255,220,120,.8));transform:scaleX(-1)">`+(P.aur?`<img id="bwv" class="bt-o" src="${src('wave_big')}" style="left:${W}px;bottom:-14px;height:${WVH}px;width:${WVW}px;max-width:none;z-index:9">`:''):''}<img id="bcave" src="${src(NT)}" style="left:${SEA?0:10}px;bottom:${SEA?22:34}px;width:${SEA?235:190}px;z-index:2">
<canvas id="cv" width="${W}" height="320" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:3"></canvas>
${OU.map((q,i)=>`<img id="bo${i}" style="height:${q.h}px;bottom:${q.s?34:26+(i%2)*8}px;z-index:${q.s?4:6-(i%2)};transform-origin:50% 100%">`).join('')}
${EN.map((q,i)=>`<img id="be${i}" style="height:${q.h}px;bottom:${26+(i%2)*9}px;z-index:${6-(i%2)};transform-origin:50% 100%"><span class="bt-bn" id="bfx${i}" style="opacity:0;background:#fff6e2;color:#c0262a;border-color:#6b4a2b"></span>`).join('')}
<canvas id="cv2" width="${W}" height="320" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:8"></canvas>
<img id="brk" class="bt-o" src="${src('trap_rockfall')||src('rock')}" style="width:${U.trap_rockfall?84:96}px;z-index:9">${TR.map((t,ti)=>t.k==='trap_lure'?`<img id="bgr${ti}" class="bt-o" style="width:124px;z-index:9">`:'').join('')}<img id="bfb" class="bt-o" src="${src('fireball')}" style="width:130px;z-index:9"><img id="bbu" class="bt-o" src="${src('burst')}" style="width:90px;z-index:9">
<div id="fl" style="position:absolute;inset:0;background:#fff3c4;opacity:0;pointer-events:none;z-index:10"></div>
<img id="bban" class="bt-ban" src="${src(good?'win':'lose')}"><div class="bt-big" id="bbig" style="color:${good?'#d08a1c':'#c0462e'}">${OK}</div><div class="bt-log" id="blog"></div></div>
<div id="bload"><div class="bt-bar"><div class="bt-fill" id="bfill"></div><span class="bt-pct" id="bpct">0%</span></div><div class="bt-tip" id="btip"></div></div>
<div class="bt-res" id="bres"><div class="bt-rs">${rows}</div><div class="bt-badge${good?' ok':''}">${esc(P.badge||'')}</div><button class="bt-ok" id="bok">확인</button></div>
<button class="bt-skip" id="bskip">건너뛰기 ›</button>
</div></div></div>`;
  const $=i=>document.getElementById(i);
  const fit=()=>{const w=document.querySelector('.bt-wrap');if(w)w.style.transform=`scale(${Math.min(1,(innerWidth-16)/812,(innerHeight-60)/($('bres')&&$('bres').style.display==='block'?620:470))})`};fit();addEventListener('resize',fit);
  await host.showContainer('fullscreen');
  const x=$('cv').getContext('2d'),y=$('cv2').getContext('2d'),fl=$('fl'),RK2=$('brk'),FB=$('bfb'),BU=$('bbu');
  const sm=(a,b,t)=>{t=Math.min(1,Math.max(0,(t-a)/(b-a)));return t*t*(3-2*t)};
  const mv=(a,b,p)=>a+(b-a)*Math.min(1,Math.max(0,p));
  // 근접 들이받기 (바르가스전과 같은 박자): 앞으로 튀어 나갔다 돌아옴 · 살짝 뜀 · 기울어짐
  const bump=(s,t0,ph)=>{const cc=(s-t0)*2.2+ph,n=Math.floor(cc),c=cc-n,h=Math.sin(n*12.9898+ph*78.233)*43758.5453,f=h-Math.floor(h);
   return{lx:c<.35?sm(0,.35,c)*30:30*(1-sm(.35,1,c)),rot:c<.35?8*sm(0,.35,c):0,bob:c<.35?Math.sin(c/.35*Math.PI)*10:0,on:c<.35,th:c>=.3&&c<.42,n,c,jx:(f-.5)*30,jy:f*36}};
  const HFX=[];const hitFx=(x0,y0,t,k)=>HFX.push({x:x0,y:y0,t,k:k||1});   // 맞은 자리: 번쩍이는 별
  const finish=new Promise(res=>{$('bok').onclick=()=>res()});
  let skip=false;$('bskip').onclick=()=>{skip=true};
  const dust=[];let shake=0;
  const puff=(px,py,n,col,sp,t)=>{for(let j=0;j<n;j++)dust.push({x:px,y:py,vx:(Math.random()-.5)*(sp||160),vy:-Math.random()*(sp||110)*.7,b:t,c:col||'215,180,120'})};
  // 토벌대 위치 (함정 → 밀림/빠짐 → 제자리로)
  const posE=(q,t)=>{if(t<T0)return q.x0;
   if(!q.trap)return Math.max(q.stop,q.x0-(t-T0)*V);
   if(t<q.tHit)return q.x0-(t-T0)*V;
   if(q.pit){if(t<q.hold)return q.xs;if(t<q.hold+.35)return mv(q.xs,q.xb,(t-q.hold)/.35);}
   else if(t<q.tHit+.3)return q.xs+KB*sm(q.tHit,q.tHit+.3,t);
   if(t<q.hold+.35||q.dead)return q.xb;
   const d=q.stop-q.xb,p=(t-q.hold-.35)*V;return Math.abs(d)<=p?q.stop:q.xb+Math.sign(d)*p};
  const enX={},ouX={};
  // 3차전 전사 아리엘 (2차전 아리엘과 같은 자리·같은 키): 대기 아리엘0~3 · 필살기 대시 1~4 돌진 → 이펙트 → 5~8 제자리로 · 일반 공격 48장 + 물 33장(목표까지 날아가 사라짐) · 이기면 맞고 땅으로
  const AWS=135,AFPS=30,AATK=48/AFPS,ADL=.54+21/20+.6,AN=[];   // ADL: 필살기 대시 길이
  const ASP=[AF+.15];if(ARW&&P.a30!=null)ASP.push(Math.max(ASP[0]+ADL+AATK+.6,Math.min(TE-ADL-.8,tFirst+P.a30*(TE-tFirst))));   // 1회차 · 2회차(체력 30%)
  if(ARW)for(let s=ASP[0]+ADL+.3;s<TE-AATK;s+=AATK+.4){if(ASP[1]!=null&&s+AATK+.6>ASP[1]&&s<ASP[1]+ADL){s=ASP[1]+ADL+.3-(AATK+.4);continue}AN.push(s)}
  const AWW=1330*AWS/1254*2.5,AWK=AWW/1330,AWV=119*AWW/1330,AWP=[[757,513],[670,596],[579,681],[488,769],[413,841],[351,899],[307,941],[258,986],[204,1022],[156,1040],[113,1052]];   // 물: 아리엘 그림과 같은 배율 · 날아가는 물덩이 자리(원본 기준)
  let arwLast=null;const arwPic=(n,cx,cy,sz,al)=>{let im=img(n);if(!im||!im.complete||!im.naturalWidth){if(n.startsWith('arw_a')||n.startsWith('arw_i'))im=arwLast;if(!im)return}else if(n.startsWith('arw_a')||n.startsWith('arw_i'))arwLast=im;const w=sz||AWS,h=w*im.naturalHeight/im.naturalWidth;y.save();y.globalAlpha=al??1;y.drawImage(im,cx-w/2,cy-h/2,w,h);y.restore()};
  const arwFront=()=>{let b=null;for(const q of(MEL.length?MEL:OU)){const x0=(ouX[q.i]??q.hx)+q.w;if(!b||x0>b.x)b={q,x:x0}}return b.q};   // 맨 앞 우리 무리
  const arwTgt=()=>{const q=arwFront();return[(ouX[q.i]??q.hx)+q.w*.5,GY-q.h*.5]};
  // 그림을 원본 좌표의 한 점(px,py)을 기준으로 놓고 돌려 그림 (원본 한 변 SW · 배율 k · 각도 rot)
  const arwRot=(n,SW,px,py,x0,y0,k,rot,al)=>{const im=img(n);if(!im||!im.complete||!im.naturalWidth)return;const s=im.naturalWidth/SW;y.save();y.globalAlpha=al??1;y.translate(x0,y0);if(rot)y.rotate(rot);y.scale(k,k);y.drawImage(im,-px,-py,SW,im.naturalHeight/s);y.restore()};
  // 대시 그림: 몸 무게중심 · 그려진 방향(도) · 서 있는 몸과 같은 크기가 되는 배율 (그려진 면적 기준)
  const ADC={1:[632,542,0,1],2:[664,577,151,1.15],3:[582,644,152,1.97],4:[592,645,152,2.09],5:[687,575,151,1.92],6:[665,551,133,1.11],7:[640,547,0,1],8:[632,542,0,1]};
  const AK=AWS/1254;   // 원본 → 화면
  // 공격 이펙트 (움직이는 그림 21장 · 원래 박자: 1~20장 1/60초씩 → 21장 0.68초) · 꽂힌 몸과 같은 배율
  const AFX=21/20;   // 공격 이펙트: 원래 박자(1/60초)의 3배 느리게 1/20초씩 21장 → 끝나면 바로 돌아옴
  const arwFx=(d,tg)=>{const e=d-.54;if(e<0||e>=AFX)return;const k=Math.min(20,Math.floor(e*20));arwRot('arw_fx'+String(k).padStart(2,'0'),1254,627,627,tg[0],tg[1],AK*ADC[4][3]*2,0)};
  const ADR=.54+AFX;   // 돌아오기 시작 (이펙트가 다 끝난 뒤)
  // 3차전 아리엘 패배: 공포 → 번개 → 검이 먼저 떨어짐 → 아리엘 추락 · 기절 → 하늘이 계속 우르릉 → {{user}}가 다가와 검을 주워 하늘로 던짐 → 검에 번개
  const AGRD=GY+2,cvO=(n,SW,ox,oy,al)=>{const im=img(n);if(!im||!im.complete||!im.naturalWidth)return;y.save();y.globalAlpha=al??1;y.drawImage(im,ox,oy,SW*AK,SW*AK*im.naturalHeight/im.naturalWidth);y.restore()};   // 원본 캔버스 왼쪽 위 기준 (아리엘 그림과 같은 배율)
  const bolt=(x0,x1,y1,w,a)=>{y.save();y.globalAlpha=a??1;y.strokeStyle='rgba(255,250,200,.95)';y.shadowColor='#fff27a';y.shadowBlur=18;y.lineWidth=w||4;y.beginPath();let px=x0,py=-10;y.moveTo(px,py);const n=Math.max(4,Math.round(y1/16));for(let i=1;i<=n;i++){py=-10+(y1+10)*i/n;px=mv(x0,x1,i/n)+(i<n?(Math.random()-.5)*30:0);y.lineTo(px,py)}y.stroke();y.restore()};
  const ADC0={1:[644,685],2:[643,851],3:[664,1069],4:[639,1115]};   // 떨어지는 검 그림 가운데 (원본 · 반전 뒤)
  const KU=AK*1015/2032;   // {{user}}·검 그림 배율: 땅의 검이 아리엘이 떨어뜨린 검과 같은 크기
  const cvU=(n,ox,oy)=>{const im=img(n);if(!im||!im.complete||!im.naturalWidth)return;y.drawImage(im,ox,oy,2560*KU,2880*KU)};
  const arwLose=(t,bx,by)=>{const d=t-D0,oX=bx-627*AK,oY=by-627*AK;
   const dyD=AGRD-(oY+1221*AK),dyA=AGRD-(oY+1199*AK),SH=-130;   // 검은 아리엘보다 한 칸(130px) 앞에 떨어짐
   const T1=4.3,T2=T1+3.4,TP=[.22,.38,.3,.3,.38,.3,.38,.38,.5];let k=0,e=d-T2;if(d>=T2){k=1;for(const u of TP){if(e<u)break;e-=u;k++}k=Math.min(10,k)}
   const dk=.5*sm(.3,.9,d)*(1-(k>=8?sm(0,1,e+(k>8?1:0)):0));if(dk>0){y.save();y.globalAlpha=dk;y.fillStyle='#14122a';y.fillRect(0,0,W,320);y.restore()}   // 하늘이 어두워짐 → 검에 번개가 친 뒤 밝아짐
   if(d>=.4&&d<1.2)shake=Math.max(shake,.9);if(d>=3.5&&k<6&&Math.sin(d*5.3)>.55)shake=Math.max(shake,1);   // 우르르릉 (번개 칠 때까지 계속)
   if(d>=3.6&&k<6&&Math.random()<.05){fl.style.opacity=.25;bolt(bx+(Math.random()-.5)*300,bx+(Math.random()-.5)*300,40+Math.random()*60,2,.7)}   // 번개를 더 떨어뜨리려고 번쩍
   // 아리엘
   let af,ay=oY,ax=oX;
   if(d<1.2){af='ard_fear'+Math.floor(d*8)%2;ax+=Math.sin(d*40)*2}
   else if(d<2.1){af='ard_zap'+Math.floor((d-1.2)*14)%5;ax+=Math.sin(d*60)*3;if(d<1.3)fl.style.opacity=.85;if(!P._azp){P._azp=1;shake=2.6}bolt(bx-10,bx-6,by,4);bolt(bx+14,bx+20,by-10,3)}
   else if(d<3)af='ard_fall'+String(1+Math.min(7,Math.floor((d-2.1)/.9*8))).padStart(2,'0');   // 지지직 (검 먼저 떨어짐)
   else if(d<3.55){const q=(d-3)/.55;af='ard_fall'+String(9+Math.min(10,Math.floor(q*11))).padStart(2,'0');ay=oY+dyA*q*q}
   else{ay=oY+dyA;af='ard_fall'+String(Math.min(30,20+Math.floor((d-3.55)/.06))).padStart(2,'0');if(!P._afl){P._afl=1;shake=Math.max(shake,2.2);puff(bx,AGRD,16,'215,180,120',220,t)}
    if(k>=6&&e>=.3||k>6)af='ard_pulse'+(1+Math.floor(t*8)%5);else if(k>=4)af='ard_rise'}   // {{user}}가 검을 든 걸 보고 몸을 일으킴 → 자기를 지켜주자 하트눈
   cvO(af,1254,ax,ay);
   // 검: 빙글빙글 돌며 한 칸 앞에 떨어짐
   const LX=oX+SH,LY=oY+dyD;   // 땅에 놓인 검 그림(원본 캔버스) 왼쪽 위
   if(d>=2.1&&k<2){if(d<3){const q=(d-2.1)/.9,n=q<.2?1:q<.55?2:3,c=ADC0[n],cx=mv(oX+c[0]*AK,LX+ADC0[4][0]*AK,q),cy=mv(oY+c[1]*AK,LY+ADC0[4][1]*AK,q*q)-Math.sin(q*Math.PI)*30;arwRot('ard_drop'+n,1254,c[0],c[1],cx,cy,AK,q*Math.PI*4)}
    else{cvO('ard_drop4',1254,LX,LY);if(!P._adl){P._adl=1;shake=Math.max(shake,1.2);puff(LX+ADC0[4][0]*AK,AGRD,10,'255,220,120',180,t)}}}
   // {{user}}: 천천히 걸어옴 → 줍기 → 던지기 → 검에 번개
   const U0=[LX+132*AK-284*KU,LY+1221*AK-2854*KU],UX=U0[0]+(2560-1311)*KU;   // 땅에 놓인 검이 정확히 겹치는 자리
   if(d>=T1&&d<T2){const q=(d-T1)/(T2-T1),mi=img('u_mv'+(1+Math.floor(d*6)%3));if(mi&&mi.naturalWidth){const h=mi.naturalHeight/2,w=mi.naturalWidth/2;y.drawImage(mi,mv(USV?USX:-60,UX,q)-w/2,AGRD+2-h,w,h)}}   // 전투와 같은 크기 (그림의 절반)
   else if(d>=T2){cvU('ard_u'+String(k).padStart(2,'0'),U0[0],U0[1]);
    const sw=k===1?1:k<=4?0:k;if(sw)cvU('ard_sw'+String(sw).padStart(2,'0'),U0[0],U0[1]);
    if(k===6||k===7){const sx=U0[0]+1275*KU,sy=U0[1]+990*KU;bolt(sx-20,sx,sy,6);bolt(sx+25,sx+4,sy,4);if(!P._asb){P._asb=1;fl.style.opacity=.9;shake=2.8}}   // 검 위로 번개
    if(k===9&&!P._asl){P._asl=1;shake=Math.max(shake,1.4);puff(UX,AGRD,10,'255,240,150',200,t)}}};
  const arwDraw=t=>{
   let L=W-170,bob=Math.sin(t*2.2)*6;   // 2차전 아리엘과 같은 자리 (왼쪽 W-170 · 위 -21 · 키 175 그림 기준)
   if(t<AF){const p=sm(0,AF,t);L=mv(W+40,W-170,p);bob+=-Math.sin(p*Math.PI)*24}   // 2차전처럼 날아 들어옴
   const bx=L+10.3+78,by=1+78+bob;   // 가운데는 원래(156) 자리 그대로
  let f='arw_i'+[0,1,2,3,2,1][Math.floor(t*6)%6],cx=bx,cy=by,wd=null;
   if(good&&t>=D0){arwLose(t,bx,by);return}   // 우리가 이김: 아리엘 패배 연출
   let d=-1,di=0;for(let i=0;i<ASP.length;i++){const e=t-ASP[i];if(e>=0&&e<ADL){d=e;di=i}}   // 필살기 대시 (회차별)
   if(d>=0&&d<ADR+.6){const tg=arwTgt(),at=p=>[mv(bx,tg[0],p),mv(by,tg[1],p)];let p=0;   // 필살기 대시
    let n=1;if(d<.12)n=1;else if(d<.24)n=2;
    else if(d<.54){p=(d-.24)/.3;n=d<.39?3:4}   // 돌진 (1~4)
    else if(d<ADR){n=0;f=null}   // 공격 이펙트가 나오는 동안은 대시가 안 보임 → 끝나면 다시 나타나 돌아감
    else if(d<ADR+.3){p=1-(d-ADR)/.3;n=d<ADR+.15?5:6}   // 제자리로 (5~8)
    else if(d<ADR+.56)n=d<ADR+.42?7:8;
    else n=0;
    if(n){const[ox,oy]=at(p),c=ADC[n],ang=Math.atan2(tg[1]-by,tg[0]-bx)*180/Math.PI;let rot=0;
     if(c[2]){let dd=ang-c[2];while(dd>90)dd-=180;while(dd<-90)dd+=180;rot=dd*Math.PI/180}   // 그려진 방향을 실제로 날아가는 방향에 맞춤
     if(n===1||n===7||n===8)arwRot('arw_d'+n,1254,627,627,bx,by,AK,0);   // 서 있는 그림: 기본 위치 그대로
     else{const B=[bx+5*AK,by-85*AK];arwRot('arw_d'+n,1254,c[0],c[1],mv(B[0],tg[0],p),mv(B[1],tg[1],p),AK*c[3],rot)}   // 몸 무게중심이 길을 따라감
     f=null}
    arwFx(d,tg);   // 쓰러 들어가면 이펙트 (아리엘과 같은 배율)
    if(d>=.54&&!P['_aws'+di]){P['_aws'+di]=1;shake=Math.max(shake,2.4);hitFx(tg[0],tg[1],t,2);puff(tg[0],GY,14,'255,220,120',240,t);OU.forEach(q=>{meleeHit['o'+q.i]=t})}}
   for(const s of AN){const e=t-s;if(e<0)continue;   // 일반 공격 48장 + 물 효과
    if(e<AATK)f='arw_a'+String(1+Math.min(47,Math.floor(e*AFPS))).padStart(2,'0');
    const hx=bx-AWS/2+AWS*.22,hy=by-AWS/2+AWS*.55,tg=arwTgt(),L=Math.hypot(tg[0]-hx,tg[1]-hy),TT=L/(AWV*AFPS),e1=22/AFPS,e2=e1+TT,e3=e2+7/AFPS;   // 모으기 · 날아감 · 맞고 흩어짐
    if(e>=e3)continue;let wk,q=0;
    if(e<e1)wk=Math.floor(e*AFPS);
    else if(e<e2){const j=Math.floor((e-e1)*AFPS);wk=j<1?22:23+(j-1)%3;q=(e-e1)/TT}   // 물덩이 32장 → 33~35장 되풀이하며 그림 속 속도 그대로
    else{wk=26+Math.min(6,Math.floor((e-e2)*AFPS));q=1}   // 36~42장: 맞은 자리에서 흩어짐
    const im=img('arw_w'+(10+wk));
    if(im&&im.naturalWidth){if(wk<22)wd=[im,hx-977*AWK,hy-334*AWK];
     else{let dd=Math.atan2(tg[1]-hy,tg[0]-hx)*180/Math.PI-140.3;while(dd>180)dd-=360;while(dd<-180)dd+=360;wd=[im,0,0,mv(hx,tg[0],q),mv(hy,tg[1],q),AWP[wk-22],dd*Math.PI/180]}}
    if(e>=e2&&!AN['h'+s]){AN['h'+s]=1;hitFx(tg[0],tg[1],t,1.2);shake=Math.max(shake,1);meleeHit['o'+arwFront().i]=t}}
   if(f)arwPic(f,cx,cy);if(wd){if(wd.length>3){const im=wd[0],s=im.naturalWidth/1330;y.save();y.translate(wd[3],wd[4]);y.rotate(wd[6]);y.scale(AWK,AWK);y.drawImage(im,-wd[5][0],-wd[5][1],1330,im.naturalHeight/s);y.restore()}else y.drawImage(wd[0],wd[1],wd[2],AWW,AWW*wd[0].naturalHeight/wd[0].naturalWidth)}};
  // {{user}} · 직업 스킬 (마나 폭주 · 자동 포탑 …)
  const USX=170,UEX=()=>{let f=null;for(const q of EN){const X=enX[q.i];if(X==null||q.dead||(q.dieT&&tNow>=q.dieT)||tNow<T0)continue;if(f===null||X<f)f=X}return(f??CX+120)+30};let tNow=0;
  const USK2=(Array.isArray(P.usk)?P.usk:[]).map(k=>({t:tFirst+.2,k}));   // 스킬은 맞붙는 순간
  const USV=UJ?USRV.make({U,P,good,X0:USX,XF:USX,tCharge:tC,tMelee:tFirst,FR:()=>{const m=MS.enM||[];return m.length?Math.min(...m.map(q=>MS.en[q.i])):null},tEnd:TE,tRes:TR2,SKE:USK2,rd:1.6,ex:CX+140}):null;
  const SMV=UJ?SUMV.make(P,{vhits:[],head:(s,Hh)=>USV.head(s,Hh),vil:()=>{const live=EN.filter(q=>enX[q.i]!=null&&!q.dead&&!(q.dieT&&tNow>=q.dieT)&&tNow>=T0);if(!live.length)return null;const a=Math.min(...live.map(q=>enX[q.i])),b=Math.max(...live.map(q=>enX[q.i]+74));return[(a+b)/2,GY-40,b-a,80]},ske:USK2,maxR:4,ex:CX+140,nest:SEA?null:{t:+String(NT).replace(/\D/g,''),L:10,B:34,k:190/480},U,T0:tFirst,RL:1.6,tEnd:TE,VX:CX+60,AX:CX,gpos:()=>[]}):null;
  let smt=null;if(SMV){smt=document.createElement('canvas');smt.width=W;smt.height=320;smt.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:2';$('bw').appendChild(smt)}   // 기지 변화 (포탑) 층: 둥지 위
  let hold=0,holdAt=null,cutDone=false;
  // 근접 접촉 판정: 매 프레임 실제 위치로 줄을 세움 · 상대 앞면에 닿았을 때만 휘두름 · 앞이 쓰러지면 뒤가 채움
  const MS={last:null,our:{},en:{},line:null};
  const ewOf=q=>{const e=$('be'+q.i);if(e&&e.offsetWidth>4)q.ew=e.offsetWidth;return q.ew||q.h*.9};
  function meleeSim(t){const dt=MS.last==null?0:Math.min(.1,Math.max(0,t-MS.last));MS.last=t;
   const alv=q=>!(q.dieT&&t>=q.dieT);
   const ourM=MEL.filter(q=>alv(q)&&t>=tFirst),enM=live.filter(q=>!q.rg&&!q.fly&&alv(q)&&t>=q.tArr),enR=live.filter(q=>(q.rg||q.fly)&&alv(q)&&t>=T0);
   const step=(cur,want,sp)=>cur==null?want:cur+Math.max(-sp*dt,Math.min(sp*dt,want-cur));
   // 우리 맨 앞 (오른쪽 끝) · 적 맨 앞 (왼쪽 끝)
   const ourFront=ourM.length?Math.max(...ourM.map(q=>(MS.our[q.i]??q.tx)+q.w*.95)):(RNG.length?RFRONT:182);
   const enFront=enM.length?Math.min(...enM.map(q=>MS.en[q.i]??posE(q,t))):null;
   // 적 근접: 도착 순서대로 우리 맨 앞에 닿는 자리 + 34px씩 뒤로
   enM.sort((a,b)=>a.stop-b.stop).forEach((q,r)=>{const want=ourFront-6-(r%4)*14+Math.floor(r/4)*18;MS.en[q.i]=step(MS.en[q.i]??posE(q,t),want,V);q.rk=r;q.cont=Math.abs(MS.en[q.i]-want)<3&&(ourM.length>0||RNG.length>0)});   // 줄 서지 않고 우리 쪽으로 겹쳐 들어와 모두 맞붙음
   // 우리 근접: 적 근접 맨 앞에 닿음 (없으면 남은 적 원거리 쪽으로 걸어감) · 16px씩 뒤로
   const tgtL=enFront!=null?enFront:(enR.length&&t<TE?Math.min(...enR.map(q=>enX[q.i]??W)):null);
   ourM.forEach((q,r)=>{const hold=q.tx,want=tgtL!=null?Math.min(enFront!=null?hold+40:W-80,tgtL+6-q.w*.95+(r%4)*12-Math.floor(r/4)*16):hold;MS.our[q.i]=step(MS.our[q.i]??hold,want,150);q.rk=r;q.cont=tgtL!=null&&(tgtL-(MS.our[q.i]+q.w*.95))<10+(r%4)*12});
   MS.enM=enM;MS.ourM=ourM}
  const t0=performance.now();let done=false,fx={},meleeHit={};
  const frame=now=>{
   if(done)return;
   if(holdAt!==null){requestAnimationFrame(frame);return}
   let t=(now-t0)/1000-hold;if(skip)t=Math.max(t,TR2+.01);
   if(ARW&&!skip){const i=ASP.findIndex((s,k)=>t>=s-.1&&!P['_ci'+k]);if(i>=0){P['_ci'+i]=1;holdAt=now;cutinPlay({id:i?'ARIELB':'ARIELA',k:'skill'}).catch(e=>err('cutin',e)).finally(()=>{hold+=(performance.now()-holdAt)/1000;holdAt=null});requestAnimationFrame(frame);return}}   // 아리엘 필살기 컷인 (여신의 이름으로! · 벌하리라!)
   if(P.aur&&!cutDone&&t>=AL&&!skip){cutDone=true;holdAt=now;cutinPlay({id:'AURIEL',k:'skill'}).catch(e=>err('cutin',e)).finally(()=>{hold+=(performance.now()-holdAt)/1000;holdAt=null});requestAnimationFrame(frame);return}   // 여신의 자비 컷인
   x.clearRect(0,0,W,320);y.clearRect(0,0,W,320);
   const fight=t>=tFirst&&t<TE;
   // 함정 칸 · 안 터진 함정은 흙더미 · 터진 구멍은 시커먼 구덩이
   // 아리엘의 파도: 지나간 칸의 함정은 젖어서 고장
   if(P.aur)for(let s=1;s<=slots;s++){const k=TSET[String(s)];if(!k)continue;const sx=SX(s),ti=img(k+'0'),TW={trap_ankle:84,trap_pit:100,trap_rock:62,trap_powder:76,trap_lure:46,trap_tentacle:90}[k]||70;
    if(ti&&ti.complete&&ti.naturalWidth){const br=t>=TW0&&crestX(t)<sx,h=TW*ti.naturalHeight/ti.naturalWidth;x.save();if(br){x.filter='grayscale(.85) brightness(.6)';x.translate(sx,GY+6);x.rotate(-.12);x.translate(-sx,-(GY+6))}
     x.drawImage(ti,sx-TW/2,GY+6-h,TW,h);x.restore();if(br){x.fillStyle='rgba(90,150,210,.35)';x.beginPath();x.ellipse(sx,GY+2,34,7,0,0,6.283);x.fill()}}}
   for(let s=1;s<=slots;s++){const sx=SX(s),tr=TR.find(z=>z.s===s),gone=tr&&t>=EN[tr.q-1].tHit;
    // 함정 그림: [폭, 바닥 보정] · 0 = 밟기 전, 1 = 밟은 뒤 (유인 고기는 그리폰이 물고 가면 남는 것 없음)
    const TW={trap_ankle:[84,8],trap_pit:[100,6],trap_rock:[62,5],trap_powder:[76,8],trap_lure:[46,6],trap_tentacle:[90,1]}[tr&&tr.k];   // 촉수: 288x158 · 지면 (144,154)
    const lureGone=tr&&tr.k==='trap_lure'&&t>=EN[tr.q-1].tHit+2.25;
    const tdt=tr&&tr.k==='trap_tentacle'?t-EN[tr.q-1].tHit:0,tentGone=false;
    // 촉수: 덮개 열림 Open 1~5 (70·60·60·70·90ms) → 촉수 반복 Active 1~10 (120ms) → 무리가 올라올 때 Open 5~1 (90·70·60·60·70ms)로 닫힘 → 닫힌 덮개 유지
    const tentF=d=>{const O=[.07,.13,.19,.26,.35];if(d<0)return'trap_tentacle0';if(d<.35)return'trap_tentacle_o'+(1+O.findIndex(v=>d<v));if(d<2.05)return'trap_tentacle_a'+(1+Math.floor((d-.35)/.12)%10);const c=d-2.05,R=[.09,.16,.22,.28,.35];if(c<.35)return'trap_tentacle_o'+(5-R.findIndex(v=>c<v));return'trap_tentacle0'};
    const ti=TW&&!lureGone&&!tentGone&&img(tr.k==='trap_tentacle'?tentF(gone?tdt:-1):tr.k+(gone&&tr.k!=='trap_lure'?1:0));
    if(TW&&(lureGone||tentGone)){}
    else if(ti&&ti.complete&&ti.naturalWidth){const w=TW[0],h=w*ti.naturalHeight/ti.naturalWidth;x.drawImage(ti,sx-w/2,GY+TW[1]-h,w,h)}
    else if(tr&&!gone){x.fillStyle='rgba(90,60,30,.9)';x.beginPath();x.ellipse(sx,GY-2,20,7,0,0,6.283);x.fill();x.fillStyle='rgba(130,95,55,.9)';x.beginPath();x.ellipse(sx,GY-5,12,5,0,0,6.283);x.fill()}
    else if(tr&&gone&&!TW){x.fillStyle='rgba(60,40,20,.45)';x.beginPath();x.ellipse(sx,GY+1,22,6,0,0,6.283);x.fill()}}
   // 함정 터짐
   let buOn=false,flOn=false;
   TR.forEach((tr,ti)=>{const q=EN[tr.q-1],dt=t-q.tHit,sx=SX(tr.s);
    if(dt>=0&&!fx[ti]){fx[ti]=1;shake=Math.min(2.4,shake+(tr.k==='trap_powder'?2.4:tr.k==='trap_rock'?1.6:.7));
     puff(sx,GY-10,tr.k==='trap_powder'?30:tr.k==='trap_pit'?18:12,tr.k==='trap_tentacle'?'200,110,200':tr.k==='trap_ankle'?'120,190,70':tr.k==='trap_powder'?'255,140,40':tr.k==='trap_lure'?'230,110,140':'200,165,110',tr.k==='trap_powder'?320:150,t)}
    if(tr.k==='trap_rock'){const k=(t-(q.tHit-.35))/.35;RK2.style.opacity=k>=0&&dt<.5?1:0;if(k>=0&&dt<.5){RK2.style.left=(sx-48)+'px';RK2.style.top=(Math.min(1,k)*(U.trap_rockfall?225:190)-(U.trap_rockfall?80:60))+'px';RK2.style.transform=U.trap_rockfall?`rotate(${k*25}deg)`:`rotate(${k*200}deg)`}}
    if(tr.k==='trap_powder'){const on=dt>=0&&dt<.6;FB.style.opacity=on?1-dt/.6:0;if(on){FB.style.left=(sx-65)+'px';FB.style.top='150px';FB.style.transform=`scale(${.4+dt*1.8})`}
     if(dt>=0&&dt<.35){fl.style.opacity=(1-dt/.35)*.7;flOn=true}
     if(dt>=0&&dt<2.2)for(let j=0;j<4;j++){const ph=((t*1.7+j/4)%1);y.fillStyle=`rgba(255,${120+j*25},30,${.55*(1-ph)})`;y.beginPath();y.arc(sx-18+j*12+Math.sin(t*9+j)*4,GY-6-ph*34,9-ph*5,0,6.283);y.fill()}}
    if(tr.k==='trap_ankle'&&dt>=0&&dt<.35){buOn=true;BU.style.opacity=1-dt/.35;BU.style.left=(sx-45)+'px';BU.style.top='196px'}
    if(tr.k==='trap_lure'&&dt>=0&&dt<1.5&&dt%.5<.28){const c=dt%.5;buOn=true;BU.style.opacity=1-c/.28;BU.style.left=((enX[q.i]??sx)-28)+'px';BU.style.top='200px'}
    if(tr.k==='trap_lure'){const g=$('bgr'+ti);if(g&&U.lgrif_fly){const gw=124,gh=gw*285/400,ly=320-24-gh,ex=x0=>(x0??q.xs)-gw+34,mx=sx-gw*.8;let gx,gy=ly,fr,op=1;
      if(dt<-.75||dt>=3.2)op=0;
      else if(dt<0){const p=sm(-.75,0,dt);gx=mv(sx-330,ex(q.xs),p);gy=mv(-gh-10,ly,p)-Math.sin(p*Math.PI)*20;fr='lgrif_fly'}
      else if(dt<1.5){const n=Math.floor(dt/.5),c=dt%.5;gx=ex(enX[q.i])+(c<.28?Math.sin(c/.28*Math.PI)*20:0);gy=ly-(c<.28?Math.sin(c/.28*Math.PI)*8:0);fr=c<.28?'lgrif_atk':'lgrif_idle';
       if(g._n!==n&&c<.1){g._n=n;shake=Math.min(1.6,shake+.5);puff((enX[q.i]??sx)+20,GY-40,6,null,150,t)}}   // 할퀼 때마다 흔들림·먼지
      else if(dt<1.75){const p=sm(1.5,1.75,dt);gx=mv(ex(enX[q.i]),mx,p);gy=ly-Math.sin(p*Math.PI)*22;fr='lgrif_fly'}
      else if(dt<2.25){gx=mx;fr='lgrif_eat'}
      else{const p=(dt-2.25)/.95;gx=mv(mx,mx-330,p);gy=mv(ly,-gh-30,sm(0,1,p));fr='lgrif_flym';op=1-sm(.75,1,p)}
      if(fr==='lgrif_idle'&&!U.lgrif_idle)fr='lgrif_atk';
      g.style.opacity=op;if(op>0){if(g._f!==fr){g._f=fr;g.src=src(fr)}g.style.left=gx+'px';g.style.top=gy+'px'}}}
    if(tr.k==='trap_lure'&&dt>=0&&dt<2.6){const qx=(enX[q.i]??sx)+37;for(let j=0;j<3;j++){const a=t*5+j*2.09;y.fillStyle='#ffd23a';y.beginPath();y.arc(qx+Math.cos(a)*18,GY-q.h-18+Math.sin(a)*6,4,0,6.283);y.fill()}}
    const lb=$('bfx'+(tr.q-1));if(dt>=0&&dt<1.6){lb.style.opacity=dt<1.2?1:(1.6-dt)/.4;lb.textContent=(TRAP_KO[tr.k]||'함정')+'! '+(tr.cap?tr.cap+' 포획':tr.kill>0?'−'+tr.kill:({trap_ankle:'중독',trap_lure:'혼란',trap_pit:'발 묶임'}[tr.k]||'피해'));lb.style.left=sx+'px';lb.style.bottom=(130+dt*16)+'px'}else if(dt>=1.6)lb.style.opacity=0});
   if(!buOn)BU.style.opacity=0;if(!flOn)fl.style.opacity=0;
   // 토벌대
   meleeSim(t);
   EN.forEach((q,i)=>{const e=$('be'+i);let X=!q.rg&&!q.fly&&MS.en[q.i]!=null&&t>=q.tArr?MS.en[q.i]:posE(q,t),fr=0,op=1,ty=0,rot=0,bob=0,filt='',flip=false,clip=0;
    const moving=t>=T0&&Math.abs(X-(enX[i]??X))>.01;const dir=X-(enX[i]??X);enX[i]=X;
    if(moving){fr=1+Math.floor(t*8+i*.7)%3;if(dir>0)flip=true}
    const hitT=q.trap&&t>=q.tHit&&t<q.tHit+.6||q.trap&&q.trap.k==='trap_lure'&&t>=q.tHit&&t<q.tHit+1.5&&(t-q.tHit)%.5<.3||(q.sideT||[]).some(h=>t>=h&&t<h+.45);
    if(hitT)fr=q.hit;
    if(q.pit&&t>=q.tHit){const dn=sm(q.tHit,q.tHit+.2,t),up=q.dead?0:sm(q.hold,q.hold+.3,t);ty=(q.h+4)*dn*(1-up);clip=ty;if(t<q.hold+.3&&!q.dead){fr=t>=q.hold?2:q.hit;if(t>=q.hold)bob=Math.sin((t-q.hold)/.3*Math.PI)*16}
     if(!q.dead&&t>=q.tHit+.2&&t<q.hold&&q.trap.k!=='trap_tentacle'){const cx=SX(q.trap.s),cy=GY-22;for(let j=0;j<4;j++){const a=t*6+j*1.571,sx2=cx+Math.cos(a)*26,sy2=cy+Math.sin(a)*8,r=Math.sin(a)>0?9:6;y.save();y.translate(sx2,sy2);y.rotate(t*5+j);y.fillStyle='#ffd23a';y.strokeStyle='#7a4a10';y.lineWidth=1.5;y.beginPath();for(let k=0;k<10;k++){const rr=k%2?r*.45:r,aa=k*.628-1.571;y.lineTo(Math.cos(aa)*rr,Math.sin(aa)*rr)}y.closePath();y.fill();y.stroke();y.restore()}}}
    if(q.trap&&q.trap.k==='trap_ankle'&&t>=q.tHit&&t<q.tHit+3)filt='sepia(.6) hue-rotate(50deg) saturate(1.6)';
    if(q.trap&&q.trap.k==='trap_lure'&&t>=q.tHit&&t<q.tHit+2.6)rot=Math.sin(t*14)*6;
    if(q.burnT&&t>=q.burnT&&t<q.burnT+2.2)filt='sepia(.5) saturate(2) hue-rotate(-20deg) brightness(1.1)';
    if(q.dead&&t>=q.tHit+.5){op=Math.max(0,1-(t-q.tHit-.5)/.5);if(!q.pit)rot=-70*sm(q.tHit+.5,q.tHit+1,t);fr=q.hit}
    if(t>=q.tArr&&t<TE&&!q.dead){
     if(!q.rg&&!q.cont){fr=moving?fr:(meleeHit['e'+i]&&t-meleeHit['e'+i]<.25?q.hit:0)}   // 아직 닿지 않음: 걷거나 줄 서서 기다림 (허공에 휘두르지 않음)
     else if(!q.rg){const b=bump(t,q.tArr,i*.41+.15);X-=b.lx;rot=-b.rot;bob=b.bob;fr=b.on?2:(meleeHit['e'+i]&&t-meleeHit['e'+i]<.25?q.hit:0);
      if(b.th&&q._bn!==b.n){q._bn=b.n;const tg=(MS.ourM||[]).slice(0,4);if(tg.length){const o=tg[(b.n+i)%tg.length];meleeHit['o'+o.i]=t;puff(X+6+b.jx*.3,GY-26-b.jy,6,null,140,t);shake=Math.min(1.4,shake+.25)}}}
     else{fr=0;const A=U[q.atk]?q.atk:2;   // 원거리: 쏘기·마법·회복 자세
      if(shots.some(s=>s.who===q&&t>=s.t-.3&&t<s.t+.25)||q.j==='priest'&&heals.some(h=>t>=h-.2&&t<h+.6))fr=A}}
    if(t<TE&&!q.dead&&!(q.dieT&&t>=q.dieT)&&meleeHit['e'+i]&&t-meleeHit['e'+i]<.25){fr=q.hit;X+=3}   // 맞으면 피격 동작 (원거리·날아다니는 적도)
    if(q.dieT&&t>=q.dieT){op=Math.max(0,1-(t-q.dieT)/.5);rot=-70*sm(q.dieT,q.dieT+.5,t);fr=q.hit}
    if(t>=TE&&!q.dead&&!q.dieT){if(good){X=X+Math.max(0,t-TE-.3)*170;flip=true;fr=t-TE<.3?0:1+Math.floor(t*10+i)%3}else{const k=Math.max(0,t-TE);X=Math.max(110+i*14,X-k*110);fr=X>110+i*14+.5?1+Math.floor(t*8+i)%3:0}}
    const sv=typeof fr==='number'?esrc(q,fr):src(fr)||esrc(q,0);if(e._s!==sv){e._s=sv;e.src=sv}
    e.style.left=X+'px';e.style.opacity=t<T0?0:op;e.style.filter=filt;e.style.clipPath=clip>0?`inset(0 0 ${clip}px 0)`:'';
    if(q.fly)bob+=FLY+Math.sin(t*3+i)*5;e.style.transform=`translateY(${ty-bob}px) rotate(${rot}deg)${flip!==!!q.fb?' scaleX(-1)':''}`;enX[i]=!q.rg&&!q.fly&&MS.en[q.i]!=null&&t>=q.tArr?MS.en[q.i]:posE(q,t);
});
   // 우리 무리
   OU.forEach((q,i)=>{const e=$('bo'+i),F=runF(q.a),HT=BT_HIT[q.a]&&U[BT_HIT[q.a]]?BT_HIT[q.a]:null;let X=q.hx,f=F[0],op=1,rot=0,bob=Math.sin(t*3+i)*1.2,flip=false;
    if(!q.s){
     if(t>=tC&&t<tFirst){X=mv(q.hx,q.tx,sm(tC,tFirst,t)*.4+(t-tC)/CH*.6);f=F[1+Math.floor(t*10+i)%3];bob=Math.abs(Math.sin(t*12+i))*4}
     else if(t>=tFirst&&t<TE){const bx=MS.our[q.i]??q.tx,mvg=Math.abs(bx-(q._px??bx))>.2;q._px=bx;X=bx;
      if(!q.cont){f=mvg?F[1+Math.floor(t*10+i)%3]:(HT&&meleeHit['o'+i]&&t-meleeHit['o'+i]<.25?HT:F[0])}   // 닿지 않음: 다가가거나 기다림
      else{const b=bump(t,tFirst,i*.37);X=bx+b.lx;rot=b.rot;bob=b.bob;f=b.on?F[2]:(HT&&meleeHit['o'+i]&&t-meleeHit['o'+i]<.25?HT:F[0]);
      if(b.th&&q._bn!==b.n){q._bn=b.n;const en=MS.enM||[],tg=en.length?en.slice(0,4):live.filter(o=>(o.rg||o.fly)&&!(o.dieT&&t>=o.dieT)&&t>=T0).sort((a,b)=>(enX[a.i]??W)-(enX[b.i]??W)).slice(0,1);if(tg.length){const o=tg[(b.n+i)%tg.length];meleeHit['e'+o.i]=t;puff(X+q.w*.85+b.jx*.3,GY-30-b.jy,6,null,140,t);shake=Math.min(1.4,shake+.25)}}}}
     else if(t>=TE){X=MS.our[q.i]??q.tx;if(good){bob=Math.abs(Math.sin((t-TE)*7+i))*12*(t<TE+1.6?1:0)}}}
    else{const sh=shots.find(s=>s.who===q&&t>=s.t-.15&&t<s.t+.3);if(sh&&q.p&&U[q.p])f=q.p;if(t>=TE&&good)bob=Math.abs(Math.sin((t-TE)*7+i))*10*(t<TE+1.6?1:0)}
    if(!good&&t>=TE&&!q.dieT){op=Math.max(0,1-(t-TE)/.8);X=Math.max(20,X-(t-TE)*60);flip=true;f=F[1+Math.floor(t*10)%3]}
    if(q.dieT&&t>=q.dieT){op=Math.max(0,1-(t-q.dieT)/.6);rot=60*sm(q.dieT,q.dieT+.6,t);f=HT||F[0]}
    if(P.aur&&t>=TW0&&t<TW0+TWD){const cx=q.hx+q.w*.5,cr=crestX(t);if(cr<=cx&&cr+WVW-60>=cx){f=HT||f;if(t-(meleeHit['o'+i]??-9)>.16)meleeHit['o'+i]=t}}   // 여신의 자비: 파도에 잠긴 동안 피격 그림 유지
    const hk=meleeHit['o'+i]!=null?t-meleeHit['o'+i]:9;   // 맞음: 하얗게 번쩍 · 뒤로 움찔 · 흔들
    if(hk<.28){X-=Math.sin(hk/.28*Math.PI)*9;rot-=6*(1-hk/.28);if(q._hk!==meleeHit['o'+i]){q._hk=meleeHit['o'+i];hitFx(X+q.w*.55,GY-q.h*.55,t)}}
    e.style.filter=hk<.12?'brightness(2.4) saturate(.3)':hk<.28?'brightness(1.4)':'';
    if(q.a==='hob'){if(q.brk==null&&f===HT)q.brk=t;if(q.brk!=null)f=f.replace('hob','hobn')}   // 방패: 한 대 막고 깨짐
    ouX[i]=X;if(e._f!==f){e._f=f;e.src=src(f)}e.style.left=(X+(hk<.28?Math.sin(t*90)*2:0))+'px';e.style.opacity=op;e.style.transform=`translateY(${-bob}px) rotate(${rot}deg)${flip?' scaleX(-1)':''}`});
   for(let i=HFX.length-1;i>=0;i--){const h=HFX[i],k=(t-h.t)/.3;if(k>=1||k<0){HFX.splice(i,1);continue}y.save();y.translate(h.x,h.y);y.globalAlpha=1-k;
    y.strokeStyle='#fff6c8';y.lineWidth=3;for(let n=0;n<8;n++){const a=n*.785+h.t*3,r0=6+k*10*h.k,r1=r0+10*h.k*(1-k*.5);y.beginPath();y.moveTo(Math.cos(a)*r0,Math.sin(a)*r0);y.lineTo(Math.cos(a)*r1,Math.sin(a)*r1);y.stroke()}
    y.fillStyle='rgba(255,255,230,.9)';y.beginPath();y.arc(0,0,(7-k*5)*h.k,0,6.283);y.fill();y.restore()}
   // 발사체 (포물선)
   shots.forEach(s=>{const dur=s.side==='us'?.7:((s.k==='archer'||s.k==='angel_a')?.6:.8),k=(t-s.t)/dur;if(k<0||k>1.25)return;
    let ax,ay,bx,by;
    if(s.side==='us'){const q=s.who;ax=ouX[q.i]+q.w*.7;ay=GY-q.h*.65;const tg=live.filter(o=>t>=T0+.5&&enX[o.i]<W-30&&!(o.dieT&&t>=o.dieT));if(!tg.length)return;const o=s.tg??(s.tg=tg[Math.floor(s.t*7)%tg.length]);bx=(enX[o.i]??W)+30;by=GY-EH*.55-(o.fly?FLY:0);
     if(k>1){if(!s.hit){s.hit=1;puff(bx,by,4,'255,230,160',90,t);meleeHit['e'+o.i]=t}return}}
    else{const q=s.who;ax=(enX[q.i]??W)+20;ay=GY-q.h*.6-(q.fly?FLY:0);const tg=OU.filter(o=>!(o.dieT&&t>=o.dieT)&&!(o.s&&s.k!=='sage'&&MEL.length));const o=s.tg??(s.tg=(tg.length?tg:OU)[Math.floor(s.t*5)%(tg.length||OU.length)]);bx=(ouX[o.i]??100)+o.w*.5;by=GY-o.h*.5;
     if(k>1){if(!s.hit){s.hit=1;puff(bx,by,s.k==='sage'?14:5,(s.k==='archer'||s.k==='angel_a')?'255,230,160':'190,120,255',s.k==='sage'?220:100,t);meleeHit['o'+o.i]=t;if(s.k==='sage')shake=Math.min(1.8,shake+.8)}return}}
    const wav=s.k==='angel_m'?Math.sin(k*Math.PI*3)*14:0;
    const px=ax+(bx-ax)*k,py=ay+(by-ay)*k+wav-Math.sin(k*Math.PI)*(s.k==='angel_a'?0:s.k==='archer'||s.side==='us'?46:18),vx=bx-ax,vy=(by-ay)-Math.cos(k*Math.PI)*Math.PI*(s.k==='angel_a'?0:s.k==='archer'||s.side==='us'?46:18);
    if(s.k==='angel_m'){const nt=img('note');if(nt&&nt.complete&&nt.naturalWidth){const h=26,w=h*nt.naturalWidth/nt.naturalHeight;for(let n=0;n<2;n++){const kk=Math.max(0,k-n*.12);y.save();y.globalAlpha=n?.55:1;y.translate(ax+(bx-ax)*kk,ay+(by-ay)*kk+Math.sin(kk*Math.PI*3+n)*14);y.rotate(Math.sin(t*8+n)*.3);y.shadowColor='#fff6b0';y.shadowBlur=8;y.drawImage(nt,-w/2,-h/2,w*(n?.8:1),h*(n?.8:1));y.restore()}return}}
    const ar=s.side==='us'?img(s.k):s.k==='angel_a'?(img('arrow_gold')||img('arrow1')):s.k==='archer'?img('arrow1'):null;
    if(ar&&ar.complete&&ar.naturalWidth){const w=s.side==='us'?44:38;y.save();y.translate(px,py);y.rotate(Math.atan2(vy,vx));y.drawImage(ar,-w/2,-w*ar.naturalHeight/ar.naturalWidth/2,w,w*ar.naturalHeight/ar.naturalWidth);y.restore()}
    else{const r=s.k==='sage'?13:7,g=y.createRadialGradient(px,py,1,px,py,r*2);g.addColorStop(0,'rgba(255,255,255,.95)');g.addColorStop(.35,s.k==='sage'?'rgba(200,120,255,.9)':'rgba(140,110,255,.9)');g.addColorStop(1,'rgba(120,60,255,0)');y.fillStyle=g;y.beginPath();y.arc(px,py,r*2,0,6.283);y.fill()}});
   // 사제 회복: 맨 앞 근접 무리에 초록 반짝이
   heals.forEach(h=>{const k=(t-h)/1;if(k<0||k>1)return;const o=live.filter(q=>!q.rg&&!(q.dieT&&t>=q.dieT))[0];if(!o)return;const cx=(enX[o.i]??W)+37;for(let j=0;j<5;j++){y.fillStyle=`rgba(120,255,140,${.8*(1-k)})`;y.font="bold 15px 'Galmuri11',sans-serif";y.fillText('+',cx-20+j*10,GY-EH*.4-k*40-(j%2)*10)}});
   // 먼지 · 흔들림
   for(let i=dust.length-1;i>=0;i--){const d=dust[i];const k=(t-d.b)/.75;if(k>=1||k<0){dust.splice(i,1);continue}y.fillStyle=`rgba(${d.c},${(1-k)*.75})`;y.beginPath();y.arc(d.x+d.vx*k,d.y+d.vy*k+k*k*50,4+k*8,0,6.283);y.fill()}
   if(fight&&Math.random()<.12)puff(CX-20+Math.random()*60,GY-4,1,null,80,t);
   if(ARV){   // 대천사: 뒤에서 하프 (가끔 눈 감음) · 파도 4장: 시작 → 가운데 → 전체 → 꼬리
    const ae=$('baur');if(ae){let fx=-1,fr,X=W-170,bob=Math.sin(t*2.2)*6,op=t<TB?1:0;const flap=Math.floor(t*5)%2,AW=175;
     if(t<AF){const p=sm(0,AF,t);X=mv(W+40,W-170,p);bob+=-Math.sin(p*Math.PI)*24;fr='aur_idle'+Math.floor(t*9)%2}   // 날아 들어옴
     else if(!P.aur)fr='aur_idle'+flap;   // 1차전: 하늘만 날아다님
     else if(t<AL){if(!P._lg0){P._lg0=1;arielLaugh()}fr='aur_laugh'+[0,1,0,2][Math.floor((t-AF)*7)%4];bob+=Math.abs(Math.sin((t-AF)*14))*-5}   // 오호호호 (날개 펼침 → 위 → 펼침 → 아래)
     else if(t<TW0+TWD)fr='aur_play'+flap;   // 컷씬 → 하프 연주 (눈 감음)
     else fr='aur_idle'+flap;   // 연주 멈춤 · 제자리 날기
     if(AD&&t>=D0&&!P.aur){const d=t-D0;if(!P._lg){P._lg=1;arielLaugh()}   // 1차전 패배: 오호호 웃고 → 웃으면서 돌아감
      if(d<1.6){fr='aur_laugh'+[0,1,0,2][Math.floor(d*7)%4];bob+=Math.abs(Math.sin(d*14))*-5}
      else{const p=sm(1.6,3.4,d);fr='aur_laugh'+[0,1,0,2][Math.floor(d*7)%4];X=mv(W-170,W+60,p);bob=-p*90+Math.sin(d*6)*6;op=1-sm(2.9,3.4,d)}}
     else if(AD&&t>=D0){const d=t-D0;   // 패배: 당황 → 쿠르르릉 → 공포(좌우) → 번개 → 어질 · 하프 떨어짐 → 돌아감
      if(d<.9)fr='aur_panic';
      else if(d<2.3){fr='aur_fear'+Math.floor(d*12)%2;X+=Math.sin(d*7)*6;fx=Math.floor((d-.9)*3.2)%2?1:-1}   // 안절부절: 이쪽저쪽 돌아봄
      else if(d<3.2){fr='aur_zap'+Math.floor((d-2.3)*12)%5;X+=Math.sin(d*60)*4}
      else if(d<4.6)fr='aur_dizzy';
      else{const p=sm(4.6,6.2,d);fr='aur_leave'+[0,1,2,1][Math.floor(d*7)%4];X=mv(W-170,W+60,p);bob=-p*90+Math.sin(d*6)*6;op=1-sm(5.6,6.2,d)}
      const dk=$('bdark');dk.style.opacity=.45*sm(.4,.9,d)*(1-sm(4.6,5.6,d));
      if(d>=.45&&d<2.2)shake=Math.max(shake,d<1.2?2.4:.9);   // 쿠르르릉
      if(d>=2.25&&d<3.2){if(d<2.4)fl.style.opacity=.85;if(!P._zp){P._zp=1;shake=2.6}const ax=X+AW*.5;y.save();y.strokeStyle='rgba(255,250,200,.95)';y.shadowColor='#fff27a';y.shadowBlur=18;y.lineWidth=4;
       for(let n=0;n<2;n++){y.beginPath();let px=ax+(n?18:-10),py=-10;y.moveTo(px,py);while(py<95){py+=14+Math.random()*10;px+=(Math.random()-.5)*34;y.lineTo(px,py)}y.stroke()}y.restore();
       if(Math.random()<.5)puff(ax+(Math.random()-.5)*60,60+Math.random()*60,2,'255,245,150',160,t)}
      const hp=$('bharp');if(hp){if(d>=3.2){const k=d-3.2,hh=Math.round(46*ARH/175),hx0=X+AW*.5-ARH*.22,gy=320-26-hh,fall=Math.min(1,k/.55);const hy=mv(66.5+28.5*ARH/175,gy,fall*fall);
        const hf=k<.55?'harp0':k<.8?'harp1':'harp2';if(hp._f!==hf){hp._f=hf;hp.src=src(hf)}hp.style.opacity=1-sm(5.4,6.2,d);hp.style.left=(k<.55?hx0-k*30:hp._lx)+'px';if(k<.55)hp._lx=hx0-k*30;
        hp.style.top=hy+'px';hp.style.height=(hf==='harp2'?Math.round(30*ARH/175):hh)+'px';if(k>=.55&&k<.62&&!P._hb){P._hb=1;shake=Math.max(shake,1.4);puff(hp._lx+22,gy+40,8,'255,220,120',150,t)}hp.style.transform=`scaleX(-1) rotate(${k<.55?k*60:0}deg)`;if(hf==='harp2')hp.style.top=(gy+16)+'px'}else hp.style.opacity=0}
     }
     else if(!good&&t>=TE){fr='aur_laugh'+[0,1,0,2][Math.floor(t*7)%4];if(!P._lg){P._lg=1;arielLaugh()}}   // 우리가 지면 비웃음
     const sv=src(fr);if(ae._s!==sv){ae._s=sv;ae.src=sv}ae.style.left=(X+ARO)+'px';ae.style.opacity=op;ae.style.transform=`scaleX(${fx}) translateY(${bob}px)`}
    if(P.aur&&t>=AL+CUT&&t<TW0){const k=(t-AL-CUT)/(TW0-AL-CUT);shake=Math.max(shake,.4+k*1.6);if(Math.random()<.6)puff(Math.random()*W,GY+4,1,'200,170,120',90,t)}   // 우르르르
    if(P.aur&&t>=AL+CUT&&t<TW0+TWD&&Math.random()<.35){const hx=W-170+40+Math.random()*60;for(let n=0;n<2;n++){y.fillStyle='rgba(255,240,170,.85)';y.font='bold 14px serif';y.fillText('♪',hx+n*14,90-((t*40+n*20)%50))}}   // 음표
    const wv=P.aur&&$('bwv');if(wv){const on=t>=TW0&&t<TW0+TWD;wv.style.opacity=on?1:0;if(on){wv.style.left=crestX(t)+'px';wv.style.transform=`translateY(${Math.sin(t*7)*4}px) scaleY(${1+Math.sin(t*4.3)*.03})`}}
    if(t>=TW0&&t<TW0+TWD){OU.forEach((q,i)=>{const cx=(ouX[i]??q.hx)+q.w*.5;if(!q._wv&&crestX(t)<=cx){q._wv=1;meleeHit['o'+i]=t;hitFx(cx,GY-q.h*.5,t,1.4);puff(cx,GY-q.h*.6,10,'170,215,250',240,t);shake=Math.min(2.6,shake+1)}});
     if(!P._nw&&crestX(t)<=150){P._nw=1;shake=2.6;puff(110,GY-60,16,'170,215,250',260,t)}
     shake=Math.max(shake,.8);if(Math.random()<.5)puff(crestX(t)+Math.random()*40,GY-20-Math.random()*40,2,'150,200,240',160,t)}
    const wl=$('bfx0');if(wl&&t>=TW0+TWD*.75&&t<TW0+TWD+1.4&&Object.keys(TSET).length){wl.style.opacity=1;wl.textContent='여신의 자비! 함정 고장';wl.style.left=(W*.6)+'px';wl.style.bottom='150px';wl._aur=1}else if(wl&&wl._aur&&t>=TW0+TWD+1.4){wl.style.opacity=0;wl._aur=0}
   }
   tNow=t;
   if(SMV){const c=smt.getContext('2d');c.clearRect(0,0,W,320);SMV.draw(c,W,320,t,0);$('bcave').style.opacity=SMV.nestHide(t)?0:'';if(t<TR2)SMV.draw(y,W,320,t,2);shake=Math.max(shake,SMV.shake(t)/2.5)}
   if(USV&&!(ARW&&good&&t>=D0+4.3))USV.draw(y,W,320,t);
  if(USV&&t<TR2)skTypoAll(y,USK2,t,UJ,USV.head(t,320));   // 스킬 타이포   // 3차전 패배 연출에선 {{user}}가 걸어가 검을 주움
   if(t<TE){const hx=[...(SMV?SMV.hitX(t):[]),...(USV&&USV.boltHit(t)?[UEX()]:[])];   // {{user}} 공격에 맞은 적은 피격 동작
    if(hx.length)EN.forEach(q=>{const X=enX[q.i];if(X==null||q.dead||t<T0)return;if(hx.some(h=>Math.abs(X+37-h)<60))meleeHit['e'+q.i]=t})}
   if(ARW&&t>=0)arwDraw(t);
   shake=Math.max(0,shake-.05);$('bw').style.transform=shake>0?`translate(${Math.sin(t*80)*shake*2}px,${Math.cos(t*61)*shake}px)`:'';
   if(!good&&t>=TE+.6)$('bcave').style.transform=`translateX(${Math.sin(t*60)*2}px)`;
   // 기록 · 승패
   let lg='';logs.forEach((l,i)=>{if(t>=logT[i])lg=l});$('blog').textContent=lg;$('blog').style.opacity=lg&&t<TE+.3?1:0;
   const b=sm(TB,TB+.45,t);$('bban').style.opacity=b;$('bban').style.transform=`translateX(-50%) scale(${.2+b*.8})`;$('bbig').style.opacity=b;
   const FOE=P.ang?'천사군이 내려와요':'토벌대가 다가와요';$('btip').textContent=P.ar===1&&t<AF+.8?'대천사 아리엘':P.aur&&t<T0?(t<AL?'대천사 아리엘':'여신의 자비!'):t<T0+1?FOE:t<tC?(TR.length?'둥지 앞 함정!':FOE):t<tFirst?'돌격!':t<TE?'둥지 앞에서 맞붙었어요':(good?'토벌대를 물리쳤어요':'둥지가 뚫렸어요');
   const pc=Math.min(100,t/TR2*100);$('bfill').style.width=pc+'%';$('bpct').textContent=Math.floor(pc)+'%';
   if(t>=TR2){done=true;$('bload').style.display='none';$('bskip').style.display='none';$('bres').style.display='block';
    $('bw').style.height='150px';$('bw').style.transform='';$('bban').style.width='120px';$('bban').style.top='2px';$('bbig').style.top='76px';$('bbig').style.fontSize='17px';$('bbig').style.opacity=1;$('bban').style.opacity=1;$('bban').style.transform='translateX(-50%)';
    $('bcave').style.width='130px';$('bcave').style.bottom='20px';$('bcave').style.transform='';$('blog').style.opacity=0;x.clearRect(0,0,W,320);y.clearRect(0,0,W,320);
    EN.forEach((q,i)=>{$('be'+i).style.opacity=0;$('bfx'+i).style.opacity=0});if($('baur'))$('baur').style.opacity=0;if($('bharp'))$('bharp').style.opacity=0;if($('bdark'))$('bdark').style.opacity=0;OU.forEach((q,i)=>$('bo'+i).style.opacity=0);
    $('bx').textContent='결과';fit();return}
   requestAnimationFrame(frame)};
  requestAnimationFrame(frame);
  await finish;
 }catch(e){err('advdef',e)}
 document.body.innerHTML='';try{await host.hideContainer()}catch(e){err('close',e)}
 playing=false;
}
// ===== {{user}} 스킬 이펙트 (전투 기록의 ✦ 줄 → 스킬마다 다른 그림) =====
// 시간 t만으로 그림 (되감기·건너뛰기 안전). 결과는 Lua가 정하고 여기서는 보여 주기만.
// 스킬 타이포 (머리 위 팝업): 직업 색 · 1.3초 · 동시에 쓰면 0.4초 간격
function skPos(o,p,gd,ux){const ex=o.E[0];return p==='head'?[ux,(o.HD?o.HD[1]:gd-80)-4]:p==='user'?[ux,gd]:p==='hand'?(o.H||[ux,gd-40]):p==='A'?[o.A[0],gd]:p==='EB'?[ex,gd-40]:p==='EH'?[ex,gd-90]:[ex,gd]}
// 지속 효과: 디버프 = 적 유닛·건물에 색 입자가 아래로 · 버프 = 아군 무리에 위로 (pre 있으면 그 그림 반복)
function skPerm(x,a,s,R,im,tEnd){tEnd=Math.min(tEnd,a.end+.4);const f=Math.min(1,(s-a.t)/.3)*Math.max(0,Math.min(1,(tEnd-s)/.4));if(f<=0)return;x.save();
 for(let r=0;r<R.length;r++){const[cx,cy,w,h]=R[r],top=cy-h/2,bot=cy+h/2,dn=a.side==='E',hz=(i,k)=>((Math.sin(i*12.9898+r*78.233+k*37.719)*43758.5453)%1+1)%1;
  if(a.pre&&im){const n=a.ms.length,i=Math.floor((s-a.t)*1000/a.ms[0])%n,g=im(a.pre+String(i+1).padStart(2,'0'));if(g){const ww=w*.9*1536/441,k=ww/1536;x.globalAlpha=f*.85;x.drawImage(g,cx-768*k,bot-760*k,ww,1024*k)}}
  x.globalAlpha=f;x.save();x.translate(cx,cy);x.scale(w/h,1);const gr=x.createRadialGradient(0,0,0,0,0,h*.55);gr.addColorStop(0,a.c+'10');gr.addColorStop(1,a.c+'00');x.fillStyle=gr;x.beginPath();x.arc(0,0,h*.55,0,7);x.fill();x.restore();
  const g2=x.createRadialGradient(cx,bot-4,2,cx,bot-4,w*.6);g2.addColorStop(0,a.c+'55');g2.addColorStop(1,a.c+'00');x.fillStyle=g2;x.beginPath();x.ellipse(cx,bot-4,w*.6,10,0,0,7);x.fill();
  x.strokeStyle=a.c;x.lineWidth=2.5;x.lineCap='round';x.shadowColor=a.c;x.shadowBlur=8;const N=Math.max(8,Math.min(24,Math.round(w/10)));
  for(let i=0;i<N;i++){const ph=(s*(.55+.3*hz(i,2))+hz(i,1))%1,px=cx+(hz(i,0)-.5)*w*.95,py=dn?top+ph*h:bot-ph*h,d=dn?1:-1,z=4+3*hz(i,3);x.globalAlpha=Math.sin(ph*Math.PI)*f;
   x.beginPath();x.moveTo(px-z,py-z*d);x.lineTo(px,py);x.lineTo(px+z,py-z*d);x.moveTo(px,py-(z*3)*d);x.lineTo(px,py-z*.8*d);x.stroke()}}
 x.restore()}
const SKTC={warrior:'#FFD700',mage:'#E53935',crossbow:'#9C27B0',jester:'#1A237E',commander:'#2E7D32',pacifist:'#EF6C00',hero:'#1565C0',outer:'#8B1E3F'};
function skTypo(x,txt,col,cx,cy,d){if(d<0||d>1.3)return;const pop=d<.12?.4+d/.12*.8:d<.2?1.2-(d-.12)/.08*.2:1,al=d>1?1-(d-1)/.3:1,fs=24;
 x.save();x.globalAlpha=Math.max(0,al);x.translate(cx,cy-14-Math.min(d,.3)*20);x.scale(pop,pop);x.font=`900 ${fs}px 'Galmuri11','Pretendard','Noto Sans KR','Malgun Gothic',sans-serif`;x.textAlign='center';x.textBaseline='alphabetic';
 const g=x.createLinearGradient(0,-fs,0,2);g.addColorStop(0,'#fff');g.addColorStop(.35,'#fff');g.addColorStop(1,col);
 x.lineJoin='round';x.shadowColor=col;x.shadowBlur=10;x.strokeStyle='#000';x.lineWidth=5;x.strokeText(txt,0,-8);x.shadowBlur=0;x.lineWidth=2.5;x.strokeText(txt,0,-8);x.fillStyle=g;x.fillText(txt,0,-8);
 x.shadowColor=col;x.shadowBlur=6;x.fillStyle='#fff';x.beginPath();x.moveTo(-6,0);x.lineTo(6,0);x.lineTo(0,7);x.closePath();x.fill();x.restore()}
function skTypoAll(x,L,s,job,hp){if(!hp||!L||!L.length)return;if(!L._ty){let p=-9;L._ty=L.filter(e=>e.k&&e.k!=='?').map(e=>({k:e.k,t:e.t})).sort((a,b)=>a.t-b.t).map(e=>{const t=Math.max(e.t,p+.4);p=t;return{k:e.k,t}})}
 const col=SKTC[String(job||'')]||'#ffd36a';for(const e of L._ty)skTypo(x,e.k+'!',col,hp[0],hp[1],s-e.t)}
const SKFX=(()=>{
 const R=(s,i)=>{const x=Math.sin(s*12.9898+i*78.233)*43758.5453;return x-Math.floor(x)};
 const cl=x=>x<0?0:x>1?1:x,eo=x=>1-Math.pow(1-cl(x),3),ei=x=>cl(x)*cl(x),bell=x=>Math.sin(cl(x)*Math.PI);
 const A=(x,a)=>{x.globalAlpha=Math.max(0,Math.min(1,a))};
 function glow(x,cx,cy,r,col,a){if(r<=0||a<=0)return;const g=x.createRadialGradient(cx,cy,0,cx,cy,r);g.addColorStop(0,col);g.addColorStop(1,'rgba(0,0,0,0)');A(x,a);x.fillStyle=g;x.beginPath();x.arc(cx,cy,r,0,7);x.fill();A(x,1)}
 function dot(x,cx,cy,r,col,a){if(r<=0)return;A(x,a);x.fillStyle=col;x.beginPath();x.arc(cx,cy,r,0,7);x.fill();A(x,1)}
 function glyph(x,g,cx,cy,sz,col,a,rot){A(x,a);x.save();x.translate(cx,cy);if(rot)x.rotate(rot);x.font=`900 ${sz}px 'Galmuri11',"Noto Sans KR","Apple Color Emoji","Segoe UI Emoji",sans-serif`;x.textAlign='center';x.textBaseline='middle';const em=(g.codePointAt(0)||0)>=0x1F000;if(!em){x.lineWidth=Math.max(2,sz/9);x.strokeStyle='rgba(30,15,5,.9)';x.strokeText(g,0,0)}else{x.shadowColor='rgba(0,0,0,.6)';x.shadowBlur=4}x.fillStyle=col;x.fillText(g,0,0);x.shadowBlur=0;x.restore();A(x,1)}
 function star(x,cx,cy,r,col,a,pts){pts=pts||5;A(x,a);x.fillStyle=col;x.beginPath();for(let i=0;i<pts*2;i++){const rr=i%2?r*.45:r,an=-Math.PI/2+i*Math.PI/pts;x.lineTo(cx+Math.cos(an)*rr,cy+Math.sin(an)*rr)}x.closePath();x.fill();x.strokeStyle='#4a2a00';x.lineWidth=1.5;x.stroke();A(x,1)}
 function arcS(x,cx,cy,r,a0,a1,w,col,a){A(x,a);x.strokeStyle=col;x.lineCap='round';x.lineWidth=w;x.shadowColor=col;x.shadowBlur=14;x.beginPath();x.arc(cx,cy,r,a0,a1);x.stroke();x.shadowBlur=0;A(x,1)}
 function line(x,x0,y0,x1,y1,w,col,a,blur){A(x,a);x.strokeStyle=col;x.lineCap='round';x.lineWidth=w;if(blur){x.shadowColor=col;x.shadowBlur=blur}x.beginPath();x.moveTo(x0,y0);x.lineTo(x1,y1);x.stroke();x.shadowBlur=0;A(x,1)}
 function zig(x,x0,y0,x1,y1,seed,col,w,a){A(x,a);x.strokeStyle=col;x.lineWidth=w;x.shadowColor=col;x.shadowBlur=16;x.beginPath();x.moveTo(x0,y0);for(let i=1;i<7;i++){const f=i/7;x.lineTo(x0+(x1-x0)*f+(R(seed,i)-.5)*28,y0+(y1-y0)*f+(R(seed,i+9)-.5)*18)}x.lineTo(x1,y1);x.stroke();x.lineWidth=w*.35;x.strokeStyle='#fff';x.stroke();x.shadowBlur=0;A(x,1)}
 // 날아가는 물체 모양
 function shape(x,t,px,py,an,sz,c,a){
  x.save();x.translate(px,py);x.rotate(an);A(x,a);
  if(t==='arrow'||t==='spear'){const L=t==='spear'?sz*3.4:sz*2.6;x.strokeStyle='#5a3a1b';x.lineWidth=t==='spear'?4:3;x.beginPath();x.moveTo(-L,0);x.lineTo(0,0);x.stroke();x.fillStyle='#ececec';x.beginPath();x.moveTo(sz*.6,0);x.lineTo(-sz*.6,-sz*.45);x.lineTo(-sz*.6,sz*.45);x.fill();x.fillStyle=c;x.fillRect(-L,-sz*.3,sz*.8,sz*.6)}
  else if(t==='blade'||t==='dagger'){x.fillStyle='#e8eef5';x.strokeStyle=c;x.lineWidth=2;x.beginPath();x.moveTo(sz,0);x.lineTo(-sz*.4,-sz*.25);x.lineTo(-sz*.4,sz*.25);x.closePath();x.fill();x.stroke();x.fillStyle='#6b4a2b';x.fillRect(-sz*.8,-sz*.12,sz*.4,sz*.24)}
  else if(t==='rock'){x.fillStyle='#6a6058';x.strokeStyle='#2a2018';x.lineWidth=2;x.beginPath();for(let i=0;i<7;i++){const an2=i/7*6.283,rr=sz*(.75+R(i,3)*.3);x.lineTo(Math.cos(an2)*rr,Math.sin(an2)*rr)}x.closePath();x.fill();x.stroke()}
  else if(t==='card'){x.fillStyle='#fff8ee';x.strokeStyle='#3a2010';x.lineWidth=2;x.fillRect(-sz*.5,-sz*.7,sz,sz*1.4);x.strokeRect(-sz*.5,-sz*.7,sz,sz*1.4);x.fillStyle=c;x.font=`900 ${sz}px 'Galmuri11',sans-serif`;x.textAlign='center';x.textBaseline='middle';x.fillText('♥',0,1)}
  else if(t==='note'){x.fillStyle=c;x.font=`900 ${sz*2}px 'Galmuri11',sans-serif`;x.textAlign='center';x.textBaseline='middle';x.strokeStyle='#2a1508';x.lineWidth=3;x.strokeText('♪',0,0);x.fillText('♪',0,0)}
  else if(t==='leaf'){x.fillStyle=c;x.beginPath();x.ellipse(0,0,sz,sz*.45,0,0,7);x.fill();x.strokeStyle='#2a5a1a';x.lineWidth=1.5;x.beginPath();x.moveTo(-sz,0);x.lineTo(sz,0);x.stroke()}
  else if(t==='ice'){x.fillStyle='#e8f8ff';x.strokeStyle=c;x.lineWidth=2;x.beginPath();x.moveTo(sz*1.3,0);x.lineTo(0,-sz*.5);x.lineTo(-sz*1.1,0);x.lineTo(0,sz*.5);x.closePath();x.fill();x.stroke()}
  else{glow(x,0,0,sz*2.6,c,.8);dot(x,0,0,sz,'#fffbe8',1)}
  A(x,1);x.restore()}
 // 터짐
 function burst(x,kind,cx,cy,p,c,sz,seed){
  if(p<0||p>1)return;
  if(kind==='fire'||kind==='big'){glow(x,cx,cy,sz*2.2*eo(p*2),'#fff6c0',(1-p)*.9);
   for(let i=0;i<14;i++){const a=R(seed,i)*6.283,d=eo(p)*sz*(.6+R(seed,i+30)*.9);glow(x,cx+Math.cos(a)*d,cy+Math.sin(a)*d*.7-p*sz*.4,sz*.5*(1-p),i%3?c:'#ffe08a',(1-p))}
   A(x,(1-p)*.45);x.fillStyle='#5a4a40';for(let i=0;i<6;i++){const a=R(seed,i+90)*6.283;x.beginPath();x.arc(cx+Math.cos(a)*sz*.6*p,cy-sz*.8*p+Math.sin(a)*sz*.3,sz*.35*p,0,7);x.fill()}A(x,1);
   A(x,1-p);x.strokeStyle=c;x.lineWidth=4*(1-p);x.beginPath();x.ellipse(cx,cy+sz*.4,sz*2*eo(p),sz*.5*eo(p),0,0,7);x.stroke();A(x,1);return}
  if(kind==='ice'){for(let i=0;i<8;i++){const a=i/8*6.283;line(x,cx,cy,cx+Math.cos(a)*sz*eo(p),cy+Math.sin(a)*sz*eo(p)*.8,4*(1-p)+1,'#e8f8ff',1-p,10)}glow(x,cx,cy,sz*1.4,c,(1-p)*.8);return}
  if(kind==='poison'){for(let i=0;i<9;i++){const a=R(seed,i)*6.283,d=sz*.8*eo(p);glow(x,cx+Math.cos(a)*d,cy-p*sz*.6+Math.sin(a)*d*.5,sz*.45,c,(1-p)*.9)}return}
  // spark (기본)
  glow(x,cx,cy,sz*1.6*eo(p),'#fffbe0',(1-p));for(let i=0;i<10;i++){const a=R(seed,i)*6.283,d=eo(p)*sz*1.2;line(x,cx+Math.cos(a)*d*.4,cy+Math.sin(a)*d*.4,cx+Math.cos(a)*d,cy+Math.sin(a)*d,3*(1-p)+1,c,1-p,8)}}
 // 위치
 const P=(o,w)=>w==='A'?o.A:w==='E'?o.E:w==='AF'?[o.A[0]+70,o.A[1]]:w==='EB'?[o.E[0]+80,o.E[1]-20]:w==='M'?[(o.A[0]+o.E[0])/2,(o.A[1]+o.E[1])/2]:w==='C'?[o.W/2,o.H/2]:w==='U'?o.U||o.A:w==='T'?o.T||o.A:w==='H'?o.H||[o.A[0]+70,o.A[1]]:o.E;
 // ===== 층 (layer) =====  각각 (x, o, t(이 층 시작부터 초), q(인자)) — 길이는 LEN
 const LEN={proj:1.3,rain:1.6,boom:.9,slash:.9,stars:1.4,skull:1.2,mark:1.2,bolt:1.1,beam:.9,smoke:1.5,orbs:1.3,aura:1.3,dome:1.4,wall:1.3,circle:1.5,pillar:1.3,quake:1.2,whirl:1.2,tint:1.4,border:2,pop:1.1,icons:1.4,totem:1.6,turret:1.6,spawn:1.4,confetti:1.5,chains:1.4,eye:1.4,trap:1.1,coins:1.4,mirror:1.4,heart:1.4,flag:1.4,shake:.3};
 const L={
  proj(x,o,t,q){const n=q.n||1,fly=q.fly||.42,from=P(o,q.from||(o.H?'H':'AF')),to=P(o,q.to||'E'),sz=q.sz||10;
   for(let i=0;i<n;i++){const t0=i*(q.gap||.12),f=(t-t0)/fly,tx=to[0]+(n>1?(i-(n-1)/2)*(q.spread||40):0),ty=to[1]+(q.dy||0)+(n>1?((i%2)?12:-10):0),h=q.arc===undefined?70:q.arc;
    const pos=b=>[from[0]+(tx-from[0])*b,from[1]+(ty-from[1])*b-Math.sin(b*Math.PI)*h];
    if(f>0&&f<1){const[px,py]=pos(f),[qx,qy]=pos(Math.max(0,f-.03)),an=Math.atan2(py-qy,px-qx)+(q.spin?t*20:0);
     const im=q.img&&o.im&&o.im(q.img);   // 그림 투사체 (예: 고블린 위자드 불덩이)
     if(im){const w=q.iw||80,h=w*im.naturalHeight/im.naturalWidth;x.save();x.translate(px,py);x.rotate(an);x.drawImage(im,-w*.6,-h/2,w,h);x.restore()}
     else{if(q.trail)for(let j=1;j<7;j++){const b=f-j*.045;if(b<0)break;const[ux,uy]=pos(b);glow(x,ux,uy,sz*1.7*(1-j/8),q.c,(1-j/7)*.7)}
     shape(x,q.t||'orb',px,py,an,sz,q.c,1)}}
    const bi=f>=1&&q.bimg&&o.im&&o.im(q.bimg),e=t-t0-fly;
    if(bi){if(e<.5){const w=(q.bs||60)*(1+e*1.4),h=w*bi.naturalHeight/bi.naturalWidth;x.save();x.globalAlpha=1-e/.5;x.drawImage(bi,tx-w/2,ty-h/2,w,h);x.restore()}}
    else if(f>=1&&q.boom!=='none')burst(x,q.boom||'spark',tx,ty,e/.7,q.bc||q.c,q.bs||sz*2.6,i+3)}},
  rain(x,o,t,q){const n=q.n||16,c0=P(o,q.at||'E'),wd=q.w||190;
   for(let i=0;i<n;i++){const t0=R(5,i)*.7,f=(t-t0)/(q.fly||.4),tx=c0[0]-wd/2+R(7,i)*wd,ty=c0[1]-10+R(9,i)*40,sx=tx-(q.dx===undefined?120:q.dx),sy=-40;
    if(f>0&&f<1){const px=sx+(tx-sx)*ei(f),py=sy+(ty-sy)*ei(f),an=Math.atan2(ty-sy,tx-sx);if(q.trail)glow(x,px,py,(q.sz||10)*2,q.c,.7);shape(x,q.t||'arrow',px,py,q.t==='leaf'||q.t==='card'||q.t==='note'?t*4+i:an,q.sz||10,q.c,1)}
    else if(f>=1&&q.boom)burst(x,q.boom,tx,ty,(f-1)*(q.fly||.4)/.5,q.bc||q.c,q.bs||22,i)}},
  boom(x,o,t,q){const c=P(o,q.at||'E');burst(x,q.k||'fire',c[0]+(q.dx||0),c[1]+(q.dy||0),t/.9,q.c,q.sz||40,q.seed||1)},
  slash(x,o,t,q){const c=P(o,q.at||'E'),n=q.n||2,st=q.style||'arc',sz=q.sz||70;
   for(let i=0;i<n;i++){const t0=i*(q.gap||.1),f=(t-t0)/.2,fa=f<1?1:1-(f-1)/.6;if(f<=0||fa<=0)continue;
    if(st==='x'){const d=i%2?1:-1;line(x,c[0]-sz*.8,c[1]-sz*.6*d,c[0]-sz*.8+sz*1.6*eo(f),c[1]-sz*.6*d+sz*1.2*d*eo(f),9*fa+2,'#fff',fa,16);line(x,c[0]-sz*.8,c[1]-sz*.6*d,c[0]-sz*.8+sz*1.6*eo(f),c[1]-sz*.6*d+sz*1.2*d*eo(f),3,q.c,fa)}
    else if(st==='line'){const y=c[1]-20+i*16;line(x,c[0]-sz*1.6,y,c[0]-sz*1.6+sz*3.2*eo(f),y-6,8*fa+2,'#fff',fa,18);line(x,c[0]-sz*1.6,y,c[0]-sz*1.6+sz*3.2*eo(f),y-6,3,q.c,fa)}
    else{const a0=-2.4+i*1.1,sw=1.8*eo(f);arcS(x,c[0]+(i-1)*14,c[1],sz,a0,a0+sw,16*fa+3,'#fff',fa);arcS(x,c[0]+(i-1)*14,c[1],sz,a0,a0+sw,5,q.c,fa)}}
   if(t>.08&&t<.32)glow(x,c[0],c[1],sz*1.3,'rgba(255,255,255,.95)',(.32-t)*4)},
  stars(x,o,t,q){const c=P(o,q.at||'E'),fa=t<.15?t/.15:t>1.15?1-(t-1.15)/.25:1;A(x,fa*.8);x.strokeStyle=q.c||'#ffe04a';x.lineWidth=3;x.beginPath();x.ellipse(c[0],c[1]-66,42,11,0,0,7);x.stroke();A(x,1);for(let i=0;i<(q.n||4);i++){const an=t*5+i*6.283/(q.n||4);star(x,c[0]+Math.cos(an)*42,c[1]-66+Math.sin(an)*11,14,q.c||'#ffe04a',fa)}},
  skull(x,o,t,q){const c=P(o,q.at||'E'),p=t/1.2;glyph(x,q.g||'☠',c[0],c[1]-56-p*14,q.sz||46,q.c||'#ff3030',p<.2?p/.2:1-(p-.2)/.8);A(x,.22*(1-p));x.fillStyle=q.c||'#ff0000';x.fillRect(0,0,o.W,o.H);A(x,1)},
  mark(x,o,t,q){const c=P(o,q.at||'E'),p=t/1.2,r=60-eo(p*2)*32,fa=p>.8?(1-p)/.2:1;A(x,fa);x.strokeStyle=q.c||'#ff3030';x.lineWidth=3;x.beginPath();x.arc(c[0],c[1]-10,r,0,7);x.stroke();for(let i=0;i<4;i++){const an=i*1.571+t;x.beginPath();x.moveTo(c[0]+Math.cos(an)*(r-12),c[1]-10+Math.sin(an)*(r-12));x.lineTo(c[0]+Math.cos(an)*(r+12),c[1]-10+Math.sin(an)*(r+12));x.stroke()}A(x,1);dot(x,c[0],c[1]-10,4,q.c||'#ff3030',fa)},
  bolt(x,o,t,q){const c=P(o,q.at||'E'),n=q.n||3,p=t/1.1,pts=[];for(let i=0;i<n;i++)pts.push([c[0]-80+i*(160/Math.max(1,n-1)),c[1]+(i%2?-18:8)]);
   if(t<.25)glow(x,pts[0][0],0,240,'rgba(220,240,255,.9)',(.25-t)*3);const f=cl(t/.5),s=Math.floor(t*20);
   zig(x,pts[0][0]-20,-10,pts[0][0],pts[0][1],s,q.c,6,1-p);for(let i=1;i<n;i++)if(f>i/n)zig(x,pts[i-1][0],pts[i-1][1],pts[i][0],pts[i][1],s+i*5,q.c,5,1-p);
   pts.forEach((v,i)=>{if(f>i/n)glow(x,v[0],v[1],46,q.c,(1-p)*.9)})},
  beam(x,o,t,q){const a=P(o,q.from||'AF'),b=P(o,q.to||'E'),f=cl(t/.15),fa=t<.5?1:1-(t-.5)/.4,ex=a[0]+(b[0]-a[0])*f,ey=a[1]+(b[1]-a[1])*f;line(x,a[0],a[1],ex,ey,(q.w||10)*fa,q.c,fa,24);line(x,a[0],a[1],ex,ey,(q.w||10)*.35*fa,'#fff',fa);if(f>=1)burst(x,'spark',b[0],b[1],(t-.15)/.6,q.c,30,2)},
  smoke(x,o,t,q){const c=P(o,q.at||'E'),p=t/1.5;{const g=x.createRadialGradient(c[0],c[1],10,c[0],c[1],o.W*.4);g.addColorStop(0,q.c);g.addColorStop(1,'rgba(0,0,0,0)');A(x,.5*bell(p));x.fillStyle=g;x.fillRect(0,0,o.W,o.H);A(x,1)}
   for(let i=0;i<(q.n||12);i++){const r=cl((t-R(4,i)*.5)/1);if(r>0&&r<1){const px=c[0]-110+R(6,i)*220,py=c[1]+20-r*90;glow(x,px,py,26,q.c,(1-r)*.9);glow(x,px,py,11,q.dark||'rgba(20,0,30,.9)',(1-r)*.7)}}
   if(q.g)for(let i=0;i<3;i++){const r=cl((t-.2-i*.2)/1);if(r>0&&r<1)glyph(x,q.g,c[0]-60+i*60,c[1]-40-r*30,30,q.c,bell(r))}},
  orbs(x,o,t,q){const a=P(o,q.from||'E'),b=P(o,q.to||'A');for(let i=0;i<(q.n||10);i++){const r=cl((t-i*.07)/.8);if(r>0&&r<1){const sx=a[0]-40+R(3,i)*80,sy=a[1]-20+R(5,i)*40,px=sx+(b[0]-sx)*eo(r),py=sy+(b[1]-sy)*eo(r)-Math.sin(r*Math.PI)*50;glow(x,px,py,16,q.c,.9);dot(x,px,py,5,'#fff',1-r*.3)}}if(t>.6)glow(x,b[0],b[1],70,q.c,(1-t/1.3)*.6)},
  aura(x,o,t,q){const c=P(o,q.at||'A'),p=t/1.3;for(let i=0;i<(q.n||3);i++){const r=cl((t-i*.15)/.7);if(r>0&&r<1){A(x,1-r);x.strokeStyle=q.c;x.lineWidth=6*(1-r)+1;x.beginPath();x.ellipse(c[0],c[1]+30,40+r*(q.r||200),14+r*(q.r||200)*.3,0,0,7);x.stroke();A(x,1)}}glow(x,c[0],c[1],q.g||140,q.c,bell(p)*.5)},
  dome(x,o,t,q){const c=P(o,q.at||'A'),cx=c[0],cy=c[1]+60,r=eo(t/.35),fa=(t<1.1?1:1-(t-1.1)/.3);A(x,fa);x.strokeStyle=q.c;x.lineWidth=6;x.shadowColor=q.c;x.shadowBlur=18;x.beginPath();x.ellipse(cx,cy,(q.r||150)*r,110*r,0,Math.PI,0);x.stroke();x.fillStyle=q.c;A(x,fa*.28);x.fill();A(x,fa*.5);
   if(q.hex)for(let i=-3;i<=3;i++){x.beginPath();x.moveTo(cx+i*40*r,cy);x.lineTo(cx+i*32*r,cy-Math.sqrt(Math.max(0,1-(i*40/(q.r||150))**2))*110*r);x.stroke()}x.shadowBlur=0;A(x,1);if(t<.4)glow(x,cx,cy-50,120,'rgba(255,255,255,.9)',(.4-t)*2)},
  wall(x,o,t,q){const c=P(o,q.at||'M'),h=eo(t/.3)*150,fa=t<1?1:1-(t-1)/.3;A(x,fa*.85);x.fillStyle=q.c;x.shadowColor=q.c;x.shadowBlur=20;for(let i=0;i<(q.n||1);i++){x.fillRect(c[0]-6+i*16,c[1]+50-h,10,h)}x.shadowBlur=0;A(x,fa*.25);x.fillRect(c[0]-30,c[1]+50-h,60+(q.n||1)*16,h);A(x,1)},
  circle(x,o,t,q){const c=P(o,q.at||'A'),cx=c[0],cy=c[1]+50,r=eo(t/.5),fa=1-cl((t-1.1)/.4);x.save();x.translate(cx,cy);x.scale(1,.3);A(x,fa);x.strokeStyle=q.c;x.lineWidth=6;x.shadowColor=q.c;x.shadowBlur=16;x.beginPath();x.arc(0,0,(q.r||90)*r,0,7);x.stroke();x.beginPath();x.arc(0,0,(q.r||90)*.7*r,0,7);x.stroke();
   const k=q.k||6;for(let i=0;i<k;i++){const an=t*2+i*6.283/k;x.beginPath();x.moveTo(Math.cos(an)*(q.r||90)*.7*r,Math.sin(an)*(q.r||90)*.7*r);x.lineTo(Math.cos(an+6.283/k*2)*(q.r||90)*.7*r,Math.sin(an+6.283/k*2)*(q.r||90)*.7*r);x.stroke()}x.restore();x.shadowBlur=0;A(x,1)},
  pillar(x,o,t,q){const c=P(o,q.at||'A'),cy=c[1]+50,w=q.w||110,g=x.createLinearGradient(0,0,0,cy);g.addColorStop(0,'rgba(255,255,255,0)');g.addColorStop(1,q.c);A(x,bell(t/1.3));x.fillStyle=g;x.fillRect(c[0]-w/2,0,w,cy);A(x,1);glow(x,c[0],cy-40,w,q.c,bell(t/1.3)*.8)},
  quake(x,o,t,q){const c=P(o,q.at||'E'),p=t/1.2,fa=p<.8?1:(1-p)/.2;A(x,fa);x.strokeStyle=q.c||'#3a2a1a';x.lineWidth=4;for(let i=0;i<6;i++){const an=-Math.PI+i/5*Math.PI,len=eo(p*2)*(70+R(2,i)*60);x.beginPath();x.moveTo(c[0],c[1]+55);let px=c[0],py=c[1]+55;for(let j=1;j<=4;j++){px=c[0]+Math.cos(an)*len*j/4+(R(i,j)-.5)*14;py=c[1]+55+Math.sin(an)*len*j/4*.25;x.lineTo(px,py)}x.stroke()}A(x,1);
   for(let i=0;i<10;i++){const r=cl((t-R(8,i)*.3)/.8);if(r>0&&r<1)shape(x,'rock',c[0]-120+R(1,i)*240,c[1]+50-Math.sin(r*Math.PI)*(40+R(2,i)*50),r*5,5+R(3,i)*5,'',1-r)}},
  whirl(x,o,t,q){const c=P(o,q.at||'M'),p=t/1.2;for(let i=0;i<(q.n||4);i++){const an=t*14+i*1.57;arcS(x,c[0],c[1],50+i*12,an,an+1.4,6,i%2?'#fff':q.c,1-p)}for(let i=0;i<10;i++){const an=R(2,i)*6.283,d=40+eo(p)*90;glow(x,c[0]+Math.cos(an)*d,c[1]+Math.sin(an)*d*.6,10,q.c,1-p)}},
  tint(x,o,t,q){const p=t/(q.d||1.4),sd=q.side||'all';A(x,(q.a||.3)*bell(p));x.fillStyle=q.c;if(sd==='all')x.fillRect(0,0,o.W,o.H);else{const g=x.createLinearGradient(sd==='E'?o.W*.35:o.W*.65,0,sd==='E'?o.W*.7:o.W*.3,0);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,q.c);x.fillStyle=g;x.fillRect(0,0,o.W,o.H)}A(x,1)},
  border(x,o,t,q){const d=q.d||o.rd||2,p=t/d,a=t<.3?t/.3:p>.88?(1-p)/.12:1;
   const g=x.createRadialGradient(o.W/2,o.H/2,o.H*.3,o.W/2,o.H/2,o.W*.6);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,q.c);A(x,a*.85);x.fillStyle=g;x.fillRect(0,0,o.W,o.H);A(x,1);
   const th=10+Math.sin(t*6)*3;A(x,a);x.strokeStyle=q.c;x.lineWidth=th;x.shadowColor=q.c;x.shadowBlur=26;x.strokeRect(th/2,th/2,o.W-th,o.H-th);x.shadowBlur=0;A(x,1);
   if(q.g)for(let i=0;i<4;i++){const r=((t*.6+i*.25)%1);glyph(x,q.g,40+R(i,1)*(o.W-80),o.H-20-r*(o.H-40),26,q.c,a*bell(r)*.8)}
   o.shk=Math.max(o.shk||0,a*(q.amp||4))},
  pop(x,o,t,q){const c=P(o,q.at||'M'),p=t/1.1,sc=p<.15?.4+p/.15*.8:p<.3?1.2-(p-.15)/.15*.2:1,fa=p>.75?(1-p)/.25:1;x.save();x.translate(c[0],c[1]-(q.dy===undefined?70:q.dy)-p*10);x.rotate(q.rot||-.06);x.scale(sc,sc);glyph(x,q.txt,0,0,q.sz||34,q.c,fa);x.restore()},
  icons(x,o,t,q){const c=P(o,q.at||'A'),n=q.n||8,dn=q.down;for(let i=0;i<n;i++){const r=cl((t-R(3,i)*.5)/.9);if(r>0&&r<1){const px=c[0]-(q.w||110)+R(5,i)*(q.w||110)*2,py=dn?c[1]-40+r*80:c[1]+40-r*90;glyph(x,q.g,px,py,q.sz||22,q.c,bell(r))}}if(q.glow!==false)glow(x,c[0],c[1]+10,150,q.c,bell(t/1.4)*.4)},
  totem(x,o,t,q){const c=P(o,q.at||'A'),bx=c[0]-60,by=c[1]+55,h=eo(t/.35)*90,fa=t<1.3?1:1-(t-1.3)/.3;A(x,fa);x.fillStyle='#6b4a2b';x.fillRect(bx-9,by-h,18,h);x.strokeStyle='#2a1a0a';x.lineWidth=2;x.strokeRect(bx-9,by-h,18,h);A(x,1);if(h>60){glyph(x,q.g||'◉',bx,by-h,26,q.c,fa);glow(x,bx,by-h,60,q.c,fa*.7)}},
  turret(x,o,t,q){const c=P(o,q.at||'A'),bx=c[0]+40,by=c[1]+40,fa=t<1.3?1:1-(t-1.3)/.3;A(x,fa);x.fillStyle='#5a5048';x.fillRect(bx-16,by-14,32,28);x.fillStyle='#3a342e';x.save();x.translate(bx,by-10);x.rotate(-.15);x.fillRect(0,-5,34,10);x.restore();A(x,1);
   for(let i=0;i<3;i++){const f=(t-.3-i*.3)/.3;if(f>0&&f<1){const e=P(o,'E');shape(x,'arrow',bx+34+(e[0]-bx-34)*f,by-14+(e[1]-by+14)*f-Math.sin(f*Math.PI)*30,0,10,q.c,1)}}},
  spawn(x,o,t,q){const c=P(o,q.at||'A'),n=q.n||4;for(let i=0;i<n;i++){const r=cl((t-i*.12)/.6),px=c[0]-90+i*(180/Math.max(1,n-1)),py=c[1]+40;if(r>0){glow(x,px,py-20,40,q.c,(1-r)*.9);glyph(x,q.g||'●',px,py-eo(r)*24,q.sz||28,q.c,t<1.1?1:1-(t-1.1)/.3)}}},
  confetti(x,o,t,q){const c=P(o,q.at||'M');for(let i=0;i<30;i++){const r=cl((t-R(2,i)*.3)/1.2);if(r>0&&r<1){const px=c[0]-200+R(4,i)*400,py=-10+r*(o.H*.9)+Math.sin(r*9+i)*10;A(x,1-r*.5);x.fillStyle=['#ff4a6a','#ffd24a','#4ac8ff','#7aff6a','#c46aff'][i%5];x.save();x.translate(px,py);x.rotate(t*6+i);x.fillRect(-4,-2,8,4);x.restore()}}A(x,1)},
  chains(x,o,t,q){const c=P(o,q.at||'E'),f=eo(t/.4),fa=t<1.1?1:1-(t-1.1)/.3;for(let k=0;k<2;k++){const sx=k?c[0]+140:c[0]-140,sy=-10;for(let i=0;i<10;i++){const b=i/10*f,px=sx+(c[0]-sx)*b,py=sy+(c[1]-sy)*b;A(x,fa);x.strokeStyle=q.c||'#b0b0b0';x.lineWidth=3;x.beginPath();x.ellipse(px,py,6,3.5,i%2?0:1.57,0,7);x.stroke()}}A(x,1);if(f>=1)glow(x,c[0],c[1],50,q.c||'#ffffff',fa*.5)},
  eye(x,o,t,q){const c=P(o,q.at||'E'),cx=c[0],cy=c[1]-80,op=eo(t/.4)*(t<1.1?1:1-(t-1.1)/.3);A(x,op);x.fillStyle='#fff8f0';x.strokeStyle=q.c;x.lineWidth=4;x.beginPath();x.ellipse(cx,cy,42,20*op,0,0,7);x.fill();x.stroke();x.fillStyle=q.c;x.beginPath();x.arc(cx,cy,12*op,0,7);x.fill();x.fillStyle='#000';x.beginPath();x.arc(cx,cy,5*op,0,7);x.fill();A(x,1);glow(x,cx,cy,90,q.c,op*.5)},
  trap(x,o,t,q){const c=P(o,q.at||'E'),f=cl(t/.15),fa=t<.8?1:1-(t-.8)/.3,cx=c[0],cy=c[1]+40;A(x,fa);x.fillStyle='#7a7068';for(let s=-1;s<=1;s+=2){x.save();x.translate(cx,cy);x.rotate(s*(1-f)*.9);x.beginPath();x.moveTo(-36,0);for(let i=0;i<7;i++)x.lineTo(-30+i*10,s*(i%2?-12:-2));x.lineTo(36,0);x.closePath();x.fill();x.restore()}A(x,1);if(f>=1)burst(x,q.boom||'spark',cx,cy-10,(t-.15)/.6,q.c,30,4)},
  coins(x,o,t,q){const c=P(o,q.at||'E'),b=P(o,'A');for(let i=0;i<14;i++){const r=cl((t-i*.04)/.9);if(r>0&&r<1){const px=c[0]+(b[0]-c[0])*eo(r)+(R(2,i)-.5)*40,py=c[1]+(b[1]-c[1])*eo(r)-Math.sin(r*Math.PI)*(60+R(4,i)*40);glyph(x,q.g||'●',px,py,14,q.c||'#ffd24a',1-r*.3)}}},
  mirror(x,o,t,q){const c=P(o,q.at||'A'),n=q.n||3,fa=t<1.1?1:1-(t-1.1)/.3;for(let i=0;i<n;i++){const dx=(i-(n-1)/2)*70*eo(t/.4);A(x,fa*(i===(n-1)/2?.9:.45));x.strokeStyle=q.c;x.lineWidth=3;x.beginPath();x.ellipse(c[0]+dx,c[1],26,44,0,0,7);x.stroke();glow(x,c[0]+dx,c[1],40,q.c,fa*.35)}A(x,1)},
  heart(x,o,t,q){const c=P(o,q.at||'E');for(let i=0;i<(q.n||8);i++){const r=cl((t-R(6,i)*.4)/.9);if(r>0&&r<1)glyph(x,q.g||'♥',c[0]-90+R(7,i)*180,c[1]+20-r*80,20+R(8,i)*10,q.c||'#ff6a9a',bell(r))}glow(x,c[0],c[1],120,q.c||'#ff6a9a',bell(t/1.4)*.4)},
  flag(x,o,t,q){const c=P(o,q.at||'A'),bx=c[0]+10,by=c[1]+50,h=eo(t/.3)*110,fa=t<1.1?1:1-(t-1.1)/.3;A(x,fa);x.strokeStyle='#4a3020';x.lineWidth=4;x.beginPath();x.moveTo(bx,by);x.lineTo(bx,by-h);x.stroke();x.fillStyle=q.c;x.beginPath();x.moveTo(bx,by-h);for(let i=0;i<=8;i++)x.lineTo(bx+i*7,by-h+Math.sin(t*10+i)*4+(i===8?16:0));x.lineTo(bx,by-h+34);x.closePath();x.fill();A(x,1);if(q.g&&h>80)glyph(x,q.g,bx+28,by-h+16,18,'#fff',fa)},
  seq(x,o,t,q){const im=o.im;if(!im)return;const k=q.dur?q.dur*1000/q.ms.reduce((a,b)=>a+b,0):1;let a=0,i=0;for(;i<q.ms.length;i++){a+=q.ms[i]*k/1000;if(t<a)break}let fo=1;if(i>=q.ms.length){if(!(q.hold&&t<o.hold))return;i=q.ms.length-1;fo=Math.min(1,(o.hold-t)/.3)}const g=im(q.pre+String(i+1).padStart(2,'0'));if(!g)return;
   if(q.freeze)return;if(q.pos){const s=q.w/q.cw,gd=x.canvas.height-30,ux=o.HD?o.HD[0]:o.U[0],tp=skPos(o,q.pos,gd,ux);x.save();x.globalAlpha=(q.al||1)*fo;
    if(q.un&&(o.EUR||o.EBL)){const U=(o.EUR||[]).filter(r=>!(q.nofly&&r[4])),T=U.length?U:(o.EUR&&o.EUR.length?[]:o.EBL?[o.EBL]:[]);   // 디버프: 유닛마다 · 유닛이 없으면 건물에 크게
     for(const r of T){const W=U.length?Math.max(120,Math.min(300,r[2]*1.5))*q.w/450:q.w,S=W/q.cw,p=q.pos==='EH'?[r[0],r[1]-r[3]/2]:q.pos==='EB'?[r[0],r[1]]:[r[0],r[1]+r[3]/2];let y0=p[1]-q.ay*S;if(q.top!=null)y0=Math.max(y0,2-q.top*S);x.drawImage(g,p[0]-q.ax*S,y0,W,q.ch*S)}}   // top: 위로 잘리면 내림
    else x.drawImage(g,tp[0]-q.ax*s,tp[1]-q.ay*s,q.w,q.ch*s);x.restore();return}
   const w=q.w,h=w*512/768,e=P(o,q.at||'E'),cx=Math.min(e[0]+50,x.canvas.width-200),gd=x.canvas.height-30,top=q.gnd?gd+4-q.gnd*w/768:Math.min(gd-40,x.canvas.height/2+30)-h/2;x.drawImage(g,cx-w/2,top,w,h)},
  fly(x,o,t,q){const im=o.im;if(!im||t>q.fly)return;const n=q.ms.length,T=q.ms.reduce((a,b)=>a+b,0)/1000;let i;if(q.loop)i=Math.floor(t*1000/q.ms[0])%n;else{let a=0;for(i=0;i<n-1;i++){a+=q.ms[i]/1000;if(t*T/q.fly<a)break}}
   const g=im(q.pre+String(i+1).padStart(2,'0'));if(!g)return;const gd=x.canvas.height-30,ux=o.HD?o.HD[0]:o.U[0],a=skPos(o,'hand',gd,ux),b=q.to==='OFF'?[x.canvas.width+q.w,a[1]]:skPos(o,q.to,gd,ux),p=t/q.fly;
   const s=q.w/q.cw;x.save();x.translate(a[0]+(b[0]-a[0])*p,a[1]+(b[1]-a[1])*p);x.rotate(Math.atan2(b[1]-a[1],b[0]-a[0]));x.drawImage(g,-768*s,-512*s,q.w,q.ch*s);x.restore()},
  perm(){},
  shake(x,o,t,q){o.shk=Math.max(o.shk||0,(1-t/.3)*(q.amp||7))},
 };
 const IMP={seq:.15,fly:.35,perm:99,proj:.42,rain:.45,boom:0,slash:.05,beam:.15,bolt:0,quake:0,trap:.15,turret:.6};
 // ===== 스킬 → 층 목록 [층, 시작(초), 인자] =====
 const F='#ff7a1a',RD='#ff3a3a',GD='#ffd24a',BL='#7ab8ff',GR='#7aff8a',PU='#b060ff',WH='#ffffff',DK='#4a1a6a';
 const SK={
  // ── 전사: 근접 무기 ──
  '강타':[['slash',0,{c:GD,n:1,sz:80}],['shake',.05,{amp:8}],['stars',.3,{}],['pop',.05,{txt:'쾅!',c:GD,at:'E'}]],
  '전투의 흉터':[['icons',0,{g:'✚',c:'#ff7a6a',n:7}],['aura',0,{c:'#ff5a4a',at:'U'}]],
  '전장의 함성':[['aura',0,{c:'#ffb020',n:4}],['pop',0,{txt:'우오오!',c:'#ffb020',at:'A'}],['icons',.2,{g:'⚔',c:'#ffb020',n:8}]],
  '무자비한 일격':[['slash',0,{c:RD,n:1,sz:100,style:'x'}],['boom',.08,{k:'spark',c:RD,sz:50}],['shake',.08,{amp:10}],['pop',.05,{txt:'-15',c:RD,at:'E'}]],
  '거인의 힘':[['aura',0,{c:'#ff9040',at:'U',r:120,g:90}],['icons',0,{g:'💪',c:'#ff9040',n:6,at:'U',w:50}],['quake',.3,{at:'U'}]],
  '전쟁신의 분노':[['whirl',0,{c:'#ffb020',at:'E'}],['slash',.15,{c:'#ffb020',n:3}],['slash',.5,{c:RD,n:2,style:'x'}],['shake',.2,{amp:8}]],
  '방어 태세':[['seq',0,{pre:'sk_stance',ms:[80,75,80,90,110,165,100,85],w:225,cw:1536,ch:1024,pos:'head',ax:768,ay:712,at:'U'}]],
  '화살 막기':[['seq',0,{pre:'sk_deflect',ms:[60,55,55,70,90,70,65,70],w:225,cw:1536,ch:1024,pos:'head',ax:768,ay:800,at:'U'}]],
  '철벽 방어':[['seq',0,{pre:'sk_iron',ms:[75,75,85,90,110,190,105,95],w:270,cw:1536,ch:1024,pos:'user',ax:768,ay:815,at:'U'}]],
  '불굴의 방진':[['seq',0,{pre:'sk_form',ms:[80,90,95,95,100,220,115,100],w:315,cw:1536,ch:1024,pos:'head',ax:768,ay:890,at:'U'}]],
  '절대 방어':[['seq',0,{pre:'sk_barrier',ms:[70,80,85,90,110,200,120,110],w:450,cw:1536,ch:1024,pos:'user',ax:768,ay:850,at:'U'}]],
  '요새화':[['seq',0,{pre:'sk_fort',ms:[80,85,95,95,100,230,110,110],w:450,cw:1536,ch:1024,pos:'user',ax:768,ay:862,al:.7,at:'U'}]],
  '발도술':[['tint',0,{c:'#000',a:.35,d:.6}],['seq',0,{pre:'sk_quick',ms:[76,47,107,70,92],w:450,dur:.8}]],
  '패리':[['slash',0,{c:WH,n:2,at:'U',sz:50}],['boom',.1,{k:'spark',c:GD,at:'U',sz:30}],['pop',.1,{txt:'챙!',c:GD,at:'U'}]],
  '검무':[['whirl',0,{c:WH,at:'U',n:3}],['icons',.2,{g:'⚔',c:WH,n:6,at:'U',w:50}]],
  '무형검':[['whirl',0,{c:'#d0d0ff',at:'U',n:5}],['aura',.2,{c:'#d0d0ff',at:'U',r:100}]],
  '공간 절단':[['tint',0,{c:'#2a1050',a:.4,d:.8}],['seq',0,{pre:'sk_space',ms:[55,60,92,86,67,85],w:450,dur:.8}],['shake',.2,{amp:7}]],
  '인과 절단':[['tint',0,{c:'#000',a:.6,d:1}],['seq',.2,{pre:'sk_fate',ms:[100,91,60,77,79,94],w:450,dur:.8}],['shake',.3,{amp:10}]],
  '피의 건틀릿':[['slash',0,{c:'#c0102a',n:2}],['orbs',.2,{c:'#ff2a4a',from:'E',to:'U'}]],
  '절대 호위':[['seq',0,{pre:'sk_escort',ms:[165,120,120,130,110,115,100,100,155,140,120,135,85,72,68,68,65,66,86,94,82,66,58,100,60,65,70,70,75,75,70,80,95,105,125,135,145,150,170,285],w:507,cw:1152,ch:768,pos:'head',ax:576,ay:650,top:91,at:'U',freeze:1}]],   // 화면 멈춤 · 어둡게 → 연출 → 다시 진행
  '학살의 소용돌이':[['seq',0,{pre:'sk_whirl',ms:[62,62,64,64,64,64,70,85],w:450,gnd:479,dur:.8}],['shake',.1,{amp:9}]],
  // ── 마법사 ──
  '매직 미사일':[['proj',0,{t:'orb',c:'#7ab8ff',n:2,sz:8,trail:1,fly:.32,boom:'spark',arc:40}]],
  '파이어볼':[['proj',0,{img:'fireball',iw:90,bimg:'burst',bs:70,n:3,gap:.15,arc:40,dy:-40,c:F}],['shake',.45,{amp:7}]],   // 고블린 위자드 불덩이 그림 그대로
  '화염 폭풍':[['rain',0,{t:'orb',c:'#ff6a00',n:9,sz:14,trail:1,boom:'fire',bs:34,fly:.35}],['tint',.2,{c:'#ff4a00',a:.25,side:'E'}],['shake',.4,{amp:6}]],
  '연쇄 번개':[['bolt',0,{c:'#9ad8ff',n:4}],['shake',0,{amp:5}]],
  '메테오 스트라이크':[['quake',.9,{}],['tint',.9,{c:'#ff6a00',a:.35}]],
  '원소 융합':[['quake',2.4,{}]],
  '아포칼립스':[['tint',0,{c:'#3a0000',a:.5,d:2.4}]],
  '약화의 저주':[['seq',0,{pre:'wi_curse',ms:[90,100,135,105,100,115,175],w:450,un:.5,cw:1536,ch:1024,pos:'E',ax:768,ay:905}],['perm',0.82,{c:'#b45aff',side:'E'}]],
  '생명력 흡수':[['beam',0,{c:'#ff3a5a',from:'E',to:'U',w:8}],['orbs',.1,{c:'#ff3a5a'}],['icons',.6,{g:'✚',c:'#ff6a7a',n:5,at:'A'}]],
  '영혼 붕괴':[['smoke',0,{c:'#5a7aff',n:10,dark:'rgba(0,10,40,.9)'}],['pop',.2,{txt:'붕괴',c:'#8aa0ff',at:'E'}],['boom',.3,{k:'poison',c:'#5a7aff',sz:60}]],
  '공포의 환영':[],
  '파멸의 저주':[],
  '종말의 예언':[],
  '치유의 토템':[['icons',.3,{g:'✚',c:GR,n:10}]],
  '자연의 축복':[['rain',0,{t:'leaf',c:'#7ad04a',at:'A',n:14,dx:20,sz:9,fly:.9}],['aura',.3,{c:GR}]],
  '대지의 토템':[['quake',0,{at:'A',c:'#5a7a2a'}],['icons',.4,{g:'✚',c:'#9aff6a',n:10}]],
  '선조의 분노':[['seq',0,{pre:'rg_roar',ms:[70,75,82,110,155,100,82,90],w:450,cw:1536,ch:1024,pos:'A',ax:768,ay:890}],['perm',0.76,{c:'#ff5a2a',side:'A',pre:'rg_haste',ms:[90,90,90,90]}]],
  '정령 군단':[['circle',0,{c:'#70c8ff',k:5}]],
  '엘드랏실 소환':[['circle',0,{c:'#7aff9a',r:120,k:8,at:'T'}],['pillar',.2,{c:'#7aff9a',w:140,at:'T'}],['rain',.6,{t:'leaf',c:'#7ad04a',at:'T',n:16,dx:10,sz:9,fly:1}]],   // 세계수 자리 고정
  '마나 폭주':[],
  '마나 폭주 오폭':[['boom',0,{k:'spark',c:'#8a7aff',at:'A',sz:40}],['pop',0,{txt:'앗!',c:'#8a7aff',at:'A'}]],
  '샐러맨더 폭발':[['proj',0,{t:'orb',c:F,n:3,sz:12,from:'A',trail:1,boom:'fire',bs:34,spread:50}],['pop',.3,{txt:'펑!',c:F,at:'E'}]],
  '죽음의 토템':[['orbs',.4,{c:'#9aff7a',n:6}]],
  '정령 폭발':[],
  // ── 궁수 ──
  '저격':[['mark',0,{c:'#ff5040'}],['beam',.5,{c:'#ffe070',w:5}],['pop',.6,{txt:'크리!',c:'#ffe070',at:'E'}]],
  '확인 사살':[['seq',0,{pre:'fi_fin',ms:[96,83,98,93,85,90],w:300,cw:1536,ch:1024,pos:'EB',ax:768,ay:512}]],
  '초장거리 사격':[['proj',0,{t:'arrow',c:'#f0e0b0',n:3,sz:12,to:'EB',arc:120,fly:.6,boom:'spark'}],['eye',0,{c:'#ffd24a',at:'A'}]],
  '암살':[['tint',0,{c:'#000',a:.5,d:.8}],['proj',.15,{t:'dagger',c:'#c03050',sz:16,fly:.15,arc:0,boom:'spark',bc:RD}],['slash',.35,{c:'#c03050',n:1,style:'x',sz:60}],['pop',.4,{txt:'-30%',c:'#c03050',at:'E'}]],
  '일격필살':[['seq',0,{pre:'sf_chg',ms:[75,84,135],w:450,cw:1536,ch:1024,pos:'hand',ax:377,ay:511}],['fly',0.294,{pre:'sf_fly',ms:[53,48,70],w:180,cw:1536,ch:1024,to:'EB',fly:0.171,loop:0}],['seq',0.465,{pre:'sf_imp',ms:[54,95,95,105],w:450,cw:1536,ch:1024,pos:'EB',ax:768,ay:512}],['shake',.47,{amp:9}]],
  '죽음의 화살':[['fly',0,{pre:'rp_fly',ms:[60,60,60],w:180,cw:1536,ch:1024,to:'EB',fly:0.35,loop:1}],['seq',0.35,{pre:'rp_imp',ms:[55,68,125,91,85,90],w:450,cw:1536,ch:1024,pos:'E',ax:768,ay:880}]],
  '더블 샷':[['proj',0,{t:'arrow',c:'#f0e0b0',n:2,sz:12,gap:.18,boom:'spark',arc:50}]],
  '속사':[['proj',0,{t:'arrow',c:'#f0e0b0',n:3,sz:11,gap:.09,fly:.3,boom:'spark',arc:30,spread:30}],['pop',0,{txt:'×3',c:'#f0e0b0',at:'AF'}]],
  '관통 화살':[['fly',0,{pre:'sp_fly',ms:[55,55,55],w:180,cw:1536,ch:1024,to:'OFF',fly:0.5,loop:1}]],
  '제압 사격':[['seq',0,{pre:'su_volley',ms:[70,75,75,75,75,80,106],w:450,un:.5,cw:1536,ch:1024,pos:'E',ax:768,ay:880}],['perm',0.56,{c:'#ffb030',side:'E'}]],
  '화살비':[['seq',0,{pre:'ar_rain',ms:[75,76,76,80,80,85],w:450,cw:1536,ch:1024,pos:'E',ax:768,ay:870}],['seq',0.472,{pre:'ar_land',ms:[110,180],w:450,cw:1536,ch:1024,pos:'E',ax:768,ay:870}],['tint',.1,{c:'#000',a:.15,side:'E'}]],
  '심판의 사격':[['rain',0,{t:'arrow',c:'#ffe070',n:12,trail:1,boom:'spark'}],['pillar',.3,{c:'#ffe070',at:'E',w:90}],['pop',.4,{txt:'심판',c:'#ffe070',at:'E'}]],
  '함정 설치':[['trap',0,{c:'#c8a060'}],['proj',.3,{t:'arrow',c:'#f0e0b0',n:3,sz:10,fly:.3,boom:'spark'}]],
  '폭발 함정':[['trap',0,{c:F,boom:'fire'}],['boom',.2,{k:'fire',c:F,sz:50}],['shake',.2,{amp:8}]],
  '발리스타 배치':[['quake',1.6,{}]],
  '공성 화살':[['quake',1.45,{}],['pop',1.5,{txt:'방어도 -50%',c:'#ffb040',at:'E',sz:26}]],
  '자동 포탑':[['pop',.3,{txt:'자동 포탑',c:'#ffb040',at:'U'}]],
  '진형 붕괴 병기':[['stars',3.25,{}]],
  '치명 사격':[['mark',0,{c:'#ff7050'}],['proj',.3,{t:'arrow',c:'#ff7050',n:2,sz:12,fly:.25,boom:'spark',gap:.15}],['pop',.5,{txt:'치명!',c:'#ff7050',at:'E'}]],
  '포격 개시':[['proj',0,{t:'rock',c:'#3a3a3a',n:3,sz:12,to:'EB',fly:.5,arc:110,gap:.2,boom:'big',bs:55}],['shake',.5,{amp:10}],['quake',.6,{}]],
  '사냥감 지정':[['seq',0,{pre:'mk_mark',ms:[66,70,75,74,96,260],w:300,un:.5,cw:1536,ch:1024,pos:'EB',ax:768,ay:512}],['perm',0.64,{c:'#ff2a2a',side:'E'}]],
  // ── 지휘관 ──
  '부족의 부름':[['seq',0,{pre:'gk_call',ms:[72,85,100,100,107,138,100,94],w:400,cw:1536,ch:1024,pos:'user',ax:768,ay:836}]],
  '약탈 명령':[['seq',0,{pre:'gk_raid',ms:[78,80,86,98,100,153,124,103],w:400,cw:1536,ch:1024,pos:'user',ax:768,ay:836}]],
  '야만의 포효':[['seq',0,{pre:'gk_roar',ms:[84,98,104,76,64,74,104,94],w:400,cw:1536,ch:1024,pos:'user',ax:768,ay:836}]],
  '무리 소환':[['seq',0,{pre:'gk_summon',ms:[133,155,135,129,118,130,158,240],w:400,cw:1536,ch:1024,pos:'user',ax:768,ay:836}]],
  '고블린 노병 합류':[['spawn',0,{c:'#ffb050',g:'🪖',n:4}],['pop',0,{txt:'합류!',c:'#ffb050',at:'A'}]],
  '쇄도':[['seq',0,{pre:'gk_rush',ms:[96,114,71,60,57,61,70,91],w:400,cw:1536,ch:1024,pos:'user',ax:768,ay:836}]],
  '끝없는 무리':[['seq',0,{pre:'gk_return',ms:[126,148,144,136,113,103,98,124],w:450,cw:1536,ch:1024,pos:'user',ax:768,ay:836}]],
  '돌격 명령':[['seq',0,{pre:'gk_charge',ms:[77,82,92,109,80,80,94,86],w:400,cw:1536,ch:1024,pos:'user',ax:768,ay:836}]],
  '방진 대형':[['seq',0,{pre:'gk_ranks',ms:[80,88,89,96,112,168,106,94],w:400,cw:1536,ch:1024,pos:'user',ax:768,ay:836}]],
  '집결':[['seq',0,{pre:'gk_rally',ms:[82,89,92,100,107,124,157,105],w:400,cw:1536,ch:1024,pos:'user',ax:768,ay:836}]],
  '집중 사격':[['seq',0,{pre:'gk_focus',ms:[80,90,96,81,65,62,98,100],w:400,cw:1536,ch:1024,pos:'E',ax:768,ay:836}]],
  '불파의 전열':[['seq',0,{pre:'gk_hold',ms:[82,92,97,106,112,154,138,105],w:400,cw:1536,ch:1024,pos:'user',ax:768,ay:836}]],
  '전장 제패':[['seq',0,{pre:'gk_dom',ms:[90,96,111,125,126,187,148,113],w:450,cw:1536,ch:1024,pos:'user',ax:768,ay:836}]],
  '절대 명령':[['seq',0,{pre:'gk_decree',ms:[91,102,117,123,80,140,189,124],w:450,cw:1536,ch:1024,pos:'user',ax:768,ay:836}]],
  '무리의 진군':[['seq',0,{pre:'gk_march',ms:[137,148,102,121,118,144,108,153],w:450,cw:1536,ch:1024,pos:'user',ax:768,ay:836}]],
  '왕실군 소환':[['seq',0,{pre:'gk_royal',ms:[120,138,122,134,133,145,156,233],w:450,cw:1536,ch:1024,pos:'user',ax:768,ay:836}]],
  '왕 중의 왕':[['seq',0,{pre:'sv_coro',ms:[90,95,100,95,100,100,100,165,155,110,100,160],w:450,cw:1536,ch:1024,pos:'user',ax:768,ay:940}],['tint',0,{c:'#ffd24a',a:.2,side:'E'}],['perm',1.37,{c:'#ffd24a',side:'E'}]],
  '공물 요구':[['seq',0,{pre:'gk_trib',ms:[86,96,95,95,102,148,134,113],w:400,cw:1536,ch:1024,pos:'user',ax:768,ay:836}]],
  '왕실 호위':[['seq',0,{pre:'gk_guard',ms:[77,84,96,110,113,122,142,99],w:400,cw:1536,ch:1024,pos:'user',ax:768,ay:836}]],
  '처형 명령':[['seq',0,{pre:'ed_order',ms:[85,100,105,95,52,80,100,95],w:450,cw:1536,ch:1024,pos:'E',ax:768,ay:880}]],
  '압제':[['seq',0,{pre:'ty_seal',ms:[88,90,85,75,70,133,115,130],w:450,un:.5,cw:1536,ch:1024,pos:'E',ax:768,ay:915}],['tint',0,{c:'#3a0a0a',a:.35,side:'E'}],['perm',0.79,{c:'#ff3050',side:'E'}]],
  '무릎 꿇어라':[['seq',0,{pre:'kn_press',ms:[78,91,104,75,64,140,110,108],w:450,un:.5,top:25,cw:1536,ch:1024,pos:'EH',ax:768,ay:930}],['shake',.4,{amp:8}],['perm',0.77,{c:'#ffc83a',side:'E'}]],
  // ── 광대 ──
  '메소드 연기':[['mirror',0,{c:'#ff8ad0',n:1}],['coins',.3,{}]],
  '극적인 등장':[['tint',0,{c:'#000',a:.55,d:.9}],['pillar',.2,{c:'#ffe0a0',at:'U',w:90}],['confetti',.3,{}],['pop',.3,{txt:'짜잔!',c:'#ff8ad0',at:'U'}]],
  '변신':[['boom',0,{k:'poison',c:'#c8c8c8',at:'U',sz:50}],['pop',.2,{txt:'펑!',c:WH,at:'U'}]],
  '스킬 모방':[['mirror',0,{c:'#8ad0ff',n:2}],['pop',.2,{txt:'따라하기',c:'#8ad0ff',at:'U',sz:26}]],
  '얼굴 훔치기':[['mirror',0,{c:'#c06aff',at:'E',n:1}],['orbs',.2,{c:'#c06aff',from:'E',to:'U',n:6}]],
  '절대 환상':[['tint',0,{c:'#ff6ad0',a:.3,d:1.6}],['mirror',0,{c:'#ff6ad0',at:'E',n:5}],['confetti',.2,{}]],
  '손기술':[['proj',0,{t:'card',c:'#c02a2a',n:3,sz:12,fly:.3,boom:'none'}],['coins',.3,{}]],
  '소문 날조':[['icons',0,{g:'💬',c:WH,at:'M',n:8,w:150}]],
  '환영 분신':[['mirror',0,{c:'#9ad0ff',n:5}],['pop',.2,{txt:'빗나감!',c:'#9ad0ff',at:'E'}]],
  '현실 날조':[['tint',0,{c:'#ff00ff',a:.15,d:1.4}],['coins',.2,{}],['coins',.4,{c:'#c8f0ff'}]],
  '배신의 단검':[['seq',0,{pre:'be_trick',ms:[87,95,106,108,58,77,91,117],w:450,un:.5,cw:1536,ch:1024,pos:'E',ax:768,ay:860}],['perm',0.74,{c:'#9a4aff',side:'E'}]],
  '현실 바꿔치기':[['mirror',0,{c:GD,at:'M',n:2}],['coins',.3,{}],['tint',0,{c:GD,a:.2}]],
  '고무의 노래':[['proj',0,{t:'note',c:'#ffd24a',n:5,sz:10,to:'A',from:'U',arc:30,fly:.6,boom:'none',spread:50,gap:.1}],['aura',.3,{c:'#ffd24a'}]],
  '맹수 조련':[['pop',0,{txt:'채찍!',c:'#c08040',at:'A'}],['icons',.2,{g:'🐺',c:'#c08040',n:5}]],
  '군중의 환호':[['confetti',0,{}],['icons',.1,{g:'✚',c:GD,n:6}],['pop',0,{txt:'와아아!',c:GD,at:'M'}]],
  '매혹':[['heart',0,{n:12}],['pop',.1,{txt:'♥',c:'#ff6a9a',at:'E',sz:44}]],
  '앙코르':[['proj',0,{t:'note',c:'#ff8ad0',n:4,sz:11,from:'U',to:'M',arc:40,fly:.5,boom:'none',spread:60}],['pop',.2,{txt:'앙코르!',c:'#ff8ad0',at:'M'}]],
  '궁극의 매력':[['heart',0,{n:16,c:'#ff4a8a'}],['pillar',.1,{c:'#ff8ab0',at:'E',w:140}],['orbs',.4,{c:'#ff8ab0',from:'E',to:'A',n:8}]],
  '존재 말소':[['tint',0,{c:'#000',a:.5,d:1}],['mirror',0,{c:'#888',at:'U',n:1}],['pop',.3,{txt:'……',c:'#aaa',at:'U'}]],
  '광기의 퍼레이드':[['confetti',0,{}],['proj',0,{t:'card',c:'#c02a2a',n:4,sz:11,fly:.4,boom:'none',spread:70}],['pop',.1,{txt:'퍼레이드!',c:'#ff40a0',at:'M'}]],
  '정신 지배':[],
  // ── 영웅 (결투) ──
  '모방 일격':[['slash',0,{c:'#8ad0ff',n:1,sz:70}],['pop',0,{txt:'선공!',c:'#8ad0ff',at:'E'}]],
  '그림자 베기':[['tint',0,{c:'#000',a:.4,d:.8}],['slash',.1,{c:'#3a3a5a',n:2,style:'x'}],['smoke',.2,{c:'#2a2a3a'}]],
  '심연의 일격':[['circle',0,{c:'#4a1a8a',at:'E'}],['slash',.2,{c:'#6a2ad0',n:1,sz:90}],['boom',.3,{k:'poison',c:'#4a1a8a',sz:50}]],
  '재앙의 검':[['pillar',0,{c:RD,at:'U',w:60}],['slash',.3,{c:RD,n:2,sz:90}],['boom',.4,{k:'fire',c:RD,sz:50}]],
  '이클립스':[['tint',0,{c:'#000',a:.5,d:1.4}],['eye',0,{c:'#ffb020',at:'C'}],['dome',.2,{c:'#ffb020',at:'U',r:70}]],
  '운명의 일격':[['mark',0,{c:GD}],['slash',.4,{c:GD,n:1,style:'line',sz:120}],['skull',.6,{c:GD,g:'✦'}]],
  '왕의 참격':[['slash',0,{c:GD,n:2,style:'x',sz:100}],['slash',.25,{c:WH,n:1,style:'line',sz:120}],['shake',.1,{amp:9}],['pop',.1,{txt:'왕의 참격',c:GD,at:'E',sz:28}]],
  '원소의 검':[['slash',0,{c:F,n:1}],['slash',.12,{c:'#9ae8ff',n:1}],['bolt',.25,{c:'#e0e0ff',n:3}]],
  '절대 카리스마':[['pillar',0,{c:GD,at:'U',w:80}],['aura',.2,{c:GD,n:5,r:260}],['icons',.3,{g:'★',c:GD,n:10}]],
  // ── 외신 ──
  '외신의 속삭임':[['border',0,{c:'#a020c0',g:'👁',amp:4}]],
  '숲의 울음':[['smoke',0,{c:'#2a5a2a',at:'M',g:'🌿'}],['tint',0,{c:'#1a3a1a',a:.25}]],
  '천 개의 속삭임':[['icons',0,{g:'👁',c:'#a020c0',at:'M',n:12,w:220}],['tint',0,{c:'#3a0050',a:.25}]],
  '새끼 부르기':[['circle',0,{c:'#8B1E3F'}]],
  '새끼양':[['pillar',0,{c:WH,at:'A',w:60}],['spawn',.1,{c:WH,g:'🐑',n:2}]],
  '천의 무리':[['tint',0,{c:'#1a0a1a',a:.3}],['icons',0,{g:'🐐',c:'#c8b0c8',at:'M',n:10,w:220}]],
  '뿌리 결박':[['seq',0,{pre:'br_bind',ms:[75,75,80,92,95,120,105,160],w:450,un:.5,nofly:1,hold:1,cw:1536,ch:1024,pos:'E',ax:768,ay:900}],['perm',0.8,{c:'#c81e3c',side:'E',nofly:1,hold:1}]],
  '이아! 이아!':[['tint',0,{c:'#2a0010',a:.45,d:1.6}],['circle',0,{c:'#8B1E3F',r:130,k:7}],['pop',.1,{txt:'이아! 이아!',c:'#c02a5a',at:'M'}]],
 };
 // 줄 안의 이름 (긴 것부터)
 const KEYS=Object.keys(SK).sort((a,b)=>b.length-a.length);
 function find(line){const s=String(line||'');if(!s.includes('✦'))return null;for(const k of KEYS)if(s.includes(k))return k;return '?'}
 function lenOf(k,o){const ls=SK[k]||[['aura',0,{c:'#ffd36a'}],['pop',0,{txt:'✦',c:'#ffd36a',at:'U'}]];let m=0;for(const[n,at,q]of ls){const d=n==='perm'?0:n==='fly'?q.fly:n==='seq'?(q.dur||q.ms.reduce((a,b)=>a+b,0)/1000):n==='border'?(q.d||o.rd||2):(LEN[n]||1.3);m=Math.max(m,at+d)}return m}
 // 그리기: k(스킬 이름), o={x,W,H,A,E,U,dt,rd} → 그렸으면 true · o.shk 에 흔들림 세기
 function draw(k,o){const ls=SK[k]||[['aura',0,{c:'#ffd36a'}],['pop',0,{txt:'✦',c:'#ffd36a',at:'U'}]];let any=false;
  for(const[n,at,q]of ls){const t=o.dt-at,d=n==='perm'?0:n==='fly'?q.fly:n==='seq'?Math.max(q.dur||q.ms.reduce((a,b)=>a+b,0)/1000,q.hold?(o.hold||0)-at:0):n==='border'?(q.d||o.rd||2):(LEN[n]||1.3);if(t<0||t>d)continue;any=true;
   if(IMP[n]!==undefined&&n!=='shake'&&(n==='quake')){o.shk=Math.max(o.shk||0,(1-t/.4)*6)}
   try{L[n](o.x,o,t,q)}catch(e){}}
  return any}
 function hits(k,t0){const r=[];for(const[n,at,q]of(SK[k]||[])){if(IMP[n]===undefined||n==='shake'||n==='quake')continue;const w=q.to||q.at||'E';if(w==='E'||w==='EB')r.push([t0+at+IMP[n],n==='boom'||n==='bolt'||n==='rain'?.7:.5])}return r}   // 마을이 맞는 순간
 function seqNames(ks){const r=[];for(const k of ks)for(const[,,q]of(SK[k]||[]))if(q&&q.pre&&q.ms)for(let i=1;i<=q.ms.length;i++)r.push(q.pre+String(i).padStart(2,'0'));return r}
 function perms(SKE){const r=[];for(const e of SKE)for(const[n,at,q]of(SK[e.k]||[]))if(n==='perm')r.push({...q,t:e.t+at,end:q.hold?e.t+e.hold:1e9});return r}
 return{find,draw,lenOf,SK,hits,seqNames,perms};
})();

/* ---------- 소환수 (Lua P.sum [{nm,b,n0,k}] · 라운드 끝 생존 수 k) : 그림은 깃허브 battle/ smh_* · sp_* · eld* ----------
   무리는 최대 20기 (한 기 = n0/20) · 라운드마다 실제로 줄어든 만큼 쓰러짐 · 전투가 끝나면 사라짐 */
const SUMV=(()=>{
 const HORDE={'소환 홉고블린':['smh_c','smh_d'],'고블린 왕실군':['rgk']};   // 보라색 = 소환 홉고블린 · rgk = 고블린 왕실군 (rgk0 서 있기 · 1→2→3→2 걷기)
 const SPIRIT={'운디네':{s:'sp_water',c:'#5ab8ff',back:1},'샐러맨더':{s:'sp_fire',c:'#ff6a20'},'실프':{s:'sp_wind',c:'#9cf07a',fly:1,atk:1}};
 const INST={'자동 포탑':{k:'T'},'공성 화살':{k:'B'},'진형 붕괴 병기':{ms:'fc_missile'},'메테오 스트라이크':{fx:'met'},'원소 융합':{fx:'fus'},'아포칼립스':{fx:'apo'},'정신 지배':{fx:'pup'},'공포의 환영':{fx:'fear'},'파멸의 저주':{fx:'doom'},'종말의 예언':{fx:'pro'},'정령 폭발':{fx:'spx'},'마나 폭주':{fx:'mana'},'치유의 토템':{tt:'totem_heal',c:'rgba(110,255,120,1)'},'대지의 토템':{tt:'totem_earth',c:'rgba(255,180,60,1)'},'죽음의 토템':{tt:'totem_death',c:'rgba(190,110,255,1)'}};   // 설치물
 const ND={"nestT1":[1.1945,0.0,345.3,214.2,1.0352],"nestT2":[1.2194,1.0,316.8,215.6,1.0839],"nestT3":[1.1626,-1.2,322.0,206.7,1.0334],"nestT4":[1.1021,-1.5,335.7,196.0,0.9796],"nestT5":[1.074,0.0,347.0,192.6,0.9308],"tur1":[86.9,162.5],"tur2":[110.9,158.8],"tur3":[99.9,167.4],"tur4":[105.5,184.5],"tur5":[94.3,187.2],"tur6":[86.6,158.8],"nestB1":[1.1886,-13.1,342.4,227.4,1.1093],"nestB2":[1.2132,-17.2,323.8,233.3,1.1323],"nestB3":[1.2219,-18.3,311.7,233.8,1.1405],"nestB4":[1.1364,-13.0,334.8,217.4,1.0606],"nestB5":[1.1244,-18.0,338.7,216.9,1.0245],"bal1":[82.6,159.3],"bal2":[82.8,163.8],"bal3":[83.2,172.8],"bal4":[84.4,190.3],"bal5":[83.0,170.1],"bal6":[84.2,161.6]};   // 기지 변화 그림 [배율, 왼쪽, 장치 x, 장치 y(아래에서), 장치 배율] · 장치 그림 [기준점 x, y] (둥지 원본 480px 좌표)
 const FXN={"met":["met_fall","met_i1","met_i2","met_i3","met_i4"],"fus":["el_fire","el_bolt","el_water","fus_mix","fus_orb","fus_burst","fus_boom","fus_ring"],"apo":["apo01","apo02","apo03","apo04","apo05","apo06","apo07","apo08","apo09","apo10","apo11","apo12","apo13","apo14","apo15","apo16","apo17","apo18","apo19","apo20","apo21","apo22","apo23","apo24","apo25","apo26"],"pup":["pup1","pup2","pup3","pup4","pup5","pup6"],"fear":["fear1","fear2","fear3","fear4","fear5","fear6"],"doom":["doom1","doom2","doom3","doom4","doom5","doom6","doom7","doom8","doom9"],"spx":["spx1","spx2","spx3","spx4","spx5","spx6","spx7","spx8","spx9","spx10"],"mana":["mana1","mana2","mana3","mana4","mana5","mana6","mana7","mana8","mana9","mana10"],"pro":["pr1","pr2","pr3","pr4","pr5","pr6","pr7","pr8","pr10","pr11","pr12"]},FXM={"met_fall":[102.4,110.8,141.4],"met_i":[145.5,199.0,240.0],"apo":[200.0,261.6,400.0]};   // 마법 그림 · [기준점 x, y, 표시 폭]
 const ntier=P=>Math.min(5,Math.max(1,+P.nt||+P.cv||1));
 const insts=P=>(Array.isArray(P.usk)?P.usk:[]).filter(k=>INST[k]);
 const list=P=>(Array.isArray(P.sum)?P.sum:[]).filter(e=>e&&(HORDE[e.nm]||SPIRIT[e.nm]||e.nm==='엘드랏실'||e.nm==='새끼양'||SPR(e))&&+e.n0>0);
 const SPR=e=>/^새싹/.test(String(e.nm||'')),SPEN=P=>String(P.en||'e_vill');   // 니플락시스 새싹: 적 그림을 초록으로 · 오른쪽 보기
 const names=P=>{const n=new Set(),L=list(P);
  L.forEach(e=>{if(SPR(e)){const q=SPEN(P);[1,2,3].forEach(i=>n.add(q+i));n.add('hit_'+q.slice(2))}
   if(HORDE[e.nm]){HORDE[e.nm].forEach(s=>{[1,2,3].forEach(i=>n.add(s+i));n.add('hit_'+s);if(s==='rgk')n.add('rgk0')});if(HORDE[e.nm].includes('smh_d'))n.add('shield_p')}
   const p=SPIRIT[e.nm];if(p){[1,2,3].forEach(i=>n.add(p.s+i));n.add('hit_'+p.s);if(p.atk)n.add('atk_'+p.s)}
   if(e.nm==='새끼양'){n.add('hit_lamb');for(let i=1;i<=5;i++)n.add('lamb_m'+i);for(let i=1;i<=8;i++)n.add('lamb_a'+i)}
   if(e.nm==='엘드랏실'){const g=P.eldc?'eldc':'eld',P2=i=>String(i).padStart(2,'0');for(let i=1;i<=10;i++)['_m','_s','_h'].forEach(k=>n.add(g+k+P2(i)));n.add(g+'_x01');n.add(g+'_x02');n.add(g+'_b');for(let i=1;i<=18;i++)n.add('eldt'+String(i).padStart(2,'0'))}});
  for(const k of insts(P)){const q=INST[k];if(q.ms){n.add(q.ms);for(let i=1;i<=12;i++)n.add('fc_boom'+i);continue}if(q.fx){FXN[q.fx].forEach(x=>n.add(x));continue}if(q.tt)n.add(q.tt);else{n.add('nest'+q.k+ntier(P));for(let i=1;i<=6;i++)n.add((q.k==='T'?'tur':'bal')+i);if(q.k==='B')n.add('bal_arrow')}}
  return[...n]};
 const hs=j=>{const h=Math.sin(j*12.9898+4.1)*43758.5453;return h-Math.floor(h)};
 const sm=(a,b,t)=>{t=Math.min(1,Math.max(0,(t-a)/(b-a)));return t*t*(3-2*t)};
 // C = {U:그림 주소, T0:1라운드 시작, RL:라운드 길이, tEnd:승패 표시, VX:맞붙는 곳, AX:소환진}
 function make(P,C){
  const QS={s:null};
  const L=list(P);if(!L.length&&!insts(P).length)return null;
  const IM={},img=n=>{if(!C.U[n])return null;if(!IM[n]){IM[n]=new Image();IM[n].src=C.U[n]}return IM[n].complete&&IM[n].naturalWidth?IM[n]:null};Object.keys(C.U||{}).forEach(img);   // 처음부터 모두 불러둠 (처음 쓰는 순간 비어 보이지 않게)
  const rT=r=>C.T0+(r-1)*C.RL;
  const left=(e,r)=>{const k=e.k||[],i=r-(+e.b||1);return i<0?+e.n0:i<k.length?+k[i]:+(k[k.length-1]||0)};   // r 라운드 끝 생존 수
  const lastR=e=>(+e.b||1)+Math.max(0,(e.k||[]).length-1);
  // 그 라운드에 쓰러지는 시각 (없으면 Infinity)
  const dieAt=(e,vis,j,S,per)=>{let m=S;for(let r=+e.b||1;r<=lastR(e);r++){const v=Math.min(m,left(e,r)>0?Math.max(1,Math.ceil(S*left(e,r)/e.n0)):0);m=v;if(per[j]>=v)return rT(r)+C.RL*(.2+.65*hs(j*7+r))}return Infinity};
  const alive=(e,S,per,j)=>{const ev=[];let was=true;for(let r=+e.b||1;r<=lastR(e);r++){const l=left(e,r),v=l>0?Math.max(1,Math.ceil(S*l/e.n0)):0,is=per[j]<v;if(is!==was)ev.push([rT(r)+C.RL*(is?.08:.2+.65*hs(j*7+r)),is]);was=is}return ev};   // [시각, 살아남/쓰러짐]
  const U=[];let nh=0,ns=0,nl=0;
  for(const e of L){
   const tb=rT(+e.b||1)+.25;
   if(HORDE[e.nm]||SPR(e)){
    const sp=SPR(e),S=Math.min(20,+e.n0),set=sp?[SPEN(P)]:HORDE[e.nm],row0=nh;nh++;
    const ord=[...Array(S).keys()].sort((a,b)=>hs(a+31)-hs(b+31)),per=[];ord.forEach((j,i)=>per[j]=i);
    for(let j=0;j<S;j++){const row=(j+row0)%3,col=Math.floor(j/3);   // 3줄 · 뒷줄일수록 위
     const sx=sp?C.VX+40+hs(j+3)*70:C.AX+(hs(j+3)-.5)*90,tx=C.VX-24+col*20-row*12+row0*10,ta=tb+.15+j*.03,ar=ta+.35+Math.abs(tx-sx)/150;
     const td=dieAt(e,0,j,S,per),sd=set[j%set.length]==='smh_d';
     U.push({k:'h',sp,z:-row,s:set[j%set.length],sx,tx,y:row*9,hg:row0,row,j,ta,ar,td,ph:hs(j)*6,tb:sd?Math.min(td-.05,ar+.35+hs(j+5)*1.4):Infinity})}}   // tb: 방패 깨짐 (한 대 막음)
   else if(SPIRIT[e.nm]){const p=SPIRIT[e.nm],x=p.back?Math.max(70,C.AX-80):C.VX-70-ns*38;
    const per=[0];U.push({k:'s',z:3,p,x,ta:tb+.2+ns*.2,td:dieAt(e,0,0,1,per),boom:e.nm==='샐러맨더'});ns++}
   else if(e.nm==='새끼양'){const S=Math.min(5,+e.n0),per=[...Array(S).keys()];
    for(let j=0;j<S;j++){const k=nl++,tx=C.VX-70-k*72,o={k:'l',z:-(k%2),tx,y:(k%2)*10,ev:alive(e,S,per,j),ph:hs(k)*2.6,gi:j};
     if(e.cv){o.mode='conv';o.tc=tb;o.tp=tb+1.35+k*.09;o.ar=o.tp+2}   // 이아! 이아!: 우웅(보라색으로 부풀며 떨림) → 콰앙(살점이 터지며 새끼양)
     else{o.mode='drop';o.ta=tb+k*.4;o.tl=o.ta+.62;o.lx=Math.max(110,C.AX-150)+(k%3-1)*55;o.tw=o.tl+1.15;o.ar=o.tw+Math.abs(tx-o.lx)/110}   // 새끼 부르기: 왼쪽 하늘의 입 → 쿵 → 걸어서 자리로
     U.push(o)}}
   else{const per=[0],g=P.eldc?'eldc':'eld';U.push({k:'e',z:-9,g,x:Math.max(150,C.AX-20),tx:Math.max(90,C.AX-110),ta:tb,b:+e.b||1,td:dieAt(e,0,0,1,per),lr:lastR(e)})}
  }
  U.sort((a,b)=>a.z-b.z);
  // 설치물: 스킬 쓰는 시각(SKE)에 기지 변화 · 토템은 땅을 뚫고 올라옴
  const IN=[];for(const k of insts(P)){const q=INST[k],e=(C.ske||[]).find(e=>e.k===k);const t0=e?e.t:2.3;
   if(q.ms){IN.push({ms:q.ms,k,t0,tl:t0+1.6,te:t0+3.1});continue}
   if(q.fx){IN.push({fx:q.fx,k,t0});continue}   // 1.6초 동안 떨어져 박힘 → 1.5초 뒤 터짐
   if(q.tt)IN.push({tt:q.tt,c:q.c,k,t0:t0+.15,x:Math.max(120,C.AX-30)});
   else if(C.nest){const nm='nest'+q.k+C.nest.t,d=ND[nm];if(!d)continue;
    const o={dv:q.k,nm,d,t0,k};
    o.fire=[];for(let t=t0+.85;t<C.tEnd;t+=q.k==='T'?1.5:2.3)o.fire.push(t);   // 연출은 끝날 때까지 계속 쏨 (효과는 Lua 그대로)
    IN.push(o)}}
  const NB=IN.find(o=>o.dv),MS=IN.find(o=>o.ms),FX=IN.filter(o=>o.fx);
  // 마법 그림: 기준점(땅·중심)에 맞춰 그림 (sc 배율, al 투명도)
  const pic=(x,n,ax,ay,w,cx,cy,sc=1,al=1,rot=0)=>{const im=img(n);if(!im||al<=0)return;const h=w*im.naturalHeight/im.naturalWidth;if(ax==null){ax=w/2;ay=h/2}x.save();x.globalAlpha=Math.min(1,al);x.translate(cx,cy);if(rot)x.rotate(rot);x.scale(sc,sc);x.drawImage(im,-ax,-ay,w,h);x.restore()};
  const exOf=()=>{const V=C.vil&&C.vil();return V?V[0]:(C.ex||C.VX+80)-10};   // 적 마을 실제 가운데
  const fxDraw=(x,gy,s)=>{const ex=exOf();for(const o of FX){const d=s-o.t0;if(d<0)continue;
   if(o.fx==='met'){   // 운석: 하늘에서 떨어짐 → 쾅
    const F=.9,[rx,ry,fw]=FXM.met_fall,[ax,ay,iw]=FXM.met_i,gx=ex,gy2=gy+4;
    if(d<F){const q=Math.pow(d/F,1.4),bx=gx+5-430+430*q,by=gy2-38-560+560*q;pic(x,'met_fall',rx,ry,fw,bx,by)}
    else{const e=d-F,fr=e<.08?1:e<.2?2:e<.65?3:4;if(e<1.2){pic(x,'met_i'+fr,ax,ay,iw,gx,gy2,1,fr===4?1-sm(.7,1.2,e):1);if(e<.25){x.save();x.globalCompositeOperation='lighter';glow(x,gx,gy2-30,'rgba(255,170,60,1)',1-e/.25,60+e*300);x.restore()}}}}
   else if(o.fx==='fus'){   // 원소 셋이 돌며 하나로 → 펑
    const cx=ex,cy=gy-110,E=['el_fire','el_bolt','el_water'];
    if(d<1.7){const ap=sm(0,.3,d),q=sm(.3,1.7,d),r=70*(1-q),ang=d*3+q*q*14;
     E.forEach((n,i)=>{const a=ang+i*2.094;pic(x,n,null,null,50,cx+Math.cos(a)*r,cy+Math.sin(a)*r*.8,ap*(1-.4*q),ap)});
     x.save();x.globalCompositeOperation='lighter';glow(x,cx,cy+30,'rgba(255,240,200,1)',q*.8,30+q*40);x.restore()}
    else if(d<1.95){const q=(d-1.7)/.25;pic(x,'fus_mix',null,null,80,cx,cy,.7+.3*q)}
    else if(d<2.4){const q=(d-1.95)/.45;pic(x,'fus_orb',null,null,90,cx,cy,(1+.35*q)*(1+.08*Math.sin(d*50)));x.save();x.globalCompositeOperation='lighter';glow(x,cx,cy+40,'rgba(255,255,255,1)',.4+.6*q,50+q*40);x.restore()}
    else{const e=d-2.4;if(e<.15)pic(x,'fus_burst',100,100,200,cx,cy,.5+e/.15*.5);else if(e<.8)pic(x,'fus_boom',110,110,220,cx,cy,1+.1*sm(.15,.8,e),1-sm(.6,.8,e));
     if(e<.9)pic(x,'fus_ring',110,110,220,cx,cy,.6+e*1.1,1-e/.9,e*2);
     if(e<.3){x.save();x.globalCompositeOperation='lighter';glow(x,cx,cy+50,'rgba(255,255,230,1)',1-e/.3,80+e*300);x.restore()}}}
   else if(o.fx==='apo'){   // 대폭발
    const e=d-.5,[ax,ay,w]=FXM.apo;if(e<0||e>=26/24)continue;   // 26장 · 24fps
    pic(x,'apo'+String(Math.min(26,Math.floor(e*24)+1)).padStart(2,'0'),ax,ay,w,ex,gy+6);
    if(e<.4){x.save();x.globalCompositeOperation='lighter';x.globalAlpha=(1-e/.4)*.7;x.fillStyle='#fff6d0';x.fillRect(0,0,2000,2000);x.restore()}}
   else if(o.fx==='pup'){   // 인형술사: 적 기지 위에 손 → 실을 당김
    if(d>3)continue;const L=[['pup3',.22],['pup2',.12],['pup4',.22],['pup5',.2],['pup2',.12]],T=L.reduce((a,b)=>a+b[1],0),n=d<.4?'pup1':d<.6?'pup2':d<2.4?(()=>{let t=(d-.6)%T;for(const[f,u]of L){if(t<u)return f;t-=u}return 'pup2'})():'pup6',al=d<.4?d/.4:1-sm(2.7,3,d);
    pic(x,n,128,239,230,ex,gy-40+Math.sin(d*5)*3,1,al)}
   else if(o.fx==='fear'){   // 공포의 환영: 주인공 머리 위
    if(d>2.4)continue;const hp=(C.head&&C.head(s,gy+30))||[Math.max(120,C.AX-30),gy-80],i=d<.2?1:d<.45?2:d<1?3:d<1.6?4:d<2?5:6,a=FA[i-1],al=i===6?1-sm(2,2.4,d):i===1?d/.2:1,j=i===3?Math.sin(d*90)*2:0;
    const dk=.4*sm(0,.3,d)*(1-sm(1.9,2.4,d));x.save();x.globalAlpha=dk;x.fillStyle='#000';x.fillRect(0,0,x.canvas.width,x.canvas.height);x.restore();   // 화면 전체 살짝 검게
    pic(x,'fear'+i,a[0]*160/256,a[1]*160/256,160,hp[0]+j,hp[1]-70,1,al)}
   else if(o.fx==='doom'){   // 파멸의 저주: 적 기지에 붙어 꿈틀 → 펑
    if(d>2.9)continue;const i=d<.15?1:d<.3?2:d<.45?3:d<1.6?4+Math.floor((d-.45)/.18)%2:d<1.95?6:d<2.2?7:d<2.55?8:9,j=i===6?Math.sin(d*80)*2.5:0,al=i===1?d/.15:i===9?1-sm(2.55,2.9,d):1;
    const V=(C.vil&&C.vil())||[ex,gy-110,200,200],vx=V[0],vy=74;   // 마을 가운데 위 하늘 높이 (고리 맨 위가 화면 끝에 닿을 만큼)
    pic(x,'doom'+i,110,82.5,220,vx+j,vy+Math.sin(d*3)*3,1,al);
    if(d>=1.95&&d<2.3){x.save();x.globalCompositeOperation='lighter';glow(x,vx,V[1],'rgba(255,60,40,1)',1-(d-1.95)/.35,90+(d-1.95)*600);x.restore()}}
   else if(o.fx==='spx')spxDraw(x,gy,d,ex)
   else if(o.fx==='mana'){   // 마나 폭주: 주인공 앞에서 생김 → 앞으로 → 마을에 닿으면 천천히 갈아버리며 지나감 → 오른쪽 밖으로
    if(o.end&&d>o.end)continue;const G=[1,3,4,9,6],L=[2,5,7,8,10],hp=(C.head&&C.head(o.t0,gy+30))||[Math.max(120,C.AX-30)],x0=hp[0]+40,x1=x.canvas.width+300,V=(C.vil&&C.vil())||[x.canvas.width-150,0,200],vl=V[0]-V[2]*.42,vr=V[0]+V[2]*.42,tA=.6+Math.max(.3,(vl-x0)/330),tB=tA+1.7,tC=tB+(x1-vr)/600;o.end=tC;o.tA=tA;o.tB=tB;
    let X=x0,j=0,rot=0;const g=d>=tA&&d<tB;
    if(d>=.6&&d<tA)X=x0+(vl-x0)*sm(.6,tA,d)*.3+(vl-x0)*((d-.6)/(tA-.6))*.7;
    else if(g){X=vl+(vr-vl)*(d-tA)/1.7;j=Math.sin(d*43)*5;rot=Math.sin(d*29)*.05;const gi=Math.floor((d-tA)/.16);if(gi>(o.gi??-1)){o.gi=gi;VH.push([s,.55])}}   // 갈아버림: 덜덜 · 기울어짐 · 계속 맞음
    else if(d>=tB){const q=(d-tB)/(tC-tB);X=vr+(x1-vr)*q*q}
    const i=d<.6?G[Math.floor(d/.12)]:L[Math.floor((d-.6)/(g?.06:.08))%5],al=d<.1?d/.1:1;o.mx=X;
    pic(x,'mana'+i,630*MK,1135*MK,1254*MK,X+j+Math.sin(d*7)*5,gy+4,1,al,rot)}}};   // 주인공 앞에서 생겨 빙글빙글 → 앞으로 밀고 오른쪽 끝으로 지나감
  const MK=280/1020;   // 가장 큰 그림 키 280px
  // 정령 폭발: 정령 넷이 시간차로 날아가 부풀었다가 차례로 팡팡팡
  const SPA=[[41,31.1,78],[61.8,33.2,104],[43.7,32.7,86],[53.8,41.4,104],[66.1,52.4,128],[71.9,62.6,142],[57.2,127,114],[86.2,187,172],[70.8,176,142],[35.5,44.5,71]],SPK=1.1,SPG=.5,SPS=[1,1,1,.95,.8,.66];   // 부푸는 그림은 줄여서 (날 때의 1.5배 정도까지만)
  function spxDraw(x,gy,d,ex){const V=(C.vil&&C.vil())||[ex,gy-100,200,200];
   for(let i=0;i<4;i++){const e=d-i*SPG;if(e<0||e>2.65)continue;const sx=Math.max(120,C.AX-20),tx=V[0]-90+60*i,ty=gy-50;let f,X,Y,al=1,j=0;
    if(e<1.3){const q=e/1.3;f=1+Math.floor(e/.12)%3;X=sx+(tx-sx)*q;Y=ty+Math.sin(e*9)*3;al=Math.min(1,e/.15)}   // 일직선으로 천천히 앞으로
    else if(e<1.9){X=tx;Y=ty;f=e<1.5?4:e<1.7?5:6;if(f===6)j=Math.sin(e*95)*2.5}
    else{X=tx;Y=gy+4;const k=e-1.9;f=k<.07?7:k<.25?8:k<.5?9:10;if(f===10)al=1-sm(.5,.75,k)}
    const a=SPA[f-1],k=SPK*(SPS[f-1]||1);pic(x,'spx'+f,a[0]*k,a[1]*k,a[2]*k,X+j,Y,1,al);
    if(e>=1.9&&e<2.1){x.save();x.globalCompositeOperation='lighter';glow(x,tx,gy-60,'rgba(120,200,255,1)',1-(e-1.9)/.2,50+(e-1.9)*300);x.restore()}}}
  const FA=[[132.7,136],[129.5,128.9],[129.6,115.9],[128.5,113.5],[120.9,99.3],[128,128]];   // 공포의 환영 얼굴 가운데
  // 종말의 예언: 단체방 고백 글이 한 줄씩 → 점점 빨리 → '너의 달님이 될께'에서 다시 느려짐 (맨 위 층)
  const PRT=[0,.8,1.5,2.15,2.75,3.25,3.5,3.66,3.75,3.84,3.92,4,4.14,4.9,6,7],PRN=[1,2,3,4,5,6,7,8,8,8,8,8,7,10,11,12],PRE=8.5,PN=PRN.length;   // 가장 빠른 줄(8)을 네 번 더 연달아
  function top(x,W,Hh,s){const o=FX.find(o=>o.fx==='pro');if(!o)return;const d=s-o.t0;if(d<0||d>PRE)return;
   const fa=sm(0,.3,d)*(1-sm(PRE-.4,PRE,d));x.save();x.globalAlpha=fa*.55;x.fillStyle='#000';x.fillRect(0,0,W,Hh);x.restore();
   const bw=Math.min(240,W*.42),hs_=[],gap=8;let y=0;const ys=[];
   for(let i=0;i<PN;i++){const im=img('pr'+PRN[i]),h=im?bw*im.naturalHeight/im.naturalWidth:bw*.3;ys.push(y);hs_.push(h);y+=h+gap}
   let n=0;for(let i=0;i<PN;i++)if(d>=PRT[i])n=i;   // 마지막으로 올라온 말풍선
   const bot=i=>ys[i]+hs_[i];let off=0;
   for(let i=0;i<=n;i++){const du=i+1<PN?Math.min(.3,(PRT[i+1]||9)-PRT[i]):.3,step=bot(i)-(i?bot(i-1):0);off+=step*sm(PRT[i],PRT[i]+du,d)}
   const base=Hh-18-off,cx=W/2-bw/2;
   for(let i=0;i<=n;i++){const yy=base+ys[i]-(i?0:0);if(yy+hs_[i]<0)continue;const a=sm(PRT[i],PRT[i]+.12,d),sc=.85+.15*a,im=img('pr'+PRN[i]);if(!im)continue;
    x.save();x.globalAlpha=fa*a;x.translate(cx+bw/2,yy+hs_[i]/2);x.scale(sc,sc);x.drawImage(im,-bw/2,-hs_[i]/2,bw,hs_[i]);x.restore()}}
  // 진형 붕괴 병기: 천천히 떨어져 땅에 박힘 → 부들부들 · 연기 → 1.5초 뒤 해골 구름 폭발
  const msDraw=(x,gy,s)=>{if(!MS||s<MS.t0||s>MS.te+1.6)return;const ex=exOf(),ty=gy+30,sx=ex-560,sy=-100,im=img(MS.ms),ang=Math.atan2(ty-sy,ex-sx),dx=Math.cos(ang),dy=Math.sin(ang);
   const W2=120,NX=116.3,NY=70.6,mis=(px,py,j)=>{if(!im)return;const h=W2*im.naturalHeight/im.naturalWidth;x.save();x.translate(px+j,py);x.rotate(ang-.481);x.drawImage(im,-NX,-NY,W2,h);x.restore()};   // 기준점 = 탄두 끝
   if(s<MS.tl){const q=(s-MS.t0)/(MS.tl-MS.t0),e=Math.pow(q,1.6),px=sx+(ex-sx)*e,py=sy+(ty-sy)*e;
    for(let i=1;i<7;i++){const ee=Math.pow(Math.max(0,q-i*.05),1.6);x.save();x.globalAlpha=.45*(1-i/7);x.fillStyle='#a8e830';x.beginPath();x.arc(sx+(ex-sx)*ee-dx*95,sy+(ty-sy)*ee-dy*95,8+i*3,0,6.283);x.fill();x.restore()}
    mis(px,py,0);return}
   if(s<MS.te){const d=s-MS.tl,w=d/1.5,j=Math.sin(s*80)*(.5+3*w*w);   // 박혀서 점점 심하게 떨림
    x.save();x.globalAlpha=.55;x.fillStyle='#3a2a1a';x.beginPath();x.ellipse(ex,gy+2,34,7,0,0,6.283);x.fill();x.restore();
    x.save();x.beginPath();x.rect(0,0,9999,gy+2);x.clip();mis(ex,ty,j);x.restore();   // 탄두 앞부분은 땅속
    for(let i=0;i<4;i++){const c=((s*1.6+i/4)%1),tx0=ex-dx*95,ty0=ty-dy*95;x.save();x.globalAlpha=(1-c)*.7;x.fillStyle='#a8e830';x.beginPath();x.arc(tx0-c*20+i*4,ty0-c*50,5+c*10,0,6.283);x.fill();x.restore()}   // 꼬리에서 새는 연기
    if(d<.5){const q=d/.5;x.save();for(let i=0;i<10;i++){const a2=-Math.PI*(.1+.8*hs(i+7)),v=70+70*hs(i);x.globalAlpha=1-q;x.fillStyle=i%2?'#8a6a44':'#b89a6a';x.beginPath();x.arc(ex+Math.cos(a2)*v*q,gy+Math.sin(a2)*v*q+160*q*q,3+i%3*2,0,6.283);x.fill()}x.restore()}
    return}
   const d=s-MS.te,k=Math.min(12,1+Math.floor(d/.12)),f=img('fc_boom'+k);
   if(d<.3){x.save();x.globalCompositeOperation='lighter';glow(x,ex,gy-40,'rgba(220,255,140,1)',1-d/.3,80+d*300);x.restore()}
   if(f&&d<1.6){const w=320,h=w*f.naturalHeight/f.naturalWidth;x.save();x.globalAlpha=k===12?1-sm(1.35,1.6,d):1;x.drawImage(f,ex-w/2,gy+8-h,w,h);x.restore()}};
  const DR=U.filter(u=>u.mode==='drop'),MO=DR.length?{x:Math.max(110,C.AX-150),t0:Math.min(...DR.map(u=>u.ta)),t1:Math.max(...DR.map(u=>u.tl))}:null;   // 새끼양이 나오는 입 하나
  const put=(x,im,cx,by,h,fl,al,rot)=>{if(!im)return;const w=h*im.naturalWidth/im.naturalHeight;x.save();x.globalAlpha=Math.max(0,Math.min(1,al));x.translate(cx,by);if(rot)x.rotate(rot);if(fl)x.scale(-1,1);x.drawImage(im,-w/2,-h,w,h);x.restore()};
  const H=n=>{const i=img(n);return i?i.naturalHeight/2:0};
  const glow=(x,cx,by,c,a,r)=>{if(a<=0)return;x.save();x.globalCompositeOperation='lighter';x.globalAlpha=a;const g=x.createRadialGradient(cx,by-r*.6,0,cx,by-r*.6,r);g.addColorStop(0,c);g.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=g;x.fillRect(cx-r,by-r*1.6,r*2,r*2);x.restore()};
  const shield=(x,bx,by,q)=>{const sh=img('shield_p');x.save();x.globalAlpha=1-q*q;x.translate(bx+22*q,by-46*Math.sin(q*Math.PI)+30*q*q);x.rotate(q*7);if(sh)x.drawImage(sh,-12,-15,24,30);x.restore();
   if(q<.25){x.save();x.globalCompositeOperation='lighter';x.globalAlpha=(1-q*4)*.9;x.fillStyle='#fff2c0';x.beginPath();x.arc(bx,by,8+q*36,0,6.283);x.fill();x.restore()}};
  // 새끼양이 떨어진 자리: 흙먼지 + 쿵
  const dust=(x,cx,by,q,m=1)=>{x.save();for(let i=0;i<9;i++){const sd=i%2?1:-1,dd=(20+i*9)*m*(.3+.7*Math.sqrt(q)),r=(9+i%3*5)*m*(.6+q*.9);
    x.globalAlpha=(1-q)*.75;x.fillStyle=i%3?'#b89a6a':'#9c7e52';x.beginPath();x.arc(cx+sd*dd,by-4-Math.sin(q*Math.PI)*(6+i%4*5),r,0,6.283);x.fill()}
   if(q<.3){x.globalAlpha=(1-q/.3)*.85;x.strokeStyle='#fff';x.lineWidth=3;for(let i=0;i<6;i++){const a=Math.PI*(1.05+i*.18),r0=(50+q*60)*m;x.beginPath();x.moveTo(cx+Math.cos(a)*r0*.6,by+Math.sin(a)*r0*.35);x.lineTo(cx+Math.cos(a)*r0,by+Math.sin(a)*r0*.55);x.stroke()}}
   for(let i=0;i<5;i++){const a=hs(i+2)*Math.PI,v=40+hs(i)*50;x.globalAlpha=1-q;x.fillStyle='#7a5c38';x.fillRect(cx+Math.cos(a)*v*q*1.6-2,by-6-Math.sin(a)*v*q*1.2+q*q*40,4,4)}x.restore()};
  // 하늘에 열리는 입 (q 0~1 벌어짐)
  const MY=60;
  const mouth=(x,cx,cy,q)=>{const rx=115,ry=5+40*q,ir=rx-14,iy=Math.max(1,ry-10);x.save();
   glow(x,cx,cy+ry*.6,'rgba(170,40,200,1)',.55*q,170);
   x.fillStyle='#c2306e';x.strokeStyle='#2a0618';x.lineWidth=4;x.beginPath();x.ellipse(cx,cy,rx,ry+6,0,0,6.283);x.fill();x.stroke();
   const g=x.createRadialGradient(cx,cy,0,cx,cy,ir);g.addColorStop(0,'#0a0010');g.addColorStop(1,'#4a0838');x.fillStyle=g;x.beginPath();x.ellipse(cx,cy,ir,iy,0,0,6.283);x.fill();
   x.fillStyle='#f6ecd8';x.strokeStyle='#2a0618';x.lineWidth=1.2;
   for(let i=-6;i<=6;i++){const tx=cx+i*14.5,e=Math.sqrt(Math.max(0,1-(i*14.5/ir)**2)),l=(5+9*q)*e;
    x.beginPath();x.moveTo(tx-6.5,cy-iy*e);x.lineTo(tx+6.5,cy-iy*e);x.lineTo(tx,cy-iy*e+l);x.closePath();x.fill();x.stroke();
    x.beginPath();x.moveTo(tx-6.5,cy+iy*e);x.lineTo(tx+6.5,cy+iy*e);x.lineTo(tx,cy+iy*e-l);x.closePath();x.fill();x.stroke()}
   x.restore()};
  // 고블린 → 새끼양: 펑 (고블린 그림 위 층)
  const burst=(x,cx,cy,q)=>{x.save();x.globalCompositeOperation='lighter';glow(x,cx,cy+30,'rgba(200,90,255,1)',1-q,40+q*70);x.restore();x.save();
   x.globalAlpha=(1-q)*.9;x.strokeStyle='#e9b8ff';x.lineWidth=4*(1-q)+1;x.beginPath();x.arc(cx,cy,12+q*60,0,6.283);x.stroke();
   for(let i=0;i<10;i++){const a=i/10*6.283+hs(i)*.5,r=(18+q*50)*(.7+hs(i+3)*.5);x.globalAlpha=(1-q)*.7;x.fillStyle=i%2?'#7a3a9a':'#a05ac8';x.beginPath();x.arc(cx+Math.cos(a)*r,cy+Math.sin(a)*r*.7,(7+i%3*4)*(.5+q),0,6.283);x.fill()}
   for(let i=0;i<8;i++){const a=i/8*6.283+.3,r=20+q*80;x.globalAlpha=1-q;x.fillStyle='#fff2ff';x.fillRect(cx+Math.cos(a)*r-2,cy+Math.sin(a)*r-2,4,4)}x.restore()};
  // 고블린 무리를 보라색으로 (0~1)
  const OC=document.createElement('canvas');
  let sT=0;const purp=(x,Hh,a)=>{if(a<=.01||!C.gpos)return;for(const g of C.gpos()){if(!g.src)continue;if(!IM[g.src]){IM[g.src]=new Image();IM[g.src].src=g.src}const im=IM[g.src];if(!im.complete||!im.naturalWidth)continue;
    const h=g.h,w=h*im.naturalWidth/im.naturalHeight;OC.width=Math.ceil(w);OC.height=Math.ceil(h);const o=OC.getContext('2d');o.clearRect(0,0,w,h);o.drawImage(im,0,0,w,h);o.globalCompositeOperation='source-atop';o.fillStyle='#9a3ee0';o.fillRect(0,0,w,h);o.globalCompositeOperation='source-over';
    const sw=1+.22*a,jt=Math.sin(sT*70)*3*a;x.save();x.globalAlpha=Math.min(1,a*1.1);x.translate(g.l+w/2+jt,Hh-g.b);x.scale(sw+Math.sin(sT*31)*.04*a,sw-Math.sin(sT*31)*.04*a);x.drawImage(OC,-w/2,-h,w,h);x.restore()}};   // 부풀며 떨림
  const CV=U.filter(u=>u.mode==='conv');
  const at=u=>{if(u.sx==null){const G=C.gpos?C.gpos():[],g=G.length?G[u.gi%G.length]:null;u.sx=g?g.x:C.AX;u.ar=u.tp+.7+Math.abs(u.tx-u.sx)/120}};
  // 우웅: 0~1 (보라색 · 부풀기 · 떨림) — 콰앙 뒤 0.25초에 걸쳐 사라짐
  const tint=s=>{let m=0;for(const u of CV)m=Math.max(m,s<u.tp?sm(u.tc,u.tp,s):1-sm(u.tp,u.tp+.25,s));return m};
  const chT=s=>CV.length&&s>=CV[0].tc&&s<Math.max(...CV.map(u=>u.tp))+.25;
  // 화면 흔들림 (px)
  const shake=s=>{let m=0;
   for(const u of CV){if(s>=u.tc&&s<u.tp)m=Math.max(m,3.5*sm(u.tc,u.tp,s));if(s>=u.tp&&s<u.tp+.6)m=Math.max(m,11*(1-(s-u.tp)/.6))}
   for(const u of DR)if(s>=u.tl&&s<u.tl+.45)m=Math.max(m,8*(1-(s-u.tl)/.45));
   for(const o of FX){const d=s-o.t0,[t,a,l]=({met:[.9,11,.5],fus:[2.4,10,.5],apo:[.5,16,1],doom:[1.95,13,.6],fear:[.45,4,.3]})[o.fx]||[0,0,0];if(l&&d>=t&&d<t+l)m=Math.max(m,a*(1-(d-t)/l))}
   for(const o of FX)if(o.fx==='mana'){const d=s-o.t0;if(d>.5&&d<(o.end||4))m=Math.max(m,d>=o.tA&&d<o.tB?6:3)}
   for(const o of FX)if(o.fx==='spx')for(let i=0;i<4;i++){const e=s-o.t0-i*SPG-1.9;if(e>=0&&e<.35)m=Math.max(m,7*(1-e/.35))}
   if(MS){if(s>=MS.tl&&s<MS.tl+.35)m=Math.max(m,5*(1-(s-MS.tl)/.35));if(s>=MS.te&&s<MS.te+.6)m=Math.max(m,13*(1-(s-MS.te)/.6))}
   for(const o of IN){if(o.ms||o.fx)continue;if(s>=o.t0&&s<o.t0+.4)m=Math.max(m,6*(1-(s-o.t0)/.4));if(o.fire)o.fire.forEach((t,i)=>{const d=s-t-(o.dv==='B'?.6:.47);if(d>=0&&d<.45)m=Math.max(m,(o.dv==='B'?(i?6:12):(i?2.5:5))*(1-d/.45))})}
   return m};
  // 살점 조각: 터진 곳에서 사방으로 · 땅에 닿으면 붙었다 사라짐
  const MEAT=['#c23a52','#a82844','#d6566a','#8e1e36'];
  const chunk=(x,cx,cy,r,rot,c,al)=>{x.save();x.globalAlpha=al;x.translate(cx,cy);x.rotate(rot);x.beginPath();
   for(let i=0;i<7;i++){const a=i/7*6.283,rr=r*(.72+.5*hs(i*3+r));i?x.lineTo(Math.cos(a)*rr,Math.sin(a)*rr):x.moveTo(Math.cos(a)*rr,Math.sin(a)*rr)}
   x.closePath();x.fillStyle=c;x.fill();x.lineWidth=2;x.strokeStyle='#3e0a18';x.stroke();x.fillStyle='rgba(255,190,200,.7)';x.beginPath();x.ellipse(-r*.25,-r*.3,r*.3,r*.18,-.5,0,6.283);x.fill();x.restore()};
  const gore=(x,u,gy,s)=>{const t=s-u.tp;if(t<0||t>2.6)return;const cy=gy-38,G=900;
   // 바닥 자국
   for(let i=0;i<5;i++){const dx=(hs(u.gi*9+i)-.5)*150,al=t<.35?t/.35:1-sm(1.4,2.6,t);x.save();x.globalAlpha=al*.75;x.fillStyle=i%2?'#7a1426':'#5a0c1c';x.beginPath();x.ellipse(u.sx+dx,gy+2,14+hs(i+u.gi)*16,4+hs(i+7)*3,0,0,6.283);x.fill();x.restore()}
   // 터지는 빛 · 보라 충격파
   if(t<.5){x.save();x.globalCompositeOperation='lighter';glow(x,u.sx,cy+40,'rgba(255,120,200,1)',1-t/.5,60+t*160);x.restore();
    x.save();x.globalAlpha=1-t/.5;x.strokeStyle='#d58cff';x.lineWidth=6*(1-t/.5)+1;x.beginPath();x.ellipse(u.sx,cy,20+t*260,10+t*120,0,0,6.283);x.stroke();x.restore()}
   // 살점 · 핏방울
   for(let i=0;i<16;i++){const a=-Math.PI*(.08+.84*hs(u.gi*31+i)),v=170+190*hs(i*5+u.gi),vx=Math.cos(a)*v*(i%2?1:-1)*.9,vy=Math.sin(a)*v;
    let px=u.sx+vx*t,py=cy+vy*t+G*t*t/2,rot=t*(4+i),al=1;const tg=(-vy+Math.sqrt(vy*vy+2*G*(gy-cy)))/G;   // 땅에 닿는 시각
    if(t>tg){px=u.sx+vx*tg;py=gy-2;rot=tg*(4+i);al=1-sm(tg+.5,tg+1.6,t)}
    chunk(x,px,py,4+hs(i+u.gi*3)*6,rot,MEAT[i%4],al)}
   for(let i=0;i<22;i++){const a=-Math.PI*hs(i*7+u.gi),v=120+260*hs(i*11),px=u.sx+Math.cos(a)*v*t,py=cy+Math.sin(a)*v*t+G*t*t/2;if(py>gy)continue;
    x.save();x.globalAlpha=1-t/1.2;x.fillStyle=i%3?'#9a1630':'#d84060';x.beginPath();x.arc(px,py,2+i%3,0,6.283);x.fill();x.restore()}};
  // 우웅: 고블린 쪽으로 빨려 들어가는 보라 기운 · 좁혀지는 고리
  const hum=(x,gy,s)=>{if(!chT(s))return;const G=C.gpos?C.gpos():[];for(const g of G){for(const u of CV){if(s<u.tc||s>=u.tp)continue;const q=sm(u.tc,u.tp,s),cy=gy-40;
    x.save();x.globalCompositeOperation='lighter';glow(x,g.x,cy+30,'rgba(170,60,255,1)',.35+.45*q,50+q*40);
    for(let i=0;i<10;i++){const ph=((s*1.3+i/10)%1),r=(1-ph)*90,a=i*2.4+s*3;x.globalAlpha=ph*.9;x.fillStyle='#d9a2ff';x.beginPath();x.arc(g.x+Math.cos(a)*r,cy+Math.sin(a)*r*.6,2.5,0,6.283);x.fill()}
    const rp=(s*2.2)%1;x.globalAlpha=(1-rp)*.6*q;x.strokeStyle='#b46cff';x.lineWidth=2;x.beginPath();x.ellipse(g.x,cy,70*(1-rp)+10,36*(1-rp)+6,0,0,6.283);x.stroke();x.restore();break}}};
  // 기지 → 화면 좌표 (둥지 원본 px, y는 아래에서)
  const nk=()=>C.nest.k,nX=X=>C.nest.L+X*nk(),nY=(Hh,Y)=>Hh-C.nest.B-Y*nk();
  const devPos=(o,Hh)=>({x:nX(o.d[2]),y:nY(Hh,o.d[3]),s:o.d[4]*nk()*1.02});
  const devF=(o,s)=>{if(o.dv==='T'){let f='tur6';for(const t of o.fire){const d=s-t;if(d>=0&&d<.6)f=d<.1?'tur2':d<.25?'tur3':d<.35?'tur4':'tur5'}return f}
   let d=-9;for(const t of o.fire)if(s>=t-.35)d=s-t;   // 다음 발사 0.35초 전부터 당김
   return d<-.35?'bal1':d<-.2?'bal2':d<0?'bal3':d<.12?'bal4':d<.4?'bal5':d<1.2?'bal6':'bal1'};
  const nestHide=s=>!!NB&&s>=NB.t0+.45;
  // 기지 변화 + 장치 (유닛 뒤 층)
  const nestDraw=(x,Hh,s)=>{if(!NB||s<NB.t0)return;const o=NB,im=img(o.nm),a=sm(o.t0+.12,o.t0+.45,s);
   if(im){const w=im.naturalWidth*o.d[0]*nk(),h=im.naturalHeight*o.d[0]*nk();x.save();x.globalAlpha=a;x.drawImage(im,nX(o.d[1]),Hh-C.nest.B-h,w,h);x.restore()}
   const p=devPos(o,Hh),f=devF(o,s),fi=img(f),an=ND[f];if(fi&&an){const w=fi.naturalWidth*p.s,h=fi.naturalHeight*p.s,pop=sm(o.t0+.3,o.t0+.55,s);x.save();x.globalAlpha=a;x.translate(p.x,p.y);x.scale(.6+.4*pop,.6+.4*pop);x.drawImage(fi,-an[0]*p.s,-an[1]*p.s,w,h);x.restore()}
   // 변하는 순간: 흙먼지 · 나무 조각
   const q=(s-o.t0)/.8;if(q<1){const cx=p.x,cy=p.y-20;x.save();for(let i=0;i<12;i++){const a2=i/12*6.283,r=(25+i%3*12)*(.4+q);x.globalAlpha=(1-q)*.8;x.fillStyle=i%2?'#b89a6a':'#8c6e46';x.beginPath();x.arc(cx+Math.cos(a2)*r*1.4,cy+Math.sin(a2)*r*.6,(10+i%4*4)*(.5+q*.8),0,6.283);x.fill()}
    for(let i=0;i<8;i++){const a2=-Math.PI*(.1+.8*hs(i+40)),v=120+90*hs(i+3);x.globalAlpha=1-q;x.fillStyle='#9a5a28';x.save();x.translate(cx+Math.cos(a2)*v*q,cy+Math.sin(a2)*v*q+200*q*q);x.rotate(q*9+i);x.fillRect(-6,-2,12,4);x.restore()}x.restore()}};
  // 쏘기: 포탄 · 화살 + 터짐 (맨 위 층)
  const fireDraw=(x,Hh,s,gy)=>{if(!NB||s<NB.t0)return;const o=NB,p=devPos(o,Hh),S=p.s*.45,ex=C.ex||C.VX+80;   // S: 시트 원본 px → 화면
   const boom=(bx,by,q,r,c)=>{x.save();x.globalCompositeOperation='lighter';glow(x,bx,by+r*.5,c,1-q,r*(.6+q));x.restore();x.save();for(let i=0;i<8;i++){const a2=i/8*6.283,rr=r*.5*(.4+q);x.globalAlpha=(1-q)*.7;x.fillStyle=i%2?'#8a8078':'#5e5650';x.beginPath();x.arc(bx+Math.cos(a2)*rr,by-q*20+Math.sin(a2)*rr*.5,r*.25*(.6+q),0,6.283);x.fill()}x.restore()};
   if(o.dv==='T'){for(const t of o.fire)for(const[k,dt,mx,my]of[[0,.02,48,-213],[1,.27,138,-263]]){const d=s-t-dt;if(d<0||d>1.1)continue;
     const sx=p.x+mx*S,sy=p.y+my*S,tx=ex-20+k*40+hs(t*7+k)*30,ty=gy-12,F=.45;
     if(d<F){const q=d/F,bx=sx+(tx-sx)*q,by=sy+(ty-sy)*q-Math.sin(q*Math.PI)*60;x.save();x.fillStyle='#2b2624';x.strokeStyle='#000';x.lineWidth=1.5;x.beginPath();x.arc(bx,by,5,0,6.283);x.fill();x.stroke();x.globalAlpha=.35;x.fillStyle='#d8d0c8';x.beginPath();x.arc(bx-8,by+2,4,0,6.283);x.fill();x.restore()}
     else boom(tx,ty,(d-F)/.6,46,'rgba(255,150,50,1)')}}
   else for(const t of o.fire){const d=s-t,F=.6;if(d<0||d>1.4)continue;const sx=p.x+150*S,sy=p.y-150*S,tx=ex-20+hs(t)*40,ty=gy-40;
    if(d<F){const q=d/F,A=95,ax=sx+(tx-sx)*q,ay=sy+(ty-sy)*q-Math.sin(q*Math.PI)*A,ang=Math.atan2((ty-sy)-A*Math.PI*Math.cos(q*Math.PI),(tx-sx)),ar=img('bal_arrow');   // 포물선 · 화살은 날아가는 방향을 봄
     if(ar){const L2=330*S,h=L2*ar.naturalHeight/ar.naturalWidth;x.save();x.translate(ax,ay);x.rotate(ang+.42);x.drawImage(ar,-L2/2,-h/2,L2,h);x.restore()}
     x.save();x.globalAlpha=.45;x.strokeStyle='#fff';x.lineWidth=2;x.beginPath();x.moveTo(ax-Math.cos(ang)*30,ay-Math.sin(ang)*30);x.lineTo(ax-Math.cos(ang)*90,ay-Math.sin(ang)*90);x.stroke();x.restore()}
    else boom(tx,ty+30,(d-F)/1,90,'rgba(255,190,90,1)')}};
  // 토템: 땅을 뚫고 올라옴 · 효과 날 때 빛남
  const totDraw=(x,gy,s)=>{for(const o of IN){if(!o.tt||s<o.t0)continue;const im=img(o.tt),h=95,d=s-o.t0,rise=sm(0,.45,d),bo=d>.45&&d<.65?Math.sin((d-.45)/.2*Math.PI)*5:0;
    // 갈라진 땅 · 흙
    if(d<1.2){x.save();x.globalAlpha=Math.min(1,(1.2-d)*2)*.9;x.strokeStyle='#3a2414';x.lineWidth=3;for(let i=0;i<6;i++){const a2=i/6*Math.PI+.2,r=(26+i*5)*Math.min(1,d*4);x.beginPath();x.moveTo(o.x,gy);x.lineTo(o.x+Math.cos(a2)*r*1.6*(i%2?1:-1),gy+Math.sin(a2)*4);x.stroke()}x.restore()}
    if(im){const w=h*im.naturalWidth/im.naturalHeight;x.save();x.beginPath();x.rect(0,0,9999,gy+3);x.clip();x.drawImage(im,o.x-w/2,gy+3-h*rise-bo-(1-rise)*0,w,h);x.restore()}
    if(d<.9){x.save();for(let i=0;i<14;i++){const a2=-Math.PI*(.12+.76*hs(i+o.x)),v=110+150*hs(i*3),q=d/.9;x.globalAlpha=1-q;x.fillStyle=i%2?'#7a5a34':'#a07848';x.beginPath();x.arc(o.x+Math.cos(a2)*v*q,gy-4+Math.sin(a2)*v*q+380*q*q,3+i%3*2,0,6.283);x.fill()}x.restore()}
    // 효과
    let pulse=-1;for(let r=2;r<=(C.maxR||2);r++){if(o.k==='치유의 토템'&&r%2===0)continue;const t=rT(r);if(s>=t&&s<t+1)pulse=s-t}
    if(o.k==='죽음의 토템'&&d>.8&&s<C.tEnd){const c=(s*1.1)%1;pulse=c<.6?c*1.6:-1;for(let i=0;i<3;i++){const q=((s*.8+i/3)%1),sx=C.VX+40+i*30,px=sx+(o.x-sx)*q,py=gy-60-Math.sin(q*Math.PI)*50;x.save();x.globalCompositeOperation='lighter';glow(x,px,py+8,o.c,.7*(1-q*.5),14);x.restore()}}
    if(pulse>=0&&pulse<1){const q=pulse;x.save();x.globalCompositeOperation='lighter';glow(x,o.x,gy-h*.75,o.c,(1-q)*.9,40+q*30);x.restore();
     x.save();x.globalAlpha=(1-q)*.8;x.strokeStyle=o.c;x.lineWidth=3;x.beginPath();x.ellipse(o.x,gy,20+q*150,6+q*24,0,0,6.283);x.stroke();
     if(o.k!=='죽음의 토템'){x.fillStyle=o.c;x.font="bold 16px 'Galmuri11',sans-serif";for(let i=0;i<5;i++){const px=o.x-120+i*60+hs(i)*20,py=gy-40-q*50-i%2*10;x.globalAlpha=(1-q);x.fillText('+',px,py)}}x.restore()}}};
  const fade=s=>1-sm(C.tEnd+.3,C.tEnd+.9,s);
  // 쓰러짐: hit 0.35초 → 뒤로 넘어지며 사라짐
  const death=(s,td)=>s<td?null:s<td+.35?{hit:1,al:1,rot:0,dx:-6*sm(td,td+.15,s)}:{hit:1,al:1-sm(td+.35,td+.8,s),rot:-1.3*sm(td+.35,td+.7,s),dx:-6};
  // 세계수: 6단계로 자람 · 라운드마다 회복 고리 (유닛 뒤 층)
  function tree(x,u,gy,s,ef){
   const d=death(s,u.td),tg=u.ta+.74,st=Math.min(18,1+Math.floor(Math.max(0,s-tg)*24));   // 18장 · 24fps · 마지막 장 유지
   const tf=d?1-sm(u.td+.4,u.td+1.2,s):1;
   if(s>=tg&&tf>0){const nm='eldt'+String(st).padStart(2,'0');put(x,img(nm),u.tx,gy+10,H(nm)||300,0,tf*ef,0)}
   for(let r=u.b+1;r<=u.lr;r++){const t=rT(r)+.53;if(s>t&&s<t+.9&&!(d&&s>u.td)){const q=(s-t)/.9;x.save();x.globalAlpha=(1-q)*ef;x.strokeStyle='#ffe27a';x.lineWidth=3;x.beginPath();x.ellipse(u.tx,gy,30+q*160,8+q*26,0,0,6.283);x.stroke();x.restore();glow(x,u.tx,gy-90,'rgba(255,240,150,1)',(1-q)*.6,110)}}
  }
  function draw(x,W,Hh,s,L=1){
   const gy=Hh-30;
   if(L===0){nestDraw(x,Hh,s);totDraw(x,gy,s)}   // 설치물은 결과창까지 남음
   if(L===2&&s<C.tEnd+1.5){fireDraw(x,Hh,s,gy);msDraw(x,gy,s);fxDraw(x,gy,s)}
   const ef=fade(s);if(ef<=0)return;
   if(L===1&&MO){const mo=sm(MO.t0,MO.t0+.3,s)*(1-sm(MO.t1+.2,MO.t1+.55,s));if(mo>0)mouth(x,MO.x,MY,mo)}
   if(L===2){sT=s;hum(x,gy,s);purp(x,Hh,tint(s))}
   if(L===1&&s!==QS.s){const dt=QS.s==null?0:Math.min(.1,Math.max(0,s-QS.s));QS.s=s;const vx=typeof C.VX==='function'?C.VX():C.VX,G={};   // 무리: 줄마다 살아 있는 순서대로 상대 쪽으로 겹쳐 들어가 모두 휘두름 · 쓰러지면 자리를 좁힘
    for(const u of U)if(u.k==='h'&&s>=u.ta&&!(s>=u.td)){(G[u.hg+'_'+u.row]=G[u.hg+'_'+u.row]||[]).push(u)}
    for(const k in G)G[k].sort((a,b)=>a.j-b.j).forEach((u,c)=>{u.col=c;const want=vx-24+c*20-u.row*12+u.hg*10;u.cx=s<u.ar?null:(u.cx==null?u.tx:u.cx+Math.max(-150*dt,Math.min(150*dt,want-u.cx)))})}
   for(const u of U){
    if(s<u.ta)continue;
    if(L===0){if(u.k==='e')tree(x,u,gy,s,ef);continue}
    if(L===2){if(u.mode==='conv'&&s>=u.tp){at(u);gore(x,u,gy,s)}continue}
    if(u.k==='h'){
     const d=death(s,u.td);if(d&&d.al<=0)continue;
     const pop=sm(u.ta,u.ta+.2,s),run=s<u.ar,cx=run?u.sx+(u.tx-u.sx)*sm(u.ta+.3,u.ar,s):(u.cx??u.tx),step=!run&&u.cx!=null&&Math.abs(u.cx-(u._pc??u.cx))>.1;u._pc=cx;
     let f=u.s+2,dx=0,bob=0;
     const rg=u.s==='rgk';if(rg)f='rgk0';
     if(s<u.ta+.3)f=rg?'rgk0':u.s+2;else if(run)f=rg?'rgk'+(t=>t<.135?1:t<.23?2:t<.365?3:2)((s+u.ph)%.46):u.s+(1+Math.floor(s*8+u.ph)%3);
     else if(step)f=rg?'rgk'+(t=>t<.135?1:t<.23?2:t<.365?3:2)((s+u.ph)%.46):u.s+(1+Math.floor(s*8+u.ph)%3);   // 앞이 비면 걸어서 채움
     else{const c=((s-u.ar)*1.3+u.ph/6)%1;if(c<.3){dx=Math.sin(c/.3*Math.PI)*14;f=u.s+(c<.15?1:3);bob=Math.sin(c/.3*Math.PI)*4}}
     if(d){f=u.sp?'hit_'+u.s.slice(2):'hit_'+u.s;dx=d.dx}
     if(s>=u.tb){f=f.replace('smh_d','smh_c');if(s<u.tb+.25&&!d)f='hit_smh_d'}
     if(pop<1)glow(x,cx,gy-u.y,u.sp?'rgba(110,230,90,.9)':u.s==='rgk'?'rgba(255,200,80,.9)':'rgba(190,110,255,.9)',1-pop,40);
     if(u.sp){x.save();x.filter='sepia(1) hue-rotate(50deg) saturate(2.6) brightness(.95)'}
     put(x,img(f),cx+dx,gy-u.y-bob,(u.sp?70:H(u.s+2)||90)*(.4+.6*pop),u.sp&&run?1:0,(d?d.al:1)*ef*pop,d?d.rot:0);
     if(u.sp)x.restore();
     if(s>=u.tb&&s<u.tb+.8)shield(x,cx+14,gy-u.y-30,(s-u.tb)/.8);
    }else if(u.k==='l'){
     let on=true,te=-1;for(const[t,v]of u.ev)if(s>=t){on=v;te=t}
     let d=null,rv=0;if(!on)d=death(s,te);else if(te>=0)rv=1-sm(te,te+.5,s);
     if(d&&d.al<=0)continue;
     const run=s<u.ar;let f='lamb_m2',jy=0,dx=0,cx=u.tx,pop=1,land=-1,clip=0;
     if(u.mode==='drop'){
      if(s<u.ta+.28)continue;
      if(s<u.tl){const q=(s-u.ta-.28)/(u.tl-u.ta-.28);f=q<.45?'lamb_a3':'lamb_a4';jy=(gy-u.y-MY-10)*(1-q*q);pop=.6+.4*q;cx=MO.x+(u.lx-MO.x)*sm(0,.7,q);clip=1}
      else if(s<u.tw){const p=s-u.tl;land=p;cx=u.lx;f=p<.45?'lamb_a5':p<.8?'lamb_a6':p<1.02?'lamb_a7':'lamb_a8';if(p<.45)dx=Math.sin(p*60)*2}
      else if(run){cx=u.lx+(u.tx-u.lx)*(s-u.tw)/(u.ar-u.tw);f='lamb_m'+(1+Math.floor(s*9)%5)}}
     else{
      if(s<u.tp)continue;   // 아직 고블린
      at(u);const bp=s-u.tp;pop=bp<.18?.2+bp/.18*.95:bp<.32?1.15-(bp-.18)/.14*.15:1;   // 살점 속에서 쑥 (살짝 넘쳤다 돌아옴)
      const tr=u.tp+.7;cx=s<tr?u.sx:u.sx+(u.tx-u.sx)*Math.min(1,(s-tr)/(u.ar-tr));
      if(bp<.7)f=bp<.35?'lamb_a8':'lamb_a2';else if(s<u.ar)f='lamb_m'+(1+Math.floor(s*9)%5)}
     if(!run&&s<C.tEnd){   // 공격: 제자리에서 크게 뛰었다가 실패하고 엉엉
      const p=((s-u.ar)+u.ph)%2.8;
      if(p<.15)f='lamb_a1';else if(p<.3)f='lamb_a2';
      else if(p<.62){f='lamb_a3';jy=110*Math.sin((p-.3)/.32*Math.PI/2)}
      else if(p<.85){f='lamb_a4';jy=110*(1-sm(.62,.85,p))}
      else if(p<1.25){f='lamb_a5';dx=Math.sin(p*60)*2}else if(p<1.65)f='lamb_a6';else if(p<1.95)f='lamb_a7';else f='lamb_a8'}
     else if(!run)f='lamb_a8';
     if(d){f='hit_lamb';dx=d.dx;jy=0}
     if(u.mode==='conv'&&s<u.tp+.5)glow(x,cx,gy-u.y,'rgba(255,90,140,1)',1-sm(u.tp,u.tp+.5,s),90);
     if(rv>0)glow(x,cx,gy-u.y,'rgba(255,150,220,1)',rv,80);
     if(clip){x.save();x.beginPath();x.rect(0,MY,W,Hh);x.clip()}   // 입 안쪽에서 빠져나오는 것처럼
     put(x,img(f),cx+dx,gy-u.y-jy,(H(f)||85)*(u.mode==='conv'?pop:.4+.6*pop),0,(d?d.al:1)*ef*pop*(1-rv*.6),d?d.rot*.6:0);
     if(clip)x.restore();
     if(!run&&!d&&s<C.tEnd){const p=((s-u.ar)+u.ph)%2.8;if(p>=.83&&p<1.4)dust(x,cx,gy-u.y,(p-.83)/.57)}   // 떨어진 자리 흙먼지
     if(land>=0&&land<.7)dust(x,cx,gy-u.y,land/.7,1.6);   // 하늘에서 쿵
    }else if(u.k==='s'){
     const p=u.p,d=death(s,u.td);if(d&&d.al<=0&&!u.boom)continue;
     const pop=sm(u.ta,u.ta+.3,s),by=gy-(p.fly?28+Math.sin(s*2.4)*6:0);
     const c=((s-u.ta)/1.4)%1,act=s>u.ta+.6&&c<.35&&s<C.tEnd;
     let f=p.s+(act?(p.atk?'':'3'):(['2','2','1','2'][Math.floor(s*2.5)%4]));if(act&&p.atk)f='atk_'+p.s;
     if(d)f='hit_'+p.s;
     glow(x,u.x,by,p.c,(1-pop)*.9+(act?.25:0),55);
     if(!d||d.al>0)put(x,img(f),u.x+(d?d.dx:0),by,(H(p.s+'2')||75)*(.3+.7*pop),0,(d?d.al:1)*ef*pop,d?d.rot*.5:0);
     if(act&&!d){const q=c/.35,ex=C.VX+50;   // 공격 한 번: 물방울 · 불꽃 · 바람 칼날
      x.save();x.globalCompositeOperation='lighter';
      if(p.s==='sp_fire'){const r=8+q*26;glow(x,ex-30,gy-10,p.c,1-q,r)}
      else{const px=u.x+20+(ex-u.x-20)*q,py=by-40-Math.sin(q*Math.PI)*(p.back?50:10);x.globalAlpha=1-q*.3;x.fillStyle=p.c;x.beginPath();
       if(p.s==='sp_water')x.arc(px,py,6,0,6.283);else{x.ellipse(px,py,5,16,.3,0,6.283)}x.fill()}
      x.restore()}
     if(u.boom&&d){const q=sm(u.td+.3,u.td+.9,s);if(q>0&&q<1)glow(x,u.x,by,'rgba(255,140,40,1)',1-q,30+q*90)}
    }else{
     // 세계의 주술사 (960x896 원본에서 656x544 칸을 잘라 절반 크기 · 발 위치 칸 안 (320,522)) · 몸 높이 95px
     const d=death(s,u.td);
     if(d&&d.al<=0)continue;
     const P2=i=>String(i).padStart(2,'0'),fr=(D,ms)=>{let a=0;for(let i=0;i<D.length;i++){a+=D[i];if(ms<a)return i+1}return D.length};
     const pop=sm(u.ta,u.ta+.3,s),es=s-u.ta;let f=u.g+'_b';   // 소환·회복 사이엔 기본 그림 (source/base.png)
     if(es<1.38)f=u.g+'_s'+P2(fr([90,110,125,95,90,100,130,360,135,145],es*1e3));   // 소환: 740ms(8번째 컷)에 세계수
     for(let r=u.b+1;r<=u.lr;r++){const t=rT(r);if(s>=t&&s<t+1.081)f=u.g+'_h'+P2(fr([90,85,80,80,90,105,156,100,95,110],(s-t)*1e3))}   // 라운드마다 회복: 530ms(7번째 컷)에 회복 고리
     if(d)f=u.g+(s-u.td<.078?'_x01':'_x02');   // 피격 2컷 → 넘어지며 사라짐
     glow(x,u.x,gy,'rgba(160,255,150,1)',(1-pop)*.9,60);
     const K=95/463,pp=.3+.7*pop,al=(d?d.al:1)*ef*pop,bb=Math.sin(s*2)*1.5;
     if(f===u.g+'_b'){const B=u.g==='eldc'?{w:1086,h:1448,b:1439,c:518.5,t:9}:{w:660,h:880,b:873,c:320.5,t:6},k=95/(B.b-B.t),hx=u.x-24*K;   // 치마 아랫단 가운데를 모션 그림과 같은 자리에
      put(x,img(f),hx+(B.w/2-B.c)*k*pp,gy+(B.h-B.b)*k*pp+bb,B.h*k*pp,0,al,0)}
     else put(x,img(f),u.x-8*K+(d?d.dx:0),gy+22*K+bb,544*K*pp,0,al,d?d.rot*.6:0);
    }
   }
  }
  const busy=s=>FX.some(o=>o.fx==='pro'&&s>=o.t0-.3&&s<o.t0+PRE);
  // 마을이 맞는 순간 [시각, 세기] (C.vhits = 보통 스킬)
  const VH=[...(C.vhits||[])];
  for(const o of FX){const t=o.t0;if(o.fx==='met')VH.push([t+.9,1]);else if(o.fx==='fus')VH.push([t+2.4,1]);else if(o.fx==='apo')VH.push([t+.5,1],[t+.9,.7],[t+1.3,.5]);else if(o.fx==='doom')VH.push([t+1.95,1]);else if(o.fx==='spx')for(let i=0;i<4;i++)VH.push([t+i*SPG+1.9,.8]);else if(o.fx==='pup')for(let u=.85;u<2.4;u+=.66)VH.push([t+u,.25])}
  if(MS)VH.push([MS.tl,.5],[MS.te,1]);
  for(const o of IN)if(o.fire)o.fire.forEach(t=>VH.push([t+(o.dv==='B'?.6:.47),.35]));
  const vhit=s=>{let m=0;for(const[t,k]of VH){const e=s-t;if(e>=0&&e<.45)m=Math.max(m,k*(1-e/.45))}
   for(const o of FX)if(o.fx==='mana'){const d=s-o.t0;if(d>.6&&d<2.9&&C.vil&&o.mx!=null){const V=C.vil(),X=o.mx;if(V&&Math.abs(X-V[0])<V[2]*.55)m=Math.max(m,.6+.2*Math.sin(d*40))}}
   return m};
  // 종말의 예언 도중엔 컷인을 미룸
  const hitX=s=>{const r=[];for(const o of FX)if(o.fx==='mana'&&o.mx!=null){const d=s-o.t0;if(d>.6&&d<(o.end||4))r.push(o.mx)}   // 지금 적을 때리는 자리 (적 피격 동작용)
   for(const o of IN)if(o.fire)for(const t of o.fire){const d=s-t-(o.dv==='B'?.6:.47);if(d>=0&&d<.12)r.push(C.ex||C.VX+80)}return r};
  const treeX=()=>{const u=U.find(u=>u.k==='e');return u?u.tx:null};
  return{draw,tint,shake,nestHide,top,busy,vhit,VH,hitX,treeX};
 }
 // 이 연출이 끝나려면 스킬 뒤 몇 초가 필요한지 (짧은 전투는 그만큼 늘림)
 const PRE0=8.5;const need=P=>Math.max(0,...insts(P).map(k=>{const q=INST[k];return q.ms?4.8:q.fx==='fus'?3.5:q.fx==='apo'?3:q.fx==='met'?2.2:q.fx==='pro'?PRE0:q.fx==='doom'||q.fx==='pup'?3:q.fx==='fear'?2.4:q.fx==='spx'?4.2:q.fx==='mana'?4.3:0}));
 return{names,make,need};
})();
/* ---------- 주인공 {{user}} (공격 때 항상 따로 나옴) : 그림은 깃허브 battle/ u_* ----------
   P.uj = 직업군 · 기본은 동굴 앞에 서 있음 · 전사·영웅만 앞으로 걸어가 싸움 */
const USRV=(()=>{
 const R=(p,n)=>Array.from({length:n},(_,i)=>p+(i+1));
 const ALL=['u_std','u_hit',...R('u_cast',4),...R('u_mv',3),...R('u_atk',4),...R('u_rng',4),...R('u_cmd',2),...R('u_eat',6),...R('u_thr',4),...R('u_jf',6),...R('u_js',6),...R('u_out',5),...R('u_win',3),...R('u_lose',6),'arrow1','shield_y',...R('ubal',6),'bal_arrow'];
 const UB={"ubal1":[125.0,208.7],"ubal2":[125.0,208.7],"ubal3":[126.7,207.3],"ubal4":[137.2,208.7],"ubal5":[120.3,206.8],"ubal6":[125.9,207.8]};   // 발리스타 배치: 주인공이 발리스타를 돌림 (받침 아래 가운데 기준점)
 const hs=j=>{const h=Math.sin(j*12.9898+7.3)*43758.5453;return h-Math.floor(h)};
 const sm=(a,b,t)=>{t=Math.min(1,Math.max(0,(t-a)/(b-a)));return t*t*(3-2*t)};
 const seq=(L,t)=>{let a=0;for(const[f,d]of L){if(t<a+d)return f;a+=d}return L[L.length-1][0]};   // [[그림,초],...]
 const len=L=>L.reduce((a,b)=>a+b[1],0);
 const APPLE=[['u_eat1',.35],['u_eat2',.35],['u_eat3',.3],['u_eat4',.35],['u_eat5',.4],['u_eat3',.3],['u_eat4',.35],['u_eat5',.4],['u_eat6',.5],['u_thr1',.4],['u_thr2',.35],['u_thr3',.3],['u_thr4',1.2]];
 const JS=[...R('u_js',6),...R('u_js',6)].map(f=>[f,.26]),JF=R('u_jf',6).map((f,i)=>[f,i===5?.8:i>2?.32:.26]);   // 성공: 두 바퀴 돌림 · 실패: 떨어뜨리고 머리 긁적
 const CAST=[['u_cast3',.35],['u_cast1',.3],['u_cast2',.6],['u_cast4',.45]],RNG=[['u_rng1',.35],['u_rng2',.3],['u_rng3',.3],['u_rng4',.5]],CMD=[['u_cmd1',.6],['u_cmd2',.9],['u_cmd1',.4]];
 const ATK=[['u_atk1',.3],['u_atk2',.25],['u_atk3',.22],['u_atk4',.4]];
 // C = {U, P, good, X0:처음 자리, XF:전사가 멈추는 곳, tCharge, tMelee, tEnd(승패), tRes, SKE, rd(라운드 길이), ex:적 앞}
 function make(C){
  const IM={},img=n=>{if(!C.U[n])return null;if(!IM[n]){IM[n]=new Image();IM[n].src=C.U[n]}return IM[n].complete&&IM[n].naturalWidth?IM[n]:null};Object.keys(C.U||{}).forEach(img);   // 처음부터 모두 불러둠 (처음 쓰는 순간 비어 보이지 않게)
  const J=String(C.P.uj||''),walk=J==='warrior'||J==='hero';
  const BAL=(Array.isArray(C.P.usk)?C.P.usk:[]).includes('발리스타 배치'),bT=BAL?(((C.SKE||[]).find(e=>e.k==='발리스타 배치')||{}).t||2.3):0;
  const BS=[['ubal1',.3],['ubal2',.2],['ubal3',.2],['ubal4',.2],['ubal5',.25],['ubal6',.25]],BL=1.4;   // 감기 → 장전 → 조준 → 발사 → 다시 장전
  const bShots=[];if(BAL)for(let t=bT+.35+.7;t<C.tEnd;t+=BL)bShots.push(t);
  const MG=[];if(J==='mage'){const ts=[...new Set((C.SKE||[]).map(e=>e.t))].sort((a,b)=>a-b);for(const t of ts){const w=MG[MG.length-1];if(w&&t-.65<w.b)w.b=t+.6;else MG.push({a:t-.65,b:t+.6})}}   // 마법사 시전 구간: 겹치면 하나로 (팔 뻗은 채 이어 쏨)
  const OUT=J==='outer'?(C.SKE||[]).map(e=>e.t):[];
  const brk=[];   // 홉고블린 방패 날아감 [시각, x, 바닥에서 높이, 그림]
  const loop=(L,t)=>seq(L,((t%len(L))+len(L))%len(L));
  const jug=t=>{let a=0;for(let c=0;c<99;c++){const L=hs(c)<.5?JS:JF,n=len(L);if(t<a+n)return seq(L,t-a);a+=n}return 'u_js1'};   // 광대: 한 번마다 성공 / 실패 반반
  const idle=t=>J==='jester'?jug(t):loop(APPLE,t);
  const XFv=()=>{const fr=C.FR?C.FR():null;if(fr==null)return C.XF;const im=img('u_std'),w=im?im.naturalWidth/2:60;return fr-w*.2};   // 근접: 상대 앞면에 닿는 자리 (몸 앞쪽 30%가 겹침)
  let jt=null;   // 아리엘 합동 승리: 주인공이 아리엘 왼쪽 아래에 도착한 시각
  function pose(s){
   let x=C.X0,f='u_std',fl=0,bolt=null;
   if(C.good&&C.joint&&s>=C.tEnd){const tx=C.joint();if(tx!=null){const x0=walk?XFv():C.X0,d=Math.abs(tx-x0),v=Math.max(110,d/2.2),ta=C.tEnd+d/v;   // 일반 승리 동작 대신 걸어가서 합동 모션 (2.2초 안에 도착)
    if(s<ta)return{x:x0+Math.sign(tx-x0)*(s-C.tEnd)*v,f:'u_mv'+(1+Math.floor(s*8)%3),bolt,fl:tx<x0};
    jt=ta;return{x:tx,f:null,bolt,joint:s-ta}}}
   if(s>=C.tEnd){   // 승리 · 패배 (패배면 놀랐다가 혼자 먼저 도망)
    const x0=walk?XFv():C.X0,d=s-C.tEnd;x=x0;
    if(C.good)f=loop([['u_win1',.25],['u_win2',.3],['u_win3',.25],['u_win2',.3]],d);
    else if(d<.75)f=['u_lose1','u_lose2','u_lose3'][Math.min(2,Math.floor(d/.25))];
    else{f='u_lose'+(4+Math.floor(d*9)%3);x=x0-(d-.75)*260}
    return{x,f,bolt}}
   if(!C.good&&s>=C.tEnd-.5)return{x:walk?XFv():C.X0,f:'u_hit',bolt};
   if(walk){
    if(s<C.tCharge)f=idle(s);
    else if(s<C.tCharge+Math.abs(XFv()-C.X0)/110){x=C.X0+Math.sign(XFv()-C.X0)*(s-C.tCharge)*110;f='u_mv'+(1+Math.floor(s*8)%3)}   // 걷는 속도 110px/초 (거리가 멀면 늦게 도착)
    else if(C.FR&&C.FR()==null){x=C.ux??XFv();f=idle(s)}   // 닿을 적이 없음: 휘두르지 않음
    else{const xt=XFv();C.ux=C.ux==null?xt:C.ux+Math.max(-4,Math.min(4,xt-C.ux));x=C.ux;const t=s-C.tMelee,c=Math.floor(t/len(ATK));f=c%3===2&&t-c*len(ATK)>len(ATK)-.3?'u_hit':loop(ATK,t);if(f==='u_atk1'||f==='u_atk2')x-=0;else if(f!=='u_hit')x+=10}
    return{x,f,bolt}}
   if(J==='mage'){const w=MG.find(w=>s>=w.a&&s<w.b+.45);if(!w){const p=MG.filter(w=>s>=w.b+.45).pop();return{x,f:idle(p?s-p.b-.45:s),bolt}}const d=s-w.a;return{x,f:d<.35?'u_cast3':d<.65?'u_cast1':s<w.b?'u_cast2':'u_cast4',bolt}}   // 아무것도 안 할 때만 대기 동작
   if(s<2.2)return{x,f:idle(s),bolt};
   const t=s-2.2;
   if(J==='outer'){const e=OUT.filter(t0=>s>=t0&&s<t0+Math.max(1.6,C.rd)).pop();if(e!=null){const d=s-e;f=d<1?'u_out'+(1+Math.min(4,Math.floor(d/.2))):'u_out5'}else f=idle(s)}
   else if(J==='crossbow'){f=loop(RNG,t);const c=((t%len(RNG))+len(RNG))%len(RNG);if(c>=.65&&c<1.25)bolt=(c-.65)/.6}
   else if(J==='commander')f=loop(CMD,t);
   else f=idle(s);   // 평화주의자 · 광대 · 그 밖: 대기 동작
   return{x,f,bolt}}
  function balDraw(x,Hh,s){const gy=Hh-30,cx=C.X0+10,d=s-bT;let f='ubal6';
   if(s<C.tEnd){const c=d-.35;f=c<0?'ubal2':seq(BS,c%BL)}
   const im=img(f),an=UB[f];if(im&&an){const pop=sm(0,.25,d);x.save();x.translate(cx,gy);x.scale(.5*(.6+.4*pop),.5*(.6+.4*pop));x.drawImage(im,-an[0],-an[1]);x.restore()}
   if(d<.6){const q=d/.6;x.save();for(let i=0;i<10;i++){const a=i/10*6.283;x.globalAlpha=(1-q)*.8;x.fillStyle=i%2?'#b89a6a':'#8c6e46';x.beginPath();x.arc(cx+Math.cos(a)*(30+q*40),gy-20+Math.sin(a)*(10+q*15),(9+i%3*4)*(.5+q),0,6.283);x.fill()}x.restore()}
   const ar=img('bal_arrow'),ex=C.ex;for(const t of bShots){const e=s-t,F=.55;if(e<0||e>1)continue;const sx=cx+60,sy=gy-62,tx=ex-30+hs(t)*50,ty=gy-30;
    if(e<F&&ar){const q=e/F,A=80,px=sx+(tx-sx)*q,py=sy+(ty-sy)*q-Math.sin(q*Math.PI)*A,L=62,h=L*ar.naturalHeight/ar.naturalWidth;x.save();x.translate(px,py);x.rotate(Math.atan2((ty-sy)-A*Math.PI*Math.cos(q*Math.PI),tx-sx)+.42);x.drawImage(ar,-L/2,-h/2,L,h);x.restore()}
    else if(e>=F){const q=(e-F)/.65;x.save();x.globalCompositeOperation='lighter';const g=x.createRadialGradient(tx,ty,0,tx,ty,30+q*40);g.addColorStop(0,`rgba(255,200,120,${1-q})`);g.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=g;x.fillRect(tx-80,ty-80,160,160);x.restore();
     x.save();for(let i=0;i<7;i++){const a=-Math.PI*(.1+.8*hs(i+t)),v=60+60*hs(i);x.globalAlpha=1-q;x.fillStyle='#8a6a44';x.beginPath();x.arc(tx+Math.cos(a)*v*q,ty+Math.sin(a)*v*q+90*q*q,3,0,6.283);x.fill()}x.restore()}}}
  let lastIm=null;
  function draw(x,W,Hh,s){
   const gy=Hh-30;if(s>=C.tRes&&jt==null)return;
   if(BAL&&!C.noUser&&s>=bT&&(C.good||s<C.tEnd))balDraw(x,Hh,s);   // 발리스타 배치: 그동안 주인공 그림 대신
   const p=pose(s);
   if(p.joint!=null){if(!C.noUser){const k=Math.floor(p.joint*24)+1,ji=k<=40?img('arj_u'+String(k).padStart(3,'0')):null;if(ji)x.drawImage(ji,p.x-60,gy-131)}return}   // 합동 모션 User 트랙 (기준점 60,131 = 발) · 40컷 뒤 사라짐
   const im=C.noUser||(BAL&&s>=bT&&(C.good||s<C.tEnd))?null:img(p.f)||lastIm||img('u_std');if(im)lastIm=im;   // 아직 안 불러졌으면 바로 앞 그림 유지
   if(im){const h=im.naturalHeight/2,w=im.naturalWidth/2,al=p.x<-40?0:1;x.save();x.globalAlpha=al;if(p.fl){x.translate(p.x,0);x.scale(-1,1);x.translate(-p.x,0)}x.drawImage(im,p.x-w/2,gy-h,w,h);x.restore()}
   if(p.bolt!=null&&!C.noUser&&!(BAL&&s>=bT)){const a=img('arrow1'),bx=p.x+30+(C.ex-p.x-30)*p.bolt;if(a){x.save();x.translate(bx,gy-48);x.drawImage(a,-16,-6,32,12);x.restore()}}
   for(const[t0,bx,by,n]of brk){const q=(s-t0)/.8;if(q<0||q>=1)continue;const sh=img(n);
    x.save();x.globalAlpha=1-q*q;x.translate(bx-24*q,Hh-by-46*Math.sin(q*Math.PI)+30*q*q);x.rotate(-q*7);if(sh)x.drawImage(sh,-12,-15,24,30);x.restore();
    if(q<.25){x.save();x.globalCompositeOperation='lighter';x.globalAlpha=(1-q*4)*.9;x.fillStyle='#fff2c0';x.beginPath();x.arc(bx,Hh-by,10+q*40,0,6.283);x.fill();x.restore()}}
  }
  const hand=(s,Hh)=>{if(J!=='mage'||C.noUser)return null;const p=pose(s),im=img(p.f)||img('u_std');return im?[p.x+im.naturalWidth*.2,Hh-30-im.naturalHeight*.3]:null};   // 마법이 나가는 손 위치
  const head=(s,Hh)=>{if(C.noUser)return null;const p=pose(s);if(p.joint!=null)return null;const im=img(p.f)||lastIm;return im?[p.x,Hh-30-im.naturalHeight/2]:null};   // 머리 꼭대기
  const boltHit=s=>{const p=pose(s);return p.bolt!=null&&p.bolt>.9};   // 석궁이 적에게 닿는 순간
  return{draw,brk,hand,head,boltHit,X:s=>pose(s).x,jt:()=>jt};
 }
 return{names:()=>ALL,make};
})();
function bldHits(H0){
 const H=H0||[];let last=-9;const hs=j=>{const h=Math.sin(j*12.9898+4.1)*43758.5453;return h-Math.floor(h)};
 const add=(t,k)=>{if(t-last<.14)return;H.push([t,k]);last=t};
 const lv=s=>{let m=0;for(const[t,k]of H){const e=s-t;if(e>=0&&e<.45)m=Math.max(m,k*(1-e/.45))}return m};
 const draw=(x,s,V,gy)=>{if(!V)return;for(const[t,k]of H){const e=s-t;if(e<0||e>.8||k<.3)continue;const q=e/.8;x.save();
  x.globalAlpha=(1-q)*.45*k;x.fillStyle='#c8b89a';for(let i=0;i<5;i++){x.beginPath();x.arc(V[0]+(i-2)*V[2]*.16,gy-8-e*20,(14+e*40)*(.7+hs(i+t)*.5),0,6.283);x.fill()}
  for(let i=0;i<Math.round(4+8*k);i++){const a=-Math.PI*(.08+.84*hs(i*7.3+t)),v=(90+140*hs(i+t*3))*k,px=V[0]+(hs(i*2+t)-.5)*V[2]*.5+Math.cos(a)*v*e,py=V[1]+Math.sin(a)*v*e+260*e*e;x.globalAlpha=1-q;x.fillStyle=i%3?'#7a5a3a':'#9a8a7a';x.setTransform(1,0,0,1,px,py);x.rotate(e*9+i);x.fillRect(-3,-3,6+i%3*2,5)}
  x.restore()}};
 const hit=(el,h,s,keep)=>{if(!el)return;if(h>0){el.style.transformOrigin='50% 100%';el.style.transform+=` translateX(${(Math.sin(s*97)*8*h).toFixed(1)}px) scale(${(1+.05*h).toFixed(3)},${(1-.08*h).toFixed(3)})`;el.style.filter=(keep?el.style.filter:'')+` brightness(${(1+1.2*h).toFixed(2)}) saturate(${(1-.4*h).toFixed(2)})`}else if(!keep)el.style.filter=''};
 return{H,add,lv,draw,hit};
}
async function battlePlay(P,UN){
 if(P&&P.log)P.log=P.log.map(x=>userName(x,UN));
 if(playing||!P)return;playing=true;diag.played++;
 const wait=ms=>new Promise(r=>setTimeout(r,ms));
 try{
  ensureHead();
  if(!document.getElementById('bt-style')){const st=document.createElement('style');st.id='bt-style';st.textContent=BT_CSS;document.head.appendChild(st)}
  const atk=P.m!=='def',us=P.us||'gob',ur=P.ur||null,en=P.en||'e_vill';
  const runF=a=>a==='arl'?['arl_i01','arl_i17','arl_i33','arl_i49']:a==='asc'?['asc3_i00','asc3_i07','asc3_i15','asc3_i22']:a==='nif'?['nif_i','nif_i','nif_i','nif_i']:a==='vmp'?['vmp_i','vmp_i','vmp_i','vmp_i']:a==='oni'?['oni_m01','oni_m04','oni_m06','oni_m09']:BT_STAND[a]?[a+'1',a+'2',a+'3',a+'4']:BT_STAND0[a]?[a+'0',a+'1',a+'2',a+'3']:[a+'1',a+'1',a+'2',a+'3'];
  const R=runF(us),RR=ur?runF(ur.anim):null,OG2=en==='e_ogre',E=OG2?['e_ogre0','e_ogre1','e_ogre3']:[en+'1',en+'2',en+'3'];   // 오우거: 0 서 있기 · 두 종류가 함께 옴
  // 무리마다 대표 1기 (공격만 · 1무리부터 순서대로) · 투석기는 움직이지 않음
  const SQ=atk&&Array.isArray(P.sq)&&P.sq.length?P.sq.slice(0,7).map(q=>({a:String(q.a||'gob'),s:q.s||'',p:q.p||'',cata:q.a==='cata',bt:q.bt==='b'?'b':q.bt==='s'?'s':'',cm:ACMSP[String(q.cm||'')]?String(q.cm):'',cmn:String(q.cmn||'')})):null;
  const SQF=q=>q.cata?['cata0','cata1','cata2','cata3','cata4','cata5','cata6']:runF(q.a);
  const VS=P.vt==='basic'||!P.vt?['vil1','vil2','vil3','vil4']:[P.vt+'_a',P.vt+'_b',P.vt+'_b',P.vt+'_c'];
  const cv=Math.min(3,Math.max(1,+P.cv||1)),CA='cave'+cv+'_a',CB='cave'+cv+'_b',CC='cave'+cv+'_c',CD='cave'+cv+'_d';
  const SEA=P.gr==='sea',NT=(SEA?'ship':'nest')+Math.min(5,Math.max(SEA?2:1,+P.nt||cv)),VN=BT_VN[P.rid]||'',NB={desert:'bg_desert',grass:'bg_grass',sea:'bg_sea',beach:'bg_beach',forest:'bg_forest'}[P.gr||'grass']||'';   // 통 배경
  const VB=atk&&P.vb?{n:Math.max(0,Math.min(4,+P.vb.n||0)),down:!!P.vb.down}:null,VBall=!!(VB&&!(+P.vb.left>0));   // VBall: 오우거가 다 쓰러져 바르가스가 직접 나섬   // vs 바르가스: 마을 대신 바르가스가 서 있고 오우거 무리가 마주 나옴
  const lu=(SQ0=>{const q=SQ0&&SQ0.find(q=>BT_LOOT[q.a]);return q?q.a:us})(atk&&Array.isArray(P.sq)?P.sq:null);   // 이겨서 돌아오는 건 무리 중 하나만
  const lootK=BT_LOOT[lu]||'lgob',L=[lootK+'1',lootK+'2',lootK+'3'],LF=(lu==='pal'||lu==='knight')?1:-1;   // 원본이 왼쪽을 보고 있는 전리품 그림 (팔라딘 · 고블린 전사)
  const names=new Set([NT,VN,NB,'sky',...(NB?[]:['ground_'+(P.gr||'grass')]),'cloud','cloud2','burst','swords','skull','win','lose','arrow1','fireball',...R,...E,...VS,CA,CB,CC,CD,...L,BT_HIT[us]||'hit_gob','hit_'+en.slice(2)]);
  if(RR){RR.forEach(n=>names.add(n));if(ur.pose&&ur.anim!=='asc')names.add(ur.pose)}
  const BOAT=q=>SEA&&q&&q.bt?q.bt:'',LB=SEA&&atk&&Array.isArray(P.sq)?((P.sq.find(q=>BT_LOOT[q.a])||{}).bt||''):'';   // 바다: 땅 무리는 배를 타고 (작은 배 s · 큰 배 b) · 하늘 무리는 그대로 날아감
  if(SEA&&SQ&&SQ.some(q=>q.bt))['bs1','bs2','bs3','bs4','hit_bs','bb','hit_bb'].forEach(n=>names.add(n));
  if(SQ)SQ.forEach(q=>{SQF(q).forEach(n=>names.add(n));if(BT_HIT[q.a])names.add(BT_HIT[q.a]);if(q.p&&q.a!=='asc'&&q.a!=='arl')names.add(q.p);if(q.s)names.add(q.s)});
  if(SQ)SQ.forEach(q=>{if(!q.cm)return;const c='acm'+q.cm+'_';names.add(c+'i');ACMSP[q.cm].hk.forEach((_,j)=>names.add(c+'h'+(j+1)));for(let j=1;j<=10;j++){const k=String(j).padStart(2,'0');names.add(c+'m'+k);names.add(c+'a'+k);if(q.cm==='14')names.add('pfire'+k)}});
  if(atk){SUMV.names(P).forEach(n=>names.add(n));USRV.names().forEach(n=>names.add(n))}
  SKFX.seqNames([...(P.log||[]).map(l=>SKFX.find(l)),...(Array.isArray(P.usk)?P.usk:[])].filter(Boolean)).forEach(n=>names.add(n));   // 스킬 그림
  names.add('dust1');names.add('dust2');if(OG2)['e_ogreb0','e_ogreb1','e_ogreb3','hit_ogreb'].forEach(n=>names.add(n));
  if(VB||(OG2&&!atk)){['e_ogre0','e_ogre1','e_ogre2','e_ogre3','hit_ogre','e_ogreb0','e_ogreb1','e_ogreb2','e_ogreb3','hit_ogreb','barg_idle','barg_bat','barg_yawn1','barg_yawn2','barg_w1','barg_w2','barg_w3','barg_sw1','barg_sw2','barg_sw3','barg_sw4','barg_r1','barg_r2','barg_r3','barg_r4','barg_r5','barg_hurt','barg_down','rock','rock_hit'].forEach(n=>names.add(n))}
  const ALC=en==='e_alc';if(ALC)for(let i=1;i<=8;i++)names.add('e_alc'+i);
  const ASC=(SQ&&SQ.some(q=>q.a==='asc'))||us==='asc'||(ur&&ur.anim==='asc');   // 어센션 (전설)
  const AQ=SQ?SQ.findIndex(q=>q.a==='arl'):-1,ARL=AQ>=0,ARLW=ARL&&(P.o==='win'||P.o==='great'||P.o==='pyrrhic')&&atk;   // 아리엘 (전설 · 공중 · 원거리) · 이기면 주인공과 합동 승리
  if(ARL){const P3=(i,n)=>String(i).padStart(n,'0');[['arl_i',64],['arl_h',16],['arl_a',48],['arl_u',64],['arl_g',23]].forEach(([p,n])=>{for(let i=1;i<=n;i++)names.add(p+P3(i,2))});for(let i=1;i<=4;i++)names.add('arl_pl'+i);for(let i=1;i<=8;i++){names.add('arl_pf'+i);names.add('arl_pi'+i)}
   if(ARLW){for(let i=1;i<=40;i++)names.add('arj_u'+P3(i,3));for(let i=1;i<=178;i++)names.add('arj_a'+P3(i,3))}}
  const NQ=SQ?SQ.findIndex(q=>q.a==='nif'):-1;   // 니플락시스 (전설)
  const VQ=SQ?SQ.findIndex(q=>q.a==='vmp'):-1;   // 알카드 (전설)
  const OQ=SQ?SQ.findIndex(q=>q.a==='oni'):-1;   // 바르가스 (전설)
  if(OQ>=0){['oni_i','hit_oni','oni_rock'].forEach(n=>names.add(n));for(let i=1;i<=19;i++){const k=String(i).padStart(2,'0');if(i<=10)names.add('oni_m'+k);if(i<=17)names.add('oni_a'+k);names.add('oni_u'+k)}}
  if(VQ>=0){['vmp_i','hit_vmp'].forEach(n=>names.add(n));for(let i=1;i<=20;i++){const k=String(i).padStart(2,'0');if(i<=12)names.add('vmp_m'+k);if(i<=14)names.add('vmp_a'+k);names.add('vmp_u'+k);names.add('vmp_x'+k)}}
  if(NQ>=0){['nif_i','hit_nif'].forEach(n=>names.add(n));for(let i=1;i<=20;i++)names.add('nif_x'+String(i).padStart(2,'0'));for(let i=1;i<=16;i++){const k=String(i).padStart(2,'0');if(i<=14)names.add('nif_m'+k);if(i<=15)names.add('nif_a'+k);names.add('nif_u'+k)}for(let i=1;i<=6;i++)names.add('nif_pt'+i)}
  if(ASC){const P2=k=>String(k).padStart(2,'0');for(let i=0;i<30;i++){names.add('asc3_i'+P2(i));names.add('asc3_x'+P2(i));if(i<18){names.add('asc3_k'+P2(i));names.add('asc3_g'+P2(i))}if(i<22)names.add('asc3_s'+P2(i));if(i<10)names.add('asc3_c'+P2(i));if(i<8){names.add('asc3fx_p'+i);names.add('asc3fx_g'+i)}}names.add('asc3_cl');names.add('asc3_h');
   [['sol_a',7],['sol_m',7],['sol_y',28,7],['sol_w',14],['sol_c',14],['sol_f',17],['sol_r',13]].forEach(([p,n,a])=>{for(let i=a||0;i<n;i++)names.add(p+P2(i))})}
  // 그림 미리 받기 (최대 5초)
  hobNames(names);const U={};await Promise.race([Promise.all([...names].map(async n=>{const u=btImg(n);if(u&&await decodeImg(u))U[n]=u})),wait(5000)]);hobFill(U);
  const src=n=>U[n]||(/0$/.test(n)&&U[n.slice(0,-1)+'1'])||'';
  const NEST=U[NT]?NT:'',VIL1=VN&&U[VN]?VN:'',NBG=NB&&U[NB]?NB:'';
  const fly=us==='drake',H=BT_SZ[us]||BT_SZ0,HR=ur?(BT_SZ[ur.anim]||BT_SZ0):BT_SZ0,HE=BT_ESZ[en]||105;
  const OK={fail:'실 패',win:'성 공',great:'대성공',lose:'방어 실패',pyrrhic:'상처뿐인 승리',retreat:'후 퇴'}[P.o]||'';
  const good=P.o==='win'||P.o==='great'||P.o==='pyrrhic';
  const rows=(P.rows||[]).map(r=>`<div class="bt-rc"><span>${esc(r[0])}</span><b class="${esc(r[2]||'')}">${esc(r[1])}</b></div>`).join('');
  document.body.innerHTML=`<div class="bt${P.gr==='magma'?' bt-magma':''}"><div class="bt-wrap"><div class="bt-card">
<div class="bt-tt"><span id="bx">${atk?'공격 중':'적의 습격'}</span><i>~</i><i>!</i></div>
<div class="bt-win${NBG?' bt-nb':''}" id="bw" style="background-image:url('${src(NBG||'sky')}')"><div class="bt-gr" style="background-image:url('${src('ground_'+(P.gr||'grass'))}')"></div>
<img id="bcave" src="${src(NEST||CA)}" style="left:${SEA&&NEST?0:10}px;bottom:${SEA&&NEST?22:NEST?34:50}px;width:${SEA&&NEST?235:NEST?190:150}px">
${VB?`<img id="bvil" src="${src('barg_idle')}" style="left:560px;bottom:26px;height:220px;width:220px;transform:scaleX(-1);z-index:4"><span class="bt-bn" id="bbn" style="left:670px;bottom:250px">바르가스</span><img id="brk" class="bt-o" src="${src('rock')}" style="width:115px;z-index:9"><img id="brh" class="bt-o" src="${src('rock_hit')}" style="width:150px;bottom:24px;z-index:9">${[0,1,2,3].slice(0,VB.n).map(j=>`<img id="bo${j}" class="bt-o" style="height:150px;bottom:${26+(j%2)*10}px;z-index:${6-j}">`).join('')}`:atk?`<img id="bvil" src="${src(VIL1||VS[0])}" style="right:10px;bottom:${VIL1?(SEA?24:36):52}px;width:${VIL1?(VN==='luxor'?250:SEA?260:230):190}px">`:''}
<img id="ben" class="bt-o" style="height:${HE}px;bottom:30px;z-index:6">${OG2&&!atk?`<img id="ben2" class="bt-o" style="height:${HE}px;bottom:38px;z-index:5"><img id="bbd" class="bt-o" src="${src('barg_w1')}" style="height:220px;width:220px;bottom:26px;z-index:4"><span class="bt-bn" id="bbn" style="bottom:250px">바르가스</span><img id="brk" class="bt-o" src="${src('rock')}" style="width:115px;z-index:9"><img id="brh" class="bt-o" src="${src('rock_hit')}" style="width:150px;bottom:24px;z-index:9">`:''}
<img id="brg" class="bt-o" style="height:${HR}px;bottom:30px;z-index:5">
<img id="bus" style="height:${H}px;bottom:${fly?90:30}px;z-index:6">
<img id="blt" class="bt-o" style="z-index:6">
<img id="bc1" class="bt-o" src="${src('cloud2')}" style="width:160px;z-index:7"><img id="bc2" class="bt-o" src="${src('cloud')}" style="width:110px;z-index:7">
<img id="bb1" class="bt-o" src="${src('burst')}" style="width:80px;z-index:8"><img id="bep" class="bt-o" src="${src('dust1')}" style="width:80px;z-index:8"><img id="bsw" class="bt-o" src="${src('swords')}" style="width:62px;z-index:8"><img id="bsk" class="bt-o" src="${src('skull')}" style="width:32px;z-index:8">
${SQ?SQ.map((q,i)=>`<img id="bqp${i}" class="bt-o" src="${src('dust1')}" style="width:80px;bottom:30px;z-index:7"><img id="bq${i}" class="bt-o" style="height:${BOAT(q)?(BOAT(q)==='b'?150:105):BT_SZ[q.a]||BT_SZ0}px;bottom:${BOAT(q)?22+(i%2)*8:q.a==='drake'?90:q.a==='asc'?70:q.a==='arl'?47:q.a==='nif'&&!BOAT(q)?20:q.a==='vmp'&&!BOAT(q)?18:q.a==='oni'&&!BOAT(q)?28:30+(i%2)*10}px;z-index:${q.cata?4:q.a==='asc'||q.a==='nif'||q.a==='vmp'||q.a==='oni'?7:6-(i%2)}">`).join(''):''}
${SQ?SQ.map((q,i)=>q.cm&&!BOAT(q)?`<img id="bqc${i}" class="bt-o" style="height:${ACMSP[q.cm].h}px;bottom:${(30+(i%2)*10-ACMSP[q.cm].ob).toFixed(1)}px;z-index:${5-(i%2)}">`:'').join('')+(SQ.some(q=>q.cm==='14'&&!BOAT(q))?`<img id="bpf" class="bt-o" style="height:${PFIRE.h}px;bottom:${(30-PFIRE.ob).toFixed(1)}px;z-index:8">`:''):''}
<img id="bpj" class="bt-o" style="z-index:9"><img id="bpj1" class="bt-o" style="z-index:9"><img id="bpj2" class="bt-o" style="z-index:9"><img id="bpj3" class="bt-o" style="z-index:9"><img id="bhb" class="bt-o" src="${src('burst')}" style="width:60px;z-index:9">${ASC?'<img id="bax" class="bt-o" style="width:120px;z-index:9"><canvas id="bjc" style="position:absolute;left:0;top:0;width:100%;height:100%;z-index:10;pointer-events:none"></canvas>':''}${ARL?'<canvas id="barl" style="position:absolute;left:0;top:0;width:100%;height:100%;z-index:11;pointer-events:none"></canvas>':''}
<img id="bban" class="bt-ban" src="${src(good?'win':'lose')}"><div class="bt-big" id="bbig" style="color:${good?'#d08a1c':'#c0462e'}">${OK}</div><div class="bt-log" id="blog"></div><canvas id="bsmt" style="position:absolute;left:0;top:0;pointer-events:none;z-index:1"></canvas><canvas id="bsmc" style="position:absolute;left:0;top:0;pointer-events:none;z-index:5"></canvas><canvas id="busr" style="position:absolute;left:0;top:0;pointer-events:none;z-index:7"></canvas><canvas id="bskc" style="position:absolute;left:0;top:0;pointer-events:none;z-index:11"></canvas></div>
<div id="bload"><div class="bt-bar"><div class="bt-fill" id="bfill"></div><span class="bt-pct" id="bpct">0%</span></div><div class="bt-tip" id="btip"></div></div>
<div class="bt-res" id="bres"><div class="bt-rs">${rows}</div><div class="bt-badge${good?' ok':''}">${esc(P.badge||'')}</div><button class="bt-ok" id="bok">확인</button></div>
<button class="bt-skip" id="bskip">건너뛰기 ›</button>
</div></div></div>`;
  const $=i=>document.getElementById(i);
  const fit=()=>{const k=Math.min(1,(innerWidth-16)/812,(innerHeight-60)/650);$('bw')&&(document.querySelector('.bt-wrap').style.transform=`scale(${k})`)};fit();addEventListener('resize',fit);
  await host.showContainer('fullscreen');
  // ----- 시간표 -----
  const XS=180,RX=70,XE0=780,XE=470,VX=VB?380:520;   // VX = 근접 무리가 닿는 곳 (마을 앞 · 바르가스전은 한가운데)
  const shots=[];  // [시작, 그림, 방향(1=왼→오), 맞는 쪽('us'|'en')]
  let t=2.2;
  const ourShot=ur?ur.shot:'',enShot=P.es||'';
  // 무리: 원거리·투석기는 동굴 앞, 근접은 마을 쪽부터 줄 섬
  const RI=SQ?SQ.map((q,i)=>i).filter(i=>SQ[i].s):[],MI=SQ?SQ.map((q,i)=>i).filter(i=>!SQ[i].s):[];
  // 이기면: 그 자리에 섰다가 뒤돌아 동굴로 (전리품은 무리 하나가 들고 감)
  const LUI=SQ?SQ.findIndex(q=>BT_LOOT[q.a]):-1;
  const goHome=(i,x0,F,s)=>{const tb=tBack+i*.12;
   if(s<tb)return{x:x0,img:F[0],fl:1,op:1};
   const r=(s-tb)/backDur,ld=i===LUI&&L.length;
   return{x:x0+(-80-x0)*Math.min(1,r),img:ld?L[Math.floor(s*4)%3]:F[1+Math.floor(s*6)%3],fl:ld?LF:-1,op:r<1?1:0}};
  const qw=q=>BOAT(q)?(BOAT(q)==='b'?150*1.47:105*1.81)*.8:(BT_SZ[q.a]||BT_SZ0)*(q.cata?.95:q.a==='elfr'?.6:q.a==='asc'?.62:.85);   // 대략 그림 너비
  // 원거리: 동굴 앞에 그림 너비만큼 띄워 섬 · 근접: 멈추지 않고 마을까지 걸어가 도착한 순서대로 들어감
  const MXa=(i,m)=>Math.round((VB?VX:(VIL1?545:530))-qw(SQ[i])*(VB?.9:.75)+(m%3)*16-16);   // 근접: 마을 앞(바르가스전은 한가운데)에 붙어 섬
  const SX=[];{let x=4;RI.forEach(i=>{const c=SQ[i].cm&&!BOAT(SQ[i])?48:0;SX[i]=x+c;x+=c+qw(SQ[i])+8});MI.forEach((i,m)=>{SX[i]=MXa(i,m)})}
  const slot=i=>SX[i],sxL=[];let bS=0;
  const WV=95,tIn=i=>.3+i*.9,arr=i=>tIn(i)+(SX[i]+100)/WV;   // 걷는 속도(px/초) · 들어오는 간격 · 도착 시각
  const SQT=SQ?(()=>{const am=MI.map(arr),ar=RI.map(arr),f=am.length?Math.min(...am):(ar.length?Math.max(...ar)+3:3);
   return{charge:Math.max(2.2,f-1),melee:f,end:(am.length?Math.max(...am)+.8:f)+3.5}})():null;
  if(SQ){
   t=SQT.charge;
   if(enShot)for(let q=2.2;q<SQT.melee;q+=1.6)shots.push([q,enShot,-1,'us']);
  }else if(ourShot||enShot){
   for(let i=0;i<2;i++){
    if(ourShot){shots.push([t,ourShot,1,atk?'vil':'en']);t+=.6}
    if(enShot){shots.push([t,enShot,-1,'us']);t+=.6}
   }
   t+=.5;
  }
  const tCharge=SQ?SQT.charge:t,tMelee=SQ?SQT.melee:t+.8,tMeleeEnd=Math.max((SQ?SQT.end:tMelee+2.9)+(VBall?1.5:0),atk?2.4+SUMV.need(P):0,NQ>=0&&(P.log||[]).some(x=>String(x).includes('갈채하라'))?arr(NQ)+NIF.UL+NIF.HOLD+1:0),tBan=tMeleeEnd+.2;   // 긴 스킬 연출은 끝까지 보이게
  if(SQ)RI.forEach((i,k)=>{for(let q=arr(i)+.4+k*.3+(SQ[i].a==='arl'?1.1:0);q<tMeleeEnd-.6;q+=SQ[i].cata?2:SQ[i].a==='arl'?2.1:1.3)shots.push([q,SQ[i].s,1,'vil',i])});   // 아리엘: 공격 모션 26컷(1.04초) 뒤 발사 · 2.1초마다   // 원거리: 자리 잡으면 끝까지 계속 사격
  else if(atk&&ourShot)for(let q=tMelee+.2;q<tMeleeEnd-.6;q+=.9)shots.push([q,ourShot,1,'vil']);
  const tBack=tBan+.8,backDur=good&&atk?4:(atk?1.6:1.8),tArr=tBack+backDur,tRes=Math.max(tArr+(good&&atk?1.1:.6),ARLW?tBan+2.2+7.42+.8:0);
  const logs=P.log||[],logT=logs.map((_,i)=>2.2+(tMeleeEnd-2.2)*i/Math.max(1,logs.length));
  // A시리즈 지휘관: 무리 대표 뒤에 섬 · 패시브는 무리가 칠 때 같이 (타격 시점 맞춤) · 효과형은 기록이 뜰 때
  const CMA=SQ?SQ.map((q,i)=>{if(!q.cm||BOAT(q))return null;const C=ACMSP[q.cm],len=C.a.reduce((a,b)=>a+b,0)/1e3,hm=C.hm/1e3,ta=arr(i),out=[];let end=-9;
   const add=T=>{const st=Math.max(T-hm,ta+.05);if(st>=end+.12&&st<tMeleeEnd){out.push(st);end=st+len}};
   if(C.fx)logs.forEach((l,j)=>{if(q.cmn&&String(l).includes(q.cmn+C.fx))add(logT[j]+hm)});
   else if(q.s)shots.filter(x=>x[4]===i).map(x=>x[0]).sort((a,b)=>a-b).forEach(add);
   else for(let n=Math.ceil(i*.37);;n++){const T=ta+(n-i*.37+.3)/2.2;if(T>=tMeleeEnd)break;add(T)}
   return{C,out,len}}):null;
  const FX0=VB?VX+80:610;
  const vEnd=atk?(P.o==='great'?3:P.o==='win'?2:1):0;
  const tBg=VBall?Math.max(tMelee+(tMeleeEnd-tMelee)*.42,SQ?SQT.end-3.5:tMelee):tMeleeEnd;   // 늦게 도착한 무리까지 붙은 뒤
  const tip=(VB?[[0,'바르가스의 거점으로 출격하는 중...'],[2.2,'오우거 무리가 마주 달려오는 중...'],[tMelee,'쿵쾅쿵쾅! 오우거 무리와 맞붙는 중...'],...(VBall?[[tBg,'바르가스가 직접 나섰다!']]:[]),[tBan,good?(VB.down?'바르가스를 쓰러뜨렸다!':'승리!'):'퇴각!'],[tBack,good?'둥지로 돌아가는 중...':'둥지로 도망치는 중...']]:atk?[[0,(P.ttl||'')+' 마을로 출격하는 중...'],[2.2,'화살과 마법이 오가는 중...'],[tCharge,'마을로 돌격하는 중...'],[tMelee,'툭탁툭탁! 마을에서 싸우는 중...'],[tBan,good?'승리!':'퇴각!'],[tBack,good?'전리품을 챙겨 느긋하게 둥지로 돌아가는 중...':'둥지로 도망치는 중...']]
   :[[0,(P.ttl||'')+'의 병력이 둥지로 몰려오는 중...'],[2.2,'화살과 마법이 오가는 중...'],[tCharge,'적이 동굴로 돌격해 오는 중...'],[tMelee,'툭탁툭탁! 동굴 앞에서 싸우는 중...'],[tBan,good?'막아 냈다!':'둥지가 뚫렸다...'],[tBack,good?'적이 달아나는 중...':'적이 물러가는 중...']]);
  const ttl=atk?[[0,'공격 중'],[2.2,(ourShot||enShot)?'원거리 공격':'돌격'],[tCharge,'돌격'],[tMelee,'교전 중'],[tBan,good?'승리':'패배'],[tBack,good?'귀환 중':'후퇴'],[tRes,'결과']]
   :[[0,'적의 습격'],[2.2,(ourShot||enShot)?'원거리 공격':'적의 돌격'],[tCharge,'적의 돌격'],[tMelee,'방어 중'],[tBan,good?'방어 성공':'방어 실패'],[tRes,'결과']];
  const pick=(arr,s)=>{let v=arr[0][1];for(const[a,b]of arr)if(s>=a)v=b;return v};
  let done=false,skip=false,t0=null;
  $('bskip').onclick=()=>{skip=true};
  // 컷인: 해당 라운드 기록이 뜨는 시점에 전투를 멈추고 재생
  const cuts=(Array.isArray(P.cuts)?P.cuts:[]).filter(c=>c&&CUTIN[String(c.id||'').replace(/[^A-Z0-9].*$/,'')]);
  const maxR=Math.max(1,...logs.map(x=>+(String(x).match(/^(\d+)R/)||[])[1]||0));
  // {{user}} 스킬 이펙트: 기록의 ✦ 줄마다 · 고른 스킬이 기록에 안 나오면 교전 시작에
  const SKE=[];logs.forEach((l,i)=>{const k=SKFX.find(l);if(k){const rd=+((l.match(/^(\d+)R/)||[])[1]||0);let j=i+1;while(j<logs.length&&+((logs[j].match(/^(\d+)R/)||[])[1]||0)<=rd)j++;SKE.push({t:logT[i],k,hold:(j<logs.length?logT[j]:tMeleeEnd)-logT[i]})}});   // hold: 그 라운드가 끝날 때까지
  (Array.isArray(P.usk)?P.usk:[]).forEach(n=>{if(SKFX.SK[n]&&!SKE.some(e=>e.k===n))SKE.push({t:2.3,k:n})});
  const SKRD=Math.max(1.6,(tMeleeEnd-2.2)/maxR);
  const rectOf=id=>{const v=$(id),w=$('bw');if(!v||!w)return null;const a=v.getBoundingClientRect(),b=w.getBoundingClientRect(),k=w.clientWidth/(b.width||1);return[(a.left+a.width/2-b.left)*k,(a.top+a.height/2-b.top)*k,a.width*k,a.height*k]};   // 화면 속 위치 [가운데 x, y, 폭, 높이]
  const SMV=atk?SUMV.make(P,{vhits:SKE.flatMap(e=>SKFX.hits(e.k,e.t)),head:(s,Hh)=>USV.head(s,Hh),vil:()=>VB?null:rectOf('bvil'),ske:SKE,maxR,ex:VB?VX+80:610,nest:NEST&&!SEA?{t:+NT.replace(/\D/g,''),L:10,B:34,k:190/480}:null,U,T0:2.2,RL:(tMeleeEnd-2.2)/maxR,tEnd:tBan,VX,AX:Math.min(VX-90,330),gpos:()=>(SQ||[]).map((q,i)=>{const Q=$('bq'+i);if(q.a!=='gob'||!Q)return null;const l=parseFloat(Q.style.left)||0;return{x:l+qw(q)/2,l,b:30+(i%2)*10,h:BT_SZ[q.a]||BT_SZ0,src:Q.src}}).filter(Boolean)}):null;   // 소환수
  const SKI={},skIm=n=>{if(!U[n])return null;let i=SKI[n];if(!i){i=new Image();i.src=src(n);SKI[n]=i}return i.complete&&i.naturalWidth?i:null};   // 스킬 연출에 쓰는 전투 그림
  const BH=bldHits(SMV?SMV.VH:null);let pTh=false,pHV=false;   // 건물 맞음 (공격: 마을 · 방어: 동굴)
  const vilL=()=>{const v=$('bvil');return v&&v.offsetWidth>20?v.offsetLeft+6:VX};
  const LGF={nif:131,vmp:144,oni:112};   // 전설: 요소 왼쪽에서 몸 앞면까지 (캔버스 여백 제외)
  const mFront=s=>{if(!VB)return vilL();const og=[...Array(VB.n).keys()].filter(j=>!(VBall&&s>=ogDie(j))).map(j=>OGX(j)+6);const f0=og.length?Math.min(...og):VX+15;return VBall?f0+(BXS-f0)*sm(tBw,tBw+1.2,s)*(og.length?0:1):f0};   // 근접이 닿는 상대 앞면
  const USV=USRV.make({joint:ARLW?()=>arlPiv()?arlPiv()[0]-151:null:null,U,P,good,noUser:!atk,X0:215,XF:Math.min(VX-130,400),FR:()=>mFront(bS),tCharge,tMelee,tEnd:tBan,tRes,SKE,rd:SKRD,ex:VX+40});   // 주인공 · 홉고블린 방패 조각   // 한 라운드 길이 (외신의 속삭임은 그동안 계속)
  const cutT=cuts.map(c=>{const D0=CUTIN[String(c.id).replace(/[^A-Z0-9].*$/,'')]||{},nm=D0.m||D0.n||'';
   let i=logs.findIndex(x=>String(x).startsWith(c.r+'R')&&(c.k==='enter'||String(x).includes(nm)));
   if(i<0)i=logs.findIndex(x=>String(x).startsWith(c.r+'R'));
   return i>=0?logT[i]:2.2+(tMeleeEnd-2.2)*(c.r-1)/maxR});
  {const o=cuts.map((c,i)=>[cutT[i],c]).sort((a,b)=>a[0]-b[0]);o.forEach(([t,c],i)=>{cutT[i]=t;cuts[i]=c})}
  // vs 바르가스: 오우거 무리가 오른쪽에서 한가운데로 마주 걸어와 싸움 구름 속으로 · 오우거가 다 쓰러지면 바르가스가 직접 나섬
  // 툭툭: 달려들었다 물러나기 (한 번에 약 0.45초) · hit 동안 부딪힌 자리에 작은 먼지
  const sm=(a,b,t)=>{t=Math.min(1,Math.max(0,(t-a)/(b-a)));return t*t*(3-2*t)};
  const bump=(s,t0,ph)=>{const cc=(s-t0)*2.2+ph,n=Math.floor(cc),c=cc-n,h=Math.sin(n*12.9898+ph*78.233)*43758.5453,f=h-Math.floor(h);
   return{lx:c<.35?sm(0,.35,c)*34:34*(1-sm(.35,1,c)),rot:c<.35?8*sm(0,.35,c):0,bob:c<.35?Math.sin(c/.35*Math.PI)*10:0,on:c<.35,hit:c>=.3&&c<.95,th:c>=.3&&c<.42,pk:(c-.3)/.65,jx:(f-.5)*30,jy:f*40,c}};
  const puff=(id,px,b)=>{const E1=$(id);if(!E1)return;const dn=b.jx>0?'dust1':'dust2';if(E1.dataset.d!==dn){E1.dataset.d=dn;E1.src=src(dn)}const k=b.pk,z=70*(.8+k*.5);E1.style.opacity=k<.2?k/.2:1-(k-.2)/.8;E1.style.width=z+'px';E1.style.left=(px-z/2+b.jx)+'px';E1.style.bottom=(60+b.jy)+'px';E1.style.transform=`rotate(${b.jx/3}deg)`};
  // vs 바르가스: 오우거 무리가 마주 걸어와 툭툭 맞붙음 · 오우거가 다 쓰러지면 바르가스가 직접 나섬
  // 바르가스 부숴주마!: 컷인 시점부터 바위 들기 → 던지기 → 한 무리에 떨어짐 (2.9초)
  const SMI=cuts.findIndex(c=>c.k==='skill'&&String(c.id).startsWith('E005')),tSm=(VB||(OG2&&!atk))&&SMI>=0?cutT[SMI]:null,SMD=2.9;
  const smQ=(()=>{if(!SQ)return -1;const m=logs.map(String).join(' ').match(/부숴주마! (\d+)무리/);const i=m?+m[1]-1:-1;return SQ[i]&&!SQ[i].s?i:(MI[0]??-1)})();
  // 어센션 필살기: 컷인 → 전장이 멈추고 (어센션만 빼고 어두워짐) → 하늘로 상승·첫 빔 → 지상 쓸기 → 다시 하늘·수직 빔 → 지상 대폭발·화이트아웃 → 내려옴 (solarPlay · 그동안 전투 시계 멈춤)
  const JQ=SQ?SQ.findIndex(q=>q.a==='asc'):-1,JLi=logs.findIndex(x=>String(x).includes('신의 심판'));
  const tJ=ASC&&JLi>=0?Math.max(logT[JLi],JQ>=0?arr(JQ)+.4:2.3):null,JD=.8;
  if(tJ!==null)for(let i=shots.length-1;i>=0;i--)if((JQ<0||shots[i][4]===JQ)&&shots[i][2]===1&&shots[i][0]>tJ-1.3&&shots[i][0]<tJ+JD)shots.splice(i,1);
  if(tJ!==null)cutT.forEach((t,i)=>{if(t>tJ-.1&&t<tJ+JD)cutT[i]=tJ+JD+.05+i*.01});
  const isA=sh=>sh[2]===1&&(sh[4]!=null?SQ&&SQ[sh[4]]&&SQ[sh[4]].a==='asc':!!(ur&&ur.anim==='asc'));
  if(ASC){let c=0;shots.forEach(sh=>{if(isA(sh))sh[1]=(c++%2)?'ascA':'ascG'})}   // 원거리 공격: 금색 팔 ↔ 검은 팔 (꼬리 찌르기는 근접 · 적이 닿을 때만)
  let GCUT=null;{const gi=cuts.findIndex(c=>String(c.id)==='GODARMOR');if(gi>=0&&tJ!==null){GCUT=cuts.splice(gi,1)[0];cutT.splice(gi,1)}}   // 스킬 연출(컷인)은 필살기 안에서 다시 공중으로 올라갈 때
  const P2=k=>String(k).padStart(2,'0'),XMS=[180,60,60,80,220,80,160,160,160,160,100,200,100,80,100,80,80,180,140,100,120,120,120,120,120,120,120,120,120,280];
  const CUPC=[[599.5,565.75],[608,584.5],[616.5,611.75],[625,647.5],[633.5,691.75],[642,744.5],[650.5,805.75],[659,875.5],[667.5,953.75],[676,1040.5]];let ascWin=false,ascSt=-9,ascCup=null;   // 잔 중심 궤적 (extra.json prop.center)
  const xFi=ms=>{let a=0;for(let i=0;i<30;i++){a+=XMS[i];if(ms<a)return i}return 29};
  const aIdle=s=>'asc3_i'+P2(Math.floor(s*12)%30);   // 대기 30컷 · 12fps · 2.5초 주기
  const ascEl=()=>JQ>=0?$('bq'+JQ):ur&&ur.anim==='asc'?$('brg'):us==='asc'?$('bus'):null;
  // 상승(sol_a 캐릭터 · sol_m 빛)과 하강(sol_r)은 전투 크기로 다시 출력한 1612x880 그림 · 무대 원점 (400,440) · 발 아래 가운데 (620.5,678)
  const SOL=[['sol_a',[260,80,80,40,40,40,40],'lift'],['sol_y',[0,0,0,0,0,0,0,40,60,80,100,100,100,120,140,280,60,80,80,80,80,80,80,80,80,80,80,100],'sky'],['sol_w',[60,80,80,80,80,80,80,80,80,80,80,100,80,120],'field'],['sol_c',[100,80,80,100,160,60,80,80,80,80,80,80,100,120],'sky'],['sol_f',[40,40,60,60,60,60,60,60,80,80,80,80,80,80,60,60,180],'field'],['sol_r',[60,60,60,60,60,60,60,80,80,80,80,80,160],'ret']],SOLW=[.92,.755,.5,.328,.19,.082,.02];
  if(ASC&&tJ!==null)SOL.forEach(([p,m])=>m.forEach((d,i)=>{if(d)skIm(p+P2(i))}));['sol_m00','sol_m01','sol_m02','sol_m03','sol_m04','sol_m05','sol_m06'].forEach(n=>ASC&&tJ!==null&&skIm(n));   // 미리 불러 둠
  let solDone=false;
  function solarPlay(){return new Promise(res=>{const bw=$('bw'),el=ascEl();if(!bw)return res();
   const cv=document.createElement('canvas');cv.width=bw.clientWidth;cv.height=bw.clientHeight;cv.style.cssText='position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:30';bw.appendChild(cv);
   const x=cv.getContext('2d'),W=cv.width,H=cv.height;
   const ez=el?el.style.zIndex:'',eo=el?el.style.opacity:'',PRE=.5;
   const seq=[];let tt=PRE;SOL.forEach(([p,ms,md])=>ms.forEach((d,i)=>{if(d)seq.push({n:p+P2(i),t:tt,md,i});tt+=d/1000}));const L=tt,tCol=seq.find(z=>z.n==='sol_c00').t;
   let R=null;if(el){const r=el.getBoundingClientRect(),b=bw.getBoundingClientRect(),k=b.width/bw.offsetWidth||1,l=(r.left-b.left)/k-bw.clientLeft,tp=(r.top-b.top)/k-bw.clientTop,w=r.width/k,h=r.height/k;R={x:l+w*476/960-621.8,y:tp+h*852/896-658.1}}   // 서 있던 자리의 발 위치에 맞춤 (크기는 그대로)
   let t0=null,off=0,ciAt=null,ciEnd=false,ciDone=!GCUT;
   const step=ts=>{if(t0===null)t0=ts;
    if(ciAt!==null){if(!ciEnd){requestAnimationFrame(step);return}off+=ts-ciAt;ciAt=null}
    const t=(ts-t0-off)/1000;
    if(!ciDone&&t>=tCol){ciDone=true;ciAt=ts;x.clearRect(0,0,W,H);const c0=skIm('sol_c00');if(c0)x.drawImage(c0,0,0,W,H);cutinPlay(GCUT).catch(e=>err('cutin',e)).finally(()=>{ciEnd=true});requestAnimationFrame(step);return}   // 다시 공중으로 올라가면서 스킬 연출
    x.clearRect(0,0,W,H);
    if(t<PRE){x.fillStyle=`rgba(0,0,0,${.55*t/PRE})`;x.fillRect(0,0,W,H);if(el)el.style.zIndex=31}
    else if(t<L){let f=seq[0];for(const q of seq)if(t>=q.t)f=q;if(el){el.style.zIndex=ez;el.style.opacity=0}const im=skIm(f.n);
     if(f.md==='sky'){if(im)x.drawImage(im,0,0,W,H)}
     else if(f.md==='lift'){x.fillStyle='rgba(0,0,0,.55)';x.fillRect(0,0,W,H);const mg=skIm('sol_m'+P2(f.i));if(R){if(mg)x.drawImage(mg,R.x,R.y);if(im)x.drawImage(im,R.x,R.y)}}   // 서 있던 자리에서 그대로 날아올라 창 위로 빠져나감
     else if(f.md==='field'){x.fillStyle='rgba(0,0,0,.45)';x.fillRect(0,0,W,H);if(im)x.drawImage(im,0,0,W,H)}
     else{const wv=SOLW[f.i]||0;x.fillStyle=`rgba(0,0,0,${.45*(1-Math.min(1,(t-f.t+f.i*.06)/.6))})`;x.fillRect(0,0,W,H);
      if(im&&R)x.drawImage(im,R.x,R.y);if(wv){x.fillStyle=`rgba(255,255,255,${wv})`;x.fillRect(0,0,W,H)}}}   // 원래 자리로 내려옴
    if(t<L)requestAnimationFrame(step);else{if(el){el.style.zIndex=ez;el.style.opacity=eo||1}cv.remove();res()}};requestAnimationFrame(step)})}

  // 니플락시스: 동굴 앞에서 땅속으로 → 마을 앞에서 솟아남 · 낫 공격 · 갈채하라! 5초 · 끝나면 다시 땅속으로
  const nifT=NQ<0?null:(()=>{const ti=tIn(NQ),ta=arr(NQ),tb0=ti+.4,tA=tb0+1.14,li=logs.findIndex(x=>String(x).includes('갈채하라')),tU=li>=0?Math.max(logT[li],tA+.1):null,tUe=tU!=null?tU+NIF.UL+NIF.HOLD:null;
   const at=[];for(let q=tA+.3;q<tMeleeEnd-.9;q+=1.5){if(tU!=null&&q>tU-.9&&q<tUe){q=tUe-1.2;continue}at.push(q)}
   const hs=j=>{const h=Math.sin(j*12.9898+4.1)*43758.5453;return h-Math.floor(h)},pt=[];if(tU!=null)for(let i=0;i<110;i++)pt.push({ts:tU+.301+hs(i)*(NIF.UL+NIF.HOLD-1.2),x:hs(i+200),v:70+hs(i+400)*45,sw:8+hs(i+600)*20,ph:hs(i+800)*6.28,rs:(hs(i+1e3)-.5)*5,sz:12+hs(i+1200)*12,im:1+Math.floor(hs(i+1400)*6)});
   return{ti,tb0,tA,tU,tUe,at,pt}})();
  function nifSq(i,s,sx){const T=nifT;if(!T)return null;const x0=40;
   if(s<T.ti)return{x:-320,img:'nif_i',op:0};
   if(s<T.tb0)return{x:x0,img:'nif_i',op:Math.min(1,(s-T.ti)/.3)};
   if(s<T.tA){const k=nifFi(NIF.MV,(s-T.tb0)*1e3);return{x:k<7?x0:sx,img:nifN('nif_m',k),op:1}}
   if(s<tMeleeEnd){
    if(T.tU!=null&&s>=T.tU&&s<T.tUe){const e=(s-T.tU)*1e3;return{x:sx,img:nifN('nif_u',e<NIF.UL*1e3?nifFi(NIF.UT,e):15),op:1}}
    for(const a of T.at)if(s>=a&&s<a+.821)return{x:sx,img:nifN('nif_a',nifFi(NIF.AT,(s-a)*1e3)),op:1};
    return{x:sx,img:'nif_i',op:1}}
   if(good){const e=(s-tMeleeEnd)*1e3,a=NIF.XT,I=a.slice(0,8).reduce((p,c)=>p+c,0),L=a.slice(8).reduce((p,c)=>p+c,0);   // 이김: 그 자리에서 선베드로 변신해 잡지를 읽음
    const k=e<I?nifFi(a,e):8+nifFi(a.slice(8),(e-I)%L);return{x:sx-NIF.XAX,img:nifN('nif_x',k),op:1,h:NIF.XH}}
   const tb=Math.max(tMeleeEnd,tBack);if(s<tb)return{x:sx,img:'nif_i',op:1};
   const e=(s-tb)*1e3;return e<570?{x:sx,img:nifN('nif_m',nifFi(NIF.MV,e)),op:1}:{x:sx,img:'nif_i',op:0}}
  // 꽃잎 (갈채하라! 05컷부터 맵 전체) · 감염된 적에게 붉은 포자
  function nifFx(x,W,H,s,R,im){const T=nifT;if(!T)return;const gy=H*.66+40;
   const tI=T.tU!=null?T.tU+.3:(T.at[0]!=null?T.at[0]+.4:null);
   if(tI!=null&&s>=tI&&s<tMeleeEnd+.5){const fa=Math.min(1,(s-tI)/.4)*(s>tMeleeEnd?1-(s-tMeleeEnd)/.5:1);
    for(const r of R)for(let k=0;k<5;k++){const c=((s*.7+k/5+r[0]*.013)%1),px=r[0]+(((k*37+r[0])%17)/17-.5)*r[2]*.7,py=r[1]+r[3]*.45-c*r[3]*.9;
     x.save();x.globalAlpha=fa*(1-c)*.85;x.fillStyle=k%2?'#d8304a':'#7ad04a';x.beginPath();x.arc(px,py,2+(k%3),0,6.283);x.fill();x.restore()}}
   for(const p of T.pt){const e=s-p.ts;if(e<0)continue;const y=-20+p.v*e;if(y>gy+20)continue;const i=im('nif_pt'+p.im);if(!i)continue;
    const px=p.x*(W+60)-30+Math.sin(e*1.6+p.ph)*p.sw-e*14,al=y<gy-6?1:Math.max(0,1-(y-gy+6)/26),sz=p.sz*(.75+.25*Math.abs(Math.cos(e*2.2+p.ph))),w=sz,h=sz*i.naturalHeight/i.naturalWidth;
    x.save();x.globalAlpha=al;x.translate(px,y);x.rotate(p.rs*e+p.ph);x.drawImage(i,-w/2,-h/2,w,h);x.restore()}}
  // 알카드: 박쥐로 날아와 내려앉음 · 가시 공격 · 매혹(엑스트라) · 피의 소용돌이 · 끝나면 박쥐로 떠남
  const vmpT=VQ<0?null:(()=>{const ti=tIn(VQ),tA=ti+.4+.413+1.1+.413,lt=k=>{const i=logs.findIndex(x=>String(x).includes(k));return i>=0?logT[i]:null};
   let tC=lt('매혹!'),tV=lt('피의 소용돌이');if(tC!=null)tC=Math.max(tC,tA+.1);if(tV!=null)tV=Math.max(tV,tA+.1,tC!=null?tC+1.95:0);
   const busy=q=>(tC!=null&&q>tC-.95&&q<tC+1.9)||(tV!=null&&q>tV-.95&&q<tV+VMP.UL+.1),at=[];for(let q=tA+.3;q<tMeleeEnd-1;q+=1.5)if(!busy(q))at.push(q);
   return{ti,tA,tC,tV,at}})();
  function vmpSq(i,s,sx){const T=vmpT;if(!T)return null;const x0=20,a=VMP,sum=(A,n)=>A.slice(0,n).reduce((p,c)=>p+c,0)/1e3,t6=sum(a.MV,6),lp=sum(a.MV,12)-t6;
   const fly=(e,from,to,dur)=>{const k=6+Math.floor((e%lp)/lp*6);return{x:from+(to-from)*Math.min(1,e/dur),img:nifN('vmp_m',Math.min(11,k)),op:1}};
   if(s<T.ti)return{x:-400,img:'vmp_i',op:0};
   const e=s-T.ti;
   if(e<.4)return{x:x0,img:'vmp_i',op:e/.3};
   if(e<.4+t6)return{x:x0,img:nifN('vmp_m',nifFi(a.MV,(e-.4)*1e3)),op:1};
   if(e<.4+t6+1.1)return fly(e-.4-t6,x0,sx,1.1);
   if(s<T.tA)return{x:sx,img:nifN('vmp_m',5-Math.min(5,nifFi(a.MV,(s-T.tA+t6)*1e3))),op:1};
   if(s<tMeleeEnd){
    if(T.tC!=null&&s>=T.tC&&s<T.tC+1.851)return{x:sx,img:nifN('vmp_x',nifFi(a.XT,(s-T.tC)*1e3)),op:1};
    if(T.tV!=null&&s>=T.tV&&s<T.tV+a.UL){const p=(s-T.tV)*1e3,h=sum(a.UT,3)*1e3,L=sum(a.UT,9)*1e3-h;let k;if(p<h)k=nifFi(a.UT,p);else if(p<h+2*L)k=3+nifFi(a.UT.slice(3,9),(p-h)%L);else k=9+nifFi(a.UT.slice(9),p-h-2*L);return{x:sx+a.AX-a.UAX,img:nifN('vmp_u',k),op:1,h:a.UH,b:a.UB}}
    for(const q of T.at)if(s>=q&&s<q+.906)return{x:sx,img:nifN('vmp_a',nifFi(a.AT,(s-q)*1e3)),op:1};
    return{x:sx,img:'vmp_i',op:1}}
   const tb=Math.max(tMeleeEnd,tBack),f=s-tb;if(f<0)return{x:sx,img:'vmp_i',op:1};
   if(f<t6)return{x:sx,img:nifN('vmp_m',nifFi(a.MV,f*1e3)),op:1};
   const r=fly(f-t6,sx,-200,1.4);r.fl=-1;r.op=f<t6+1.4?1:0;return r}
  // 매혹: 적 머리 위 하트 · 소용돌이: 기절 별
  // 바르가스: 걸어서 등장 · 몽둥이 공격 · 캐치볼(바위 던짐 → 하늘에서 떨어짐 · 기절 별) · 재생(초록 빛 +15)
  const oniT=OQ<0?null:(()=>{const lt=k=>{const i=logs.findIndex(x=>String(x).includes(k));return i>=0?logT[i]:null},ta=arr(OQ);
   let tK=lt('캐치볼');if(tK!=null)tK=Math.max(tK,ta+.1);const tR=lt('의 재생!'),UL=ONI.UT.reduce((p,c)=>p+c,0)/1e3;
   const at=[];for(let q=ta+.3;q<tMeleeEnd-1;q+=1.5)if(!(tK!=null&&q>tK-1.05&&q<tK+UL+.1))at.push(q);
   return{ta,tK,tR,UL,at,t16:tK!=null?tK+ONI.UT.slice(0,15).reduce((p,c)=>p+c,0)/1e3:null,fx:0}})();
  function oniSq(i,s,sx,ti,ta){const T=oniT;if(!T)return null;T.fx=sx+ONI.AX;const a=ONI,wk=e=>nifN('oni_m',nifFi(a.MV,(e*1e3)%688));
   if(s<ti)return{x:-300,img:'oni_i',op:0};
   if(s<T.ta)return{x:-120+(sx+120)*Math.min(1,(s-ti)/Math.max(.1,T.ta-ti)),img:wk(s-ti),op:1};
   if(s<tMeleeEnd){
    if(T.tK!=null&&s>=T.tK&&s<T.tK+T.UL)return{x:sx+a.AX-a.UAX,img:nifN('oni_u',nifFi(a.UT,(s-T.tK)*1e3)),op:1,h:a.UH,b:a.UB};
    for(const q of T.at)if(s>=q&&s<q+1.013)return{x:sx,img:nifN('oni_a',nifFi(a.AT,(s-q)*1e3)),op:1};
    return{x:sx,img:'oni_i',op:1}}
   const tb=Math.max(tMeleeEnd,tBack),f=s-tb;if(f<0)return{x:sx,img:'oni_i',op:1};
   return{x:sx-(sx+160)*Math.min(1,f/1.6),img:wk(f),op:f<1.6?1:0,fl:-1}}
  function oniFx(x,W,H,s,R,im){const T=oniT;if(!T)return;const gy=H-30;
   if(T.tR!=null&&s>=T.tR&&s<T.tR+1.3){const e=s-T.tR,al=Math.min(1,e/.2,(1.3-e)/.3);x.save();x.globalAlpha=al*.55;const g=x.createRadialGradient(T.fx,gy-60,4,T.fx,gy-60,70);g.addColorStop(0,'rgba(120,255,120,.9)');g.addColorStop(1,'rgba(120,255,120,0)');x.fillStyle=g;x.fillRect(T.fx-80,gy-140,160,150);
    x.globalAlpha=al;x.fillStyle='#6dff7a';x.strokeStyle='#0b4a12';x.lineWidth=3;x.font="bold 18px 'Galmuri11',sans-serif";x.textAlign='center';x.strokeText('+15',T.fx,gy-120-e*30);x.fillText('+15',T.fx,gy-120-e*30);
    for(let k=0;k<6;k++){const c=(e*1.2+k/6)%1;x.globalAlpha=al*(1-c);x.fillRect(T.fx+((k*29)%60-30),gy-20-c*90,3,8);x.fillRect(T.fx+((k*29)%60-30)-2.5,gy-17-c*90,8,3)}x.restore()}
   if(T.t16==null||s<T.t16)return;const rk=im('oni_rock');if(!rk)return;const tgt=R.length?R[Math.floor(R.length/2)]:[W*.8,gy-40,60,60],tx=tgt[0],gY=tgt[1]+tgt[3]*.5,ty=gY-ONI.RH*.2;let post=null;
   const e=s-T.t16,ph=[.065,.13,.195,.284],up=.25,fall=.35,t0=ph[3]+up+fall;let px,py,rot,al=1,sx=1,sy=1;
   if(e<ph[3]){const k=e<ph[0]?0:e<ph[1]?1:e<ph[2]?2:3;px=T.fx+ONI.RK[k][0];py=gy+ONI.RK[k][1];rot=ONI.RK[k][2]}
   else if(e<ph[3]+up){const u=(e-ph[3])/up;px=T.fx+ONI.RK[3][0]+u*90;py=gy+ONI.RK[3][1]-u*(gy+ONI.RK[3][1]+ONI.RH);rot=55+u*120}
   else if(e<t0){const u=(e-ph[3]-up)/fall;px=tx;py=-ONI.RH+(ty+ONI.RH)*u*u;rot=175+u*160}
   else{const d=e-t0,bw=$('bw');px=tx;py=ty;rot=335;
    // 박힘: 찌그러졌다 돌아옴 · 1.3초 뒤 사라짐
    if(d<.16){const q=d/.16;sx=1+.16*(1-q);sy=1-.2*(1-q)}
    al=d<1.3?1:Math.max(0,1-(d-1.3)/.4);
    // 화면 흔들림
    if(bw){if(d<.5){const k=5*(1-d/.5);bw.style.transform=`translate(${Math.sin(s*95)*k}px,${Math.cos(s*71)*k*.7}px)`;T.sk=1}else if(T.sk){bw.style.transform='';T.sk=0}}
    x.save();
    // 패인 자국 + 금
    const ca=Math.min(1,d/.08)*(d<1.3?1:Math.max(0,1-(d-1.3)/.5));
    x.globalAlpha=ca*.55;x.fillStyle='#3a2a1a';x.beginPath();x.ellipse(tx,gY,ONI.RW*.42,ONI.RW*.1,0,0,6.283);x.fill();
    x.globalAlpha=ca*.8;x.strokeStyle='#2a1c10';x.lineCap='round';
    for(let k=0;k<8;k++){const a=(k/8)*6.283+.3,L=ONI.RW*(.35+((k*37)%10)/22)*Math.min(1,d/.12);x.lineWidth=3-(k%2);x.beginPath();x.moveTo(tx+Math.cos(a)*ONI.RW*.3,gY+Math.sin(a)*ONI.RW*.07);x.lineTo(tx+Math.cos(a)*(ONI.RW*.3+L*.55)+((k%3)-1)*5,gY+Math.sin(a)*(ONI.RW*.07+L*.08));x.lineTo(tx+Math.cos(a)*(ONI.RW*.3+L),gY+Math.sin(a)*(ONI.RW*.07+L*.15));x.stroke()}
    // 섬광
    if(d<.2){const q=d/.2,g=x.createRadialGradient(tx,gY-30,4,tx,gY-30,300);g.addColorStop(0,`rgba(255,255,245,${1-q})`);g.addColorStop(.35,`rgba(255,225,160,${.6*(1-q)})`);g.addColorStop(1,'rgba(255,200,120,0)');x.globalAlpha=1;x.fillStyle=g;x.fillRect(tx-320,gY-330,640,400)}
    // 충격파 (땅 위 고리 두 겹)
    for(let k=0;k<2;k++){const q=(d-k*.09)/.55;if(q<=0||q>=1)continue;const rr=30+q*(320+k*80);x.globalAlpha=(1-q)*.9;x.lineWidth=(k?4:8)*(1-q)+1.5;x.strokeStyle=k?'rgba(255,190,90,1)':'rgba(255,248,225,1)';x.beginPath();x.ellipse(tx,gY,rr,rr*.24,0,0,6.283);x.stroke()}
    x.restore();
    post=()=>{x.save();
    // 흙먼지 (크게)
    if(d<.9){for(let k=0;k<14;k++){const a=k*.449,q=d/.9,r=18+q*150*(.7+((k*13)%7)/14);x.globalAlpha=(1-q)*.6;x.fillStyle=k%2?'#9c7c5a':'#d6bf9c';x.beginPath();x.arc(tx+Math.cos(a)*r,gY-6-Math.abs(Math.sin(a))*r*.35-q*20,10+q*26,0,6.283);x.fill()}}
    // 바위 파편
    for(let k=0;k<10;k++){const q=d/.8;if(q>=1)break;const a=3.5+k*.26+((k*7)%5)*.05,v=180+((k*53)%9)*30,fx=tx+Math.cos(a)*v*d*(k%2?1:-1),fy=gY-30-Math.abs(Math.sin(a))*v*d*1.3+520*d*d,w=16+(k%4)*7;
     if(fy>gY+8)continue;x.globalAlpha=1-q*q;x.save();x.translate(fx,fy);x.rotate(d*(8+k));x.drawImage(rk,-w/2,-w/2,w,w*ONI.RH/ONI.RW);x.restore()}
    x.restore()};
    const RL=(tMeleeEnd-2.2)/maxR;if(d<Math.max(1.4,RL)){for(const r of [tgt])for(let k=0;k<3;k++){const a=s*5+k*2.09,qx=r[0]+Math.cos(a)*r[2]*.22,qy=r[1]-r[3]*.5-10+Math.sin(a)*4;x.save();x.globalAlpha=Math.min(1,(Math.max(1.4,RL)-d)/.3);x.fillStyle='#ffe35a';x.translate(qx,qy);x.rotate(s*3);x.beginPath();for(let j=0;j<10;j++){const rr=j%2?2:5,aa=j*Math.PI/5;x.lineTo(Math.cos(aa)*rr,Math.sin(aa)*rr)}x.fill();x.restore()}}}
   if(al>0){x.save();x.globalAlpha=al;x.translate(px,py);x.rotate(rot*Math.PI/180);x.scale(sx,sy);x.drawImage(rk,-ONI.RW/2,-ONI.RH/2,ONI.RW,ONI.RH);x.restore()}
   if(post)post()}
  function vmpFx(x,s,R){const T=vmpT;if(!T)return;const RL=(tMeleeEnd-2.2)/maxR;
   const mark=(t0,dur,draw)=>{if(t0==null||s<t0||s>t0+dur)return;const al=Math.min(1,(s-t0)/.3,(t0+dur-s)/.3);for(const r of R)draw(r,al)};
   mark(T.tC!=null?T.tC+1.2:null,Math.max(1.2,RL),(r,al)=>{for(let k=0;k<2;k++){const px=r[0]+(k-.5)*r[2]*.35,py=r[1]-r[3]*.5-8-Math.sin(s*4+k)*4;x.save();x.globalAlpha=al;x.fillStyle='#ff5a9a';x.translate(px,py);x.beginPath();x.moveTo(0,4);x.bezierCurveTo(-8,-3,-4,-9,0,-4);x.bezierCurveTo(4,-9,8,-3,0,4);x.fill();x.restore()}});
   mark(T.tV!=null?T.tV+.5:null,Math.max(1.4,RL),(r,al)=>{for(let k=0;k<3;k++){const a=s*5+k*2.09,px=r[0]+Math.cos(a)*r[2]*.22,py=r[1]-r[3]*.5-10+Math.sin(a)*4;x.save();x.globalAlpha=al;x.fillStyle='#ffe35a';x.translate(px,py);x.rotate(s*3);x.beginPath();for(let j=0;j<10;j++){const rr=j%2?2:5,aa=j*Math.PI/5;x.lineTo(Math.cos(aa)*rr,Math.sin(aa)*rr)}x.fill();x.restore()}})}
  function ascFrame(s){
   const el=ascEl();if(!el)return;
   const cv=$('bjc'),bw=$('bw'),AX=$('bax');if(!cv)return;
   const cw=bw.clientWidth,ch=bw.clientHeight;if(cv.width!==cw){cv.width=cw;cv.height=ch}
   const g=cv.getContext('2d');g.clearRect(0,0,cw,ch);AX.style.opacity=0;
   const r=el.getBoundingClientRect(),b=bw.getBoundingClientRect(),k=b.width/bw.offsetWidth||1;
   const at=(fx,fy)=>[(r.left-b.left)/k-bw.clientLeft+r.width/k*fx,(r.top-b.top)/k-bw.clientTop+r.height/k*fy];
   // 떨어진 잔: 엑스트라 013에서 손을 떠난 자리에 고정 → extra.json 궤적대로 떨어지고 022 뒤에도 같은 가속으로 계속 → 흙길(유닛 발 높이)에 닿으면 쓰러진 잔 + 쏟아진 주스로 남음
   if(good&&s>=tMeleeEnd&&!ascWin)ascWin=true;
   if(ascWin){const e=(s-tMeleeEnd)*1e3;let fi=-1,a=0;for(let i=0;i<30;i++){if(e>=a)fi=i;a+=XMS[i]}
    if(fi>=13){if(!ascCup){const[x0,y0]=at(0,0);ascCup={x0,y0,k0:r.height/k/896,land:null}}
     const C=ascCup,k0=C.k0,GY=ch-28,t22=XMS.slice(0,23).reduce((p,q)=>p+q,0);
     let jj=Math.min(9,fi-13),cx=CUPC[jj][0],cy=CUPC[jj][1],ox=0,oy=0;
     if(e>t22){const n=(e-t22)/120;ox=8.5*n;oy=86.75*n+4.25*n*n;cx+=ox;cy+=oy}
     if(!C.land&&C.y0+(cy+51)*k0>=GY)C.land={x:C.x0+cx*k0,t:s};
     if(!C.land){const ci=skIm('asc3_c'+P2(jj));if(ci)g.drawImage(ci,C.x0+(544+ox)*k0,C.y0+(492+oy)*k0,256*k0,640*k0)}   // 떨어지는 중
     else{const L=C.land,u=Math.min(1,(s-L.t)/.35),cl=skIm('asc3_cl');
      g.save();g.fillStyle='rgba(255,150,30,.75)';g.beginPath();g.ellipse(L.x+14*k0+70*k0*u,GY+1,Math.max(1,95*k0*u),Math.max(1,12*k0*u),0,0,6.283);g.fill();g.restore();   // 쏟아진 주스
      if(cl)g.drawImage(cl,L.x-79*k0/2,GY+3-53*k0,79*k0,53*k0)}}}   // 쓰러진 잔
   if(el.getAttribute('src')!==src('asc3_i00'))return;
   el.src=src(aIdle(s));
   // 원거리 공격: 금색 팔 · 검은 팔 (15fps 18컷 · 007 타격) → 타격 때 상대 자리에서 폭발
   for(const sh of shots){if(!isA(sh)||!/^asc[AG]$/.test(sh[1]))continue;const q=s-(sh[0]+.133);
    if(q>=0&&q<1.2)el.src=src((sh[1]==='ascG'?'asc3_g':'asc3_k')+P2(Math.floor(q*15)))}
   // 꼬리 찌르기 (근접): 적이 꼬리 끝(010컷 818,697)에 닿는 거리에 있을 때만 · 16fps 22컷 · 타격 효과는 그림에 들어 있음
   const tipX=at(818/960,0)[0],cx=at(.5,0)[0];
   const near=[...EUN.map(id=>$(id)),...bw.querySelectorAll('[id^="be"]')].some(e=>{if(!e||!/^(ben2?|be\d+|bo\d|bvil)$/.test(e.id))return false;const o=+getComputedStyle(e).opacity;if(o<.1||e.offsetWidth<4)return false;const q=e.getBoundingClientRect(),L=(q.left-b.left)/k-bw.clientLeft,Rr=(q.right-b.left)/k-bw.clientLeft;return L<=tipX+6&&Rr>=cx});
   if(near&&s<tMeleeEnd&&s-ascSt>=1.6)ascSt=s;
   if(s-ascSt>=0&&s-ascSt<1.375)el.src=src('asc3_s'+P2(Math.floor((s-ascSt)*16)));
   if(good&&s>=tMeleeEnd)el.src=src('asc3_x'+P2(xFi((s-tMeleeEnd)*1e3)));   // 이기면 엑스트라 (선글라스·주스 → 잔을 놓쳐 울음) · 끝나면 029 당황한 얼굴 그대로
   for(const sh of shots){if(!isA(sh)||!/^asc[AG]$/.test(sh[1]))continue;const q=s-(sh[0]+.6),G2=sh[1]==='ascG';
    const tx=atk?(VB?VX+60:640):XE+60,ty=ch-150;
    if(q>=0&&q<.5){AX.src=src((G2?'asc3fx_g':'asc3fx_p')+Math.min(7,Math.floor(q*16)));AX.style.opacity=1;AX.style.width='119px';AX.style.left=(tx-59.5)+'px';AX.style.top=(ty-59.5)+'px';AX.style.transform=''}}}
  // 아리엘 (검은 날개의 대천사): 원본 2048x1664 · 기준점(발) 1024,1456 · 헤일로~발 120px → 요소 높이 186 · 24fps
  const ULi=logs.findIndex(x=>String(x).includes('시원하지?')),tU=ARL&&ULi>=0?Math.max(logT[ULi],arr(AQ)+.4):null;   // 필살기 시원하지?
  if(tU!==null)for(let i=shots.length-1;i>=0;i--)if(shots[i][4]===AQ&&shots[i][2]===1&&shots[i][0]>tU-.9&&shots[i][0]<tU+3.6)shots.splice(i,1);   // 필살기 동안은 쏘지 않음
  {const ci=cuts.findIndex(c=>String(c.id)==='ARIELC');if(ci>=0&&tU!==null){cutT[ci]=tU-.01;const o=cuts.map((c,i)=>[cutT[i],c]).sort((a,b)=>a[0]-b[0]);o.forEach(([t,c],i)=>{cutT[i]=t;cuts[i]=c})}}   // 컷인이 끝나면 바로 필살기
  const P2a=k=>String(k).padStart(2,'0'),aEl=()=>ARL?$('bq'+AQ):null;
  function arlGeo(){const el=aEl(),bw=$('bw');if(!el||!bw)return null;const r=el.getBoundingClientRect(),b=bw.getBoundingClientRect(),k=b.width/bw.offsetWidth||1,l=(r.left-b.left)/k-bw.clientLeft,t=(r.top-b.top)/k-bw.clientTop,h=r.height/k;return{l,t,h,w:r.width/k,k:h/1664}}   // k: 원본 1px → 화면
  function arlPiv(){const G=arlGeo();return G?[G.l+1024*G.k,G.t+1456*G.k]:null}
  let arlH0=null,arlJP=null;
  function arlFrame(s){
   const el=aEl(),cv=$('barl'),bw=$('bw');if(!el||!cv||!bw)return;
   const cw=bw.clientWidth,ch=bw.clientHeight;if(cv.width!==cw){cv.width=cw;cv.height=ch}
   const g=cv.getContext('2d');g.clearRect(0,0,cw,ch);if(s>=tRes&&USV.jt()==null)return;
   const G=arlGeo();if(!G)return;const K=G.k,at=(x,y)=>[G.l+x*K,G.t+y*K],GY=ch-30;
   const D=(n,x,y,w,h)=>{const im=skIm(n);if(im)g.drawImage(im,x,y,w,h)};
   // 합동 승리: 주인공이 도착하면 아리엘 대신 Angel 트랙 (기준점 115,152 = 원래 비행 기준점 · 1x) · 178컷 뒤 마지막 컷 유지
   const jt=ARLW?USV.jt():null;
   if(jt!=null&&s>=jt){if(!arlJP)arlJP=arlPiv();el.style.opacity=0;const k=Math.min(178,Math.floor((s-jt)*24)+1),im=skIm('arj_a'+String(k).padStart(3,'0'));if(im&&arlJP)g.drawImage(im,arlJP[0]-115,arlJP[1]-152);return}
   const src0=el.getAttribute('src');
   // 피격 16컷 (0.67초): 맞는 순간부터 끝까지 재생
   if(src0===src('arl_h01')&&(arlH0==null||s-arlH0>.67))arlH0=s;
   if(arlH0!=null&&s-arlH0<.67){el.src=src('arl_h'+P2a(Math.min(16,Math.floor((s-arlH0)*24)+1)));return}
   if(src0!==src('arl_i01')&&src0!==src('arl_h01'))return;
   el.src=src('arl_i'+P2a(Math.floor(s*24)%64+1));   // 대기 64컷 반복 (제자리 비행)
   // 필살기 시원하지?: 64컷 · 17컷부터 물기둥 5개 (8컷 간격 · 적이 있는 곳에 고르게)
   if(tU!==null&&s>=tU&&s<tU+64/24)el.src=src('arl_u'+P2a(Math.floor((s-tU)*24)+1));
   if(tU!==null&&s>=tU+16/24){const x0=at(1024+744,0)[0],SPN=75,n=Math.max(1,Math.ceil((cw-10-x0)/SPN)+1);   // 필드 전체: 자기 앞부터 화면 끝까지 차례로 솟음 (기둥 하나 23컷 · 8컷 간격이라 늘 2개쯤 솟아 있음)
    for(let j=0;j<n;j++){const f=Math.floor((s-tU)*24)-16-j*8;if(f<0||f>=23)continue;const gx=Math.min(cw-10,x0+SPN*j);D('arl_g'+P2a(f+1),gx-512*K,GY-3296*K,1024*K,3456*K)}}
   // 평소 공격: 검기 · 22~25컷 발사 빛 → 26컷에 검기가 떨어져 날아감 → 땅에 닿으면 물보라
   for(const sh of shots){if(sh[4]!==AQ||sh[2]!==1)continue;const a0=sh[0]-25/24,e=s-a0;if(e<0||e>=2.6)continue;
    const fi=Math.floor(e*24)+1;if(fi<=48&&!(tU!==null&&s>=tU&&s<tU+64/24))el.src=src('arl_a'+P2a(fi));
    if(fi>=22&&fi<=25){const[x0,y0]=at(730,144);D('arl_pl'+(fi-21),x0,y0,1344*K,1344*K)}
    const[rx,ry]=at(1024+686,1456-562),tx=atk?(VB?VX+60:640):XE+60,ty=GY-4,ft=s-sh[0],FL=.6;
    if(ft>=0&&ft<FL){const q=ft/FL,px=rx+(tx-rx)*q,py=ry+(ty-ry)*q,im=skIm('arl_pf'+(1+Math.floor(ft*24)%8));if(im){g.save();g.translate(px,py);g.rotate(Math.atan2(ty-ry,tx-rx));g.drawImage(im,-1056*K,-640*K,1536*K,1280*K);g.restore()}}
    else if(ft>=FL&&ft<FL+.5){const SP=[1,2,3,4,5,5,6,6,7,7,8,8],n=SP[Math.min(11,Math.floor((ft-FL)*24))];D('arl_pi'+n,tx-832*K,ty-1152*K,1664*K,1600*K)}}
  }
  const OGT=j=>.5+j*.5,OGX=j=>VX+15+(j%2)*18+Math.floor(j/2)*34,OGA=j=>OGT(j)+(XE0-OGX(j))/WV,BX0=560;
  const ogDie=j=>tMelee+(j+1)*(tBg-.3-tMelee)/Math.max(1,VB.n);
  const tBw=VB&&tSm!==null&&tSm<tBg+1.2&&tSm+SMD>tBg?tSm+SMD:tBg;   // 바위를 던지는 중이면 그 뒤에 걸어 나옴
  const BXS=460,ADV=100,adv=s=>VBall?ADV*sm(tBw,tBw+1.2,s):0;
  // 가만히 서서 놀기: 하품 → 야구 자세 → 방망이 한 번 휘두르기 (0.8초)
  const BRK=n=>/^barg_r\d/.test(n)?'translateY(-15px) scale(1.14)':'';   // 바위 들기 그림은 몸이 작게 그려져 있음 → 키움 (발은 그대로)
  const bSw=q=>q<.2?'barg_sw1':q<.35?'barg_sw2':q<.55?'barg_sw3':q<.8?'barg_sw4':'barg_bat';
  const bIdle=s=>{const p=s%7.5;return p<2?'barg_idle':p<2.3?'barg_yawn1':p<3.2?'barg_yawn2':p<3.5?'barg_yawn1':p<4.2?'barg_idle':p<4.7?'barg_bat':p<5.5?bSw(p-4.7):p<6.6?'barg_bat':'barg_idle'};
  function vbFrame(s,k,hitV){
   const mv=(a,b,p)=>a+(b-a)*Math.min(1,Math.max(0,p));
   for(let j=0;j<VB.n;j++){const o=$('bo'+j);if(!o)continue;const v=j%2?'e_ogreb':'e_ogre',vh=j%2?'hit_ogreb':'hit_ogre';let x=XE0,img=v+'0',op=1,rot=0,bob=0,flt='';
    if(s<OGT(j))op=0;
    else if(s<OGA(j)){x=mv(XE0,OGX(j),(s-OGT(j))/(OGA(j)-OGT(j)));img=v+(1+Math.floor(s*6+j)%3)}
    else if(VBall&&s>=ogDie(j)){x=OGX(j);img=vh;op=Math.max(0,1-(s-ogDie(j))/.6);flt='grayscale(.5) brightness(.85)'}
    else if(s>=tMelee&&s<tMeleeEnd){const b=bump(s,tMelee,j*.41+.2);x=OGX(j)-(j>=2?30:0)-b.lx;img=b.on?v+'1':v+'0';rot=b.rot;bob=b.bob}   // 뒷줄 오우거도 앞으로 겹쳐 들어와 휘두름
    else{x=OGX(j);if(hitV&&s<tMelee)img=vh}
    o.src=src(img);o.style.left=x+'px';o.style.opacity=op;o.style.filter=flt;o.style.transform=`scaleX(-1) translateY(${-bob}px) rotate(${rot}deg)`}
   const BG=$('bvil'),BN=$('bbn'),RK=$('brk'),RH=$('brh');let bx=BX0,bimg=bIdle(s),rot=0,bob=0,dn=false;
   RK.style.opacity=0;RH.style.opacity=0;
   if(VBall&&s>=tBw){
    if(s<tBw+1.2){bx=mv(BX0,BXS,(s-tBw)/1.2);bimg='barg_w'+(1+Math.floor(s*6)%3)}
    else if(s<tMeleeEnd){const b=bump(s,tBw+1.2,0);bx=BXS-b.lx;bimg=b.on?'barg_w2':'barg_idle';rot=b.rot;bob=b.bob;if(b.hit)puff('bep',bx+20,b)}
    else if(VB.down){bx=BXS;bimg=s<tMeleeEnd+.5?'barg_hurt':'barg_down';dn=s>=tMeleeEnd+.5}
    else if(good){bx=mv(BXS,BX0,(s-tMeleeEnd)/1.4);bimg='barg_w'+(1+Math.floor(s*6)%3)}
    else bx=BXS}
   else if(hitV&&s<tMelee)bimg='barg_hurt';
   if(tSm!==null&&s>=tSm&&s<tSm+SMD){   // 부숴주마!
    const p=s-tSm;bimg=p<.35?'barg_r1':p<.7?'barg_r2':p<1.3?'barg_r3':p<1.65?'barg_r4':'barg_r5';rot=0;bob=0;
    const tx=smQ>=0?SX[smQ]+adv(s)+qw(SQ[smQ])/2:XS+40;
    if(p>=1.65&&p<2.15){const f=(p-1.65)/.5;RK.style.opacity=1;RK.style.left=mv(bx+97,tx-57,f)+'px';RK.style.bottom=(165+Math.sin(f*Math.PI)*60-f*135)+'px';RK.style.transform=`rotate(${-f*300}deg)`}
    if(p>=2.15){const f=(p-2.15)/.75;RH.style.opacity=f<.75?1:1-(f-.75)/.25;RH.style.left=(tx-75)+'px';RH.style.transform=`scale(${.85+Math.min(1,f*4)*.15})`}}
   BG.src=src(bimg);BG.style.left=bx+'px';BG.style.opacity=1;BG.style.transform=dn?'scaleX(-1) translateY(20px)':`scaleX(-1) translateY(${-bob}px) rotate(${rot}deg) ${BRK(bimg)}`;   // 뒤로 쓰러짐: 머리가 바르가스 쪽(오른쪽)
   BN.style.left=(bx+110)+'px';BN.style.bottom=(dn?100:250)+'px'}
  let cutI=0,hold=0,holdAt=null,holdEnd=false;const PRM=SKFX.perms(SKE),EUN=VB?['ben','ben2','bo0','bo1','bo2','bo3','bvil']:['ben','ben2'];   // 적 유닛 (바르가스전: 오우거 · 바르가스)
  const FRZ=SKE.filter(e=>(SKFX.SK[e.k]||[]).some(x=>x[2]&&x[2].freeze)).map(e=>({t:e.t+.35,k:e.k})).sort((a,b)=>a.t-b.t);let frzI=0;   // 스킬 이름이 뜬 뒤 멈춤
  function freezePlay(e,s){return new Promise(res=>{const bw=$('bw');if(!bw)return res();const q=SKFX.SK[e.k].find(x=>x[2]&&x[2].freeze)[2],cv=document.createElement('canvas');
   cv.width=bw.clientWidth;cv.height=bw.clientHeight;cv.style.cssText='position:absolute;left:0;top:0;pointer-events:none;z-index:30';bw.appendChild(cv);
   const x=cv.getContext('2d'),Hh=cv.height,hd=USV.head(s,Hh)||[150,Hh-110],k=q.w/q.cw,L=q.ms.reduce((a,b)=>a+b,0)/1000,FI=.3,FO=.3;let t0=null;
   const step=ts=>{if(t0===null)t0=ts;const t=(ts-t0)/1000;x.clearRect(0,0,cv.width,Hh);
    const dk=t<FI?t/FI:t<FI+L?1:Math.max(0,1-(t-FI-L)/FO);x.fillStyle=`rgba(0,0,0,${.6*dk})`;x.fillRect(0,0,cv.width,Hh);
    const u=t-FI;if(u>=0&&u<L){let a=0,i=0;for(;i<q.ms.length;i++){a+=q.ms[i]/1000;if(u<a)break}const g=skIm(q.pre+String(Math.min(i,q.ms.length-1)+1).padStart(2,'0'));if(g){const y0=Math.max(hd[1]-4-q.ay*k,4-(q.top||0)*k);x.drawImage(g,hd[0]-q.ax*k,y0,q.w,q.ch*k)}}   // 위로 잘리면 내림
    if(t<FI+L+FO)requestAnimationFrame(step);else{cv.remove();res()}};requestAnimationFrame(step)})}
  const finish=new Promise(res=>{$('bok').onclick=()=>res()});
  const W=$('bus');
  function frame(ts){
   if(done)return;if(t0===null)t0=ts;
   if(holdAt!==null){if(!holdEnd){requestAnimationFrame(frame);return}hold+=ts-holdAt;holdAt=null;holdEnd=false}   // 컷인 동안 멈춘 시간 (화면 시계로 잼)
   let s=(ts-t0-hold)/1000;if(skip)s=Math.max(s,tRes+.01);
   if(!skip&&cutI<cuts.length&&s>=cutT[cutI]&&!(SMV&&SMV.busy(s))){const c=cuts[cutI++];holdAt=ts;
    cutinPlay(c).catch(e=>err('cutin',e)).finally(()=>{holdEnd=true});requestAnimationFrame(frame);return}
   if(!skip&&tJ!==null&&!solDone&&s>=tJ){solDone=true;holdAt=ts;solarPlay().catch(x=>err('solar',x)).finally(()=>{holdEnd=true});requestAnimationFrame(frame);return}
   if(!skip&&frzI<FRZ.length&&s>=FRZ[frzI].t){const e=FRZ[frzI++];holdAt=ts;freezePlay(e,s).catch(x=>err('freeze',x)).finally(()=>{holdEnd=true});requestAnimationFrame(frame);return}
   const k=Math.floor(s*6),mv=(a,b,p)=>a+(b-a)*Math.min(1,Math.max(0,p));
   let hitUs=false,hitEn=false,hitV=false,pj=null,thump=false;$('bep').style.opacity=0;
   const pjs=[];
   for(const[st,img,d,who,qi]of shots){const p=(s-st)/.6;if(p>=0&&p<1){pj=[img,d,p,qi];pjs.push(pj)}if(s>st+.6&&s<st+1.1){if(who==='us')hitUs=true;else if(who==='en')hitEn=true;else hitV=true}}
   if(tJ!==null&&s>=tJ&&s<tJ+.6){if(atk)hitV=true;else hitEn=true}   // 필살기에 맞음 (연출이 끝나고 시계가 다시 돌 때)
   // 아군 본대
   let ux,uImg,uFlip=1,uOp=1,urb=[0,0];
   if(atk){
    const moving=(s>.3&&s<2.1)||(s>tCharge&&s<tMelee);
    ux=s<tCharge?mv(20,XS,(s-.3)/1.8):mv(XS,VX-30,(s-tCharge)/.8);
    uImg=hitUs?(BT_HIT[us]||'hit_gob'):moving?R[1+Math.floor(s*8)%3]:R[0];
    if(s>=tMelee&&s<tMeleeEnd){const b=bump(s,tMelee,0);ux=VX-30+b.lx;uImg=b.on?R[2]:R[0];urb=[b.rot,b.bob];if(b.th)thump=true;if(b.hit)puff('bep',ux+H*.7,b)}
    else if(s>=tMeleeEnd&&good)uOp=0;
    if(!good&&s>=tBack){uOp=s<tArr?1:0;ux=mv(VX,0,(s-tBack)/backDur);uImg=R[1+Math.floor(s*10)%3];uFlip=-1}
   }else{
    ux=XS;uImg=hitUs?(BT_HIT[us]||'hit_gob'):R[0];
    if(s>=tMelee&&s<tMeleeEnd)uOp=0;
    if(s>=tMeleeEnd&&!good)uOp=0;
   }
   if(!atk||SQ)uOp=0;
   const uDm=us==='dm'||us==='df',uL=uDm?Math.min(1,Math.max(0,(s-.3)/.5)):0;
   if(uDm&&uL>0&&uImg===R[0])uImg=us==='df'?(Math.floor(s*7)%2?'df2':'df1'):R[1+Math.floor(s*8)%3];
   W.src=src(uImg);W.style.left=ux+'px';W.style.opacity=uOp;W.style.transform=`scaleX(${uFlip}) translateY(${-urb[1]-uL*(55+Math.sin(s*6)*5)}px) rotate(${urb[0]}deg)`+(fly?` translateY(${Math.sin(s*7)*5}px)`:'')+(hitUs?` translateX(${Math.sin(s*60)*3}px)`:'');
   // 원거리 병력 (본대와 따로)
   const G=$('brg');
   // 서 있을 땐 0번 그림 → 없으면 사격 자세 · 쏠 때는 사격 자세
   const RS=RR&&U[RR[0]]?RR[0]:ur&&ur.pose&&U[ur.pose]?ur.pose:(RR?RR[0]:'');
   if(RR){
    let rx=atk?mv(-40,RX,(s-.3)/1.8):RX,img=RS,op=1,fl=1;const moving=atk&&s>.3&&s<2.1;
    if(moving)img=RR[1+Math.floor(s*8)%3];
    else if(ur.pose&&ur.anim!=='asc'&&U[ur.pose]&&shots.some(([st,,d])=>d===1&&s>=st-.15&&s<st+.35))img=ur.pose;
    if(atk&&s>=tMeleeEnd){
     if(good){rx=mv(RX,VX,(s-tMeleeEnd)/1.4);img=RR[1+Math.floor(s*8)%3];op=s<tMeleeEnd+1.4?1:0}   // 마을로 들어가 약탈 합류
     else{const p0=Math.max(tMeleeEnd,tBack);rx=s<p0?RX:mv(RX,-60,(s-p0)/backDur);img=s<p0?RS:RR[1+Math.floor(s*10)%3];fl=s<p0?1:-1;op=s<p0+backDur?1:0}   // 본대와 함께 후퇴
    }
    if(!atk){if(s>=tMelee&&s<tMeleeEnd)op=0;else if(s>=tMeleeEnd)op=good?1:0}
    G.src=src(img);G.style.left=rx+'px';G.style.opacity=op;G.style.transform=`scaleX(${fl})`;
   }else G.style.opacity=0;
   if(!atk||SQ)G.style.opacity=0;
   // 무리 대표들
   bS=s;if(SQ)SQ.forEach((q,i)=>{const Q=$('bq'+i);if(!Q)return;const F=SQF(q),sx=slot(i),fl0=q.a==='drake',ti=tIn(i),ta=arr(i);
    if(!q.s&&!BOAT(q)){const m=MI.indexOf(i),w=LGF[q.a]??((q._w||qw(q))*.92);sxL[i]=Math.round(mFront(s)+8-w-(m%3)*8)}
    const sxm=!q.s&&!BOAT(q)&&sxL[i]!=null?sxL[i]:sx;
    let x=sxm,img=F[0],op=1,fl=1,rot=0,bob=0;
    if(s<ti){op=0;x=-100}
    else if(s<ta){x=mv(-100,sxm,(s-ti)/(ta-ti));img=q.cata?F[0]:F[1+Math.floor(s*6)%3]}
    const PF=$('bqp'+i);if(PF)PF.style.opacity=0;
    if(!q.s){   // 근접: 마을 앞에 붙어 툭툭 들이받음 → 이기면 마을 안으로 · 지면 물러남
     if(VBall&&s>=tBg&&s<tBg+1.2){x=sxm;img=F[1+Math.floor(s*6)%3]}   // 오우거가 다 쓰러짐 → 바르가스 쪽으로 전진
     else if(s>=ta&&s<tMeleeEnd){const b=bump(s,ta,i*.37);x=sxm+b.lx;img=b.on?F[2]:F[0];rot=b.rot;bob=b.bob;if(b.th)thump=true;if(b.hit)puff('bqp'+i,x+qw(q)*.85,b);
      if(BT_HIT[q.a]&&((b.c>=.45&&b.c<.75&&b.jy<18)||(hitUs&&s<tMelee)))img=BT_HIT[q.a]}   // 맞받아치기에 맞음 · 화살에 맞음
     else if(s>=tMeleeEnd){
      if(good){const g=goHome(i,sxm,F,s);x=g.x;img=g.img;fl=g.fl;op=g.op}
      else{const tb=tBack+MI.indexOf(i)*.2,x0=sxm;x=s<tb?x0:mv(x0,-80,(s-tb)/backDur);img=s<tb?F[0]:F[1+Math.floor(s*10)%3];fl=s<tb?1:-1;op=s<tb+backDur?1:0}}}
    else if(s>=ta){   // 원거리 · 투석기: 자리에서 사격
     if(q.cata){for(const[st,,,,qi]of shots)if(qi===i&&s>=st-.45&&s<st+.6)img=F[[1,2,3,3,4,5,6,6][Math.min(7,Math.floor((s-st+.45)/.13))]];if(hitUs)img=BT_HIT.cata}
     else if(q.p&&q.a!=='asc'&&q.a!=='arl'&&U[q.p]&&shots.some(([st,,,,qi])=>qi===i&&s>=st-.15&&s<st+.35))img=q.p;
     if(!q.cata&&hitUs&&s<tMelee&&BT_HIT[q.a])img=BT_HIT[q.a];
     if(VB&&i===smQ&&tSm!==null&&s>=tSm+2.15&&s<tSm+2.9){if(BT_HIT[q.a])img=BT_HIT[q.a];x+=(k%2)*6-3}   // 바위에 맞음
     if(s>=tMeleeEnd){
      if(good&&!q.cata){const g=goHome(i,sx,F,s);x=g.x;img=g.img;fl=g.fl;op=g.op}
      else if(q.cata)op=s<tBack?1:Math.max(0,1-(s-tBack)/.6);
      else{x=s<tBack?sx:mv(sx,-80,(s-tBack)/backDur);img=s<tBack?F[0]:F[1+Math.floor(s*10)%3];fl=s<tBack?1:-1;op=s<tBack+backDur?1:0}}}
    // 악마: 제자리에 섰다가 날아올라(0.3~0.8초) 날아서 이동 · 공중에서는 날갯짓
    let lift=0;if((q.a==='dm'||q.a==='df')&&s>=ti){const tk=s-ti;lift=tk<.3?0:Math.min(1,(tk-.3)/.5);
     if(s<ta){x=tk<.8?10:mv(10,sx,(tk-.8)/Math.max(.1,ta-ti-.8));if(tk<.3)img=F[0]}
     if(lift>0&&img!==BT_HIT[q.a]&&(img===F[0]||s<ta))img=q.a==='df'?(Math.floor(s*7)%2?'df2':'df1'):F[1+Math.floor(s*8)%3]}
    if((q.a==='asc'||q.a==='arl')&&good&&s>=tMeleeEnd&&!BOAT(q)){x=sxm;op=1;fl=1;rot=0;bob=0;img=F[0]}
    if(q.a==='arl'&&ARLW&&s>=tMeleeEnd&&!BOAT(q)){const w=Q.offsetWidth||229,tx=Math.max(sxm,226-w/2);x=sxm+(tx-sxm)*Math.min(1,(s-tMeleeEnd)/.9)}   // 합동 승리: 주인공이 왼쪽(151px)에 설 자리가 화면 안에 들어오도록 오른쪽으로 날아감   // 어센션: 이기면 그 자리에서 엑스트라
    if(q.a==='oni'&&!BOAT(q)){const r=oniSq(i,s,sxm,ti,ta);if(r){x=r.x;img=r.img;op=r.op;fl=r.fl||1;rot=0;bob=0;const hh=(r.h||BT_SZ.oni)+'px',bb=(28-(r.b||0))+'px';if(Q.style.height!==hh){Q.style.height=hh;Q.style.bottom=bb}}}
    if(q.a==='vmp'&&!BOAT(q)){const r=vmpSq(i,s,sxm);if(r){x=r.x;img=r.img;op=r.op;fl=r.fl||1;rot=0;bob=0;const hh=(r.h||BT_SZ.vmp)+'px',bb=(18-(r.b||0))+'px';if(Q.style.height!==hh){Q.style.height=hh;Q.style.bottom=bb}}}
    if(q.a==='nif'&&!BOAT(q)){const r=nifSq(i,s,sxm);if(r){x=r.x;img=r.img;op=r.op;fl=1;rot=0;bob=0;const hh=(r.h||BT_SZ.nif)+'px';if(Q.style.height!==hh)Q.style.height=hh}}
    let bw0=0;if(BOAT(q)){const B=BOAT(q),hit=img===BT_HIT[q.a];   // 배: 맞으면 흔들리는 그림 · 작은 배는 헤엄쳐 끄는 고블린이 계속 버둥
     img=B==='b'?(hit?'hit_bb':'bb'):(hit?'hit_bs':'bs'+(1+Math.floor(s*(img===F[0]?3:6)+i)%4));bw0=Math.sin(s*1.8+i*1.3)*3;rot+=Math.sin(s*1.4+i)*1.5;bob=Math.max(0,bob*.4)}
    if(q.a==='hob'){if(q.brk==null&&img===BT_HIT.hob){q.brk=s;USV.brk.push([s,x+qw(q)*.7,30+(i%2)*10+32,'shield_y'])}if(q.brk!=null&&s>=q.brk)img=img.replace('hob','hobn')}   // 방패: 한 대 막고 깨짐
    Q.src=src(img);if(img===F[0]&&Q.offsetWidth>4&&Q.complete)q._w=Q.offsetWidth;Q.style.left=x+'px';Q.style.opacity=op;Q.style.transform=`scaleX(${fl}) translateY(${-bob-bw0-lift*(55+Math.sin(s*6+i)*5)}px) rotate(${rot}deg)`+(fl0?` translateY(${Math.sin(s*7+i)*5}px)`:q.a==='asc'?` translateY(${Math.sin(s*3+i)*4}px)`:'');
    if(CMA&&CMA[i]){const{C,out,len}=CMA[i],E=$('bqc'+i),c='acm'+q.cm+'_',N2=j=>String(j+1).padStart(2,'0');if(E){
     let k=null;for(const st of out)if(s>=st&&s<st+len)k=st;
     const walk=(s>=ti&&s<ta)||(s>=tMeleeEnd&&img!==F[0]),hu=img===BT_HIT[q.a];if(hu&&q._ch==null)q._ch=s;if(!hu)q._ch=null;
     let f=c+'i';
     if(k!=null){const j=acmF(C.a,(s-k)*1e3);if(j>=0)f=c+'a'+N2(j)}
     else if(walk)f=c+'m'+N2(Math.floor(s*1e3/C.m)%10);
     else if(q._ch!=null){const j=acmF(C.hk,(s-q._ch)*1e3);if(j>=0)f=c+'h'+(j+1)}
     const bx=!q.s&&s>=ta&&s<tMeleeEnd?sxm:x,fx=bx+(fl<0?qw(q)+10:-10);   // 발밑: 대표 그림 바로 뒤 (근접 들이받기는 따라가지 않음)
     E.src=src(f);E.style.left=(fx-(fl<0?C.w-C.ox:C.ox)).toFixed(1)+'px';E.style.opacity=s<ti||s>=tRes?0:op;E.style.transform=`scaleX(${fl})`}
     const PF1=C.fire&&$('bpf');if(PF1){let fk=null;for(const st of out){const t1=st+C.fire/1e3;if(s>=t1&&s<t1+.63)fk=t1}
      const j=fk==null?-1:acmF(PFIRE.f,(s-fk)*1e3);if(j<0)PF1.style.opacity=0;else{PF1.src=src('pfire'+N2(j));PF1.style.opacity=1;PF1.style.left=(FX0-PFIRE.ox).toFixed(1)+'px'}}}
    if(s>=tRes){Q.style.opacity=0;const PF=$('bqp'+i);if(PF)PF.style.opacity=0}});
   // 적 (방어 때만 걸어 들어옴)
   const N=$('ben');
   if(!atk){
    const DX=170;let erb=[0,0];
    let ex=s<tCharge?mv(XE0,XE,(s-.3)/1.8):mv(XE,DX,(s-tCharge)/.8),flip=-1,img=(s>.3&&s<2.1)||(s>tCharge&&s<tMelee)?E[1+Math.floor(s*8)%2]:E[0],op=1;
    if(hitEn)img='hit_'+en.slice(2);
    if(ALC){ // 사람 → 펑 → 박쥐(이동) → 펑 → 사람 : 사람·펑일 때는 멈춤
     const leg=(a,b,t0,t1)=>{const d=t1-t0,p=(s-t0)/d;if(p<0||p>1)return null;
      if(p<.18)return[a,'e_alc1'];if(p<.3)return[a,'e_alc2'];
      if(p<.72){const q=(p-.3)/.42;return[mv(a,b,q),'e_alc'+(3+Math.floor(s*10)%3)]}
      if(p<.84)return[b,'e_alc6'];return[b,p<.92?'e_alc7':'e_alc8']};
     const L1=leg(XE0,XE,.3,2.1),L2=leg(XE,DX,tCharge,tMelee);
     const L=L1||L2;if(L){ex=L[0];img=L[1]}else{img='e_alc8';ex=s<tCharge?XE:DX}
     if(hitEn)img='e_alc8';flip=1}
    if(s>=tMelee&&s<tMeleeEnd){const b=bump(s,tMelee,0);ex=DX-b.lx;img=ALC?'e_alc8':b.on?E[1]:E[0];erb=[b.rot,b.bob];if(b.th)thump=true;if(b.hit)puff('bep',ex+30,b)}   // 동굴 앞에서 툭툭
    if(s>=tMeleeEnd){if(good){ex=mv(DX,800,(s-tMeleeEnd)/1.6);flip=1;img=E[1+Math.floor(s*10)%2]}else{ex=mv(DX,800,(s-tBack)/2);flip=1;img=E[1+Math.floor(s*8)%2];if(s<tBack){ex=DX;flip=-1;img=E[0]}}
     if(ALC){img='e_alc'+(3+Math.floor(s*10)%3);flip=-1}}
    N.src=src(img);N.style.left=ex+'px';N.style.opacity=op;N.style.transform=`scaleX(${flip}) translateY(${-erb[1]}px) rotate(${erb[0]}deg)`+(hitEn?` translateX(${Math.sin(s*60)*3}px)`:'');
    if(OG2){const N2=$('ben2');let x2=ex+75,i2=img.replace('ogre','ogreb'),r2=[0,0];   // 팔짱 오우거가 뒤따라옴
     if(s>=tMelee&&s<tMeleeEnd){const b=bump(s,tMelee,.5);x2=DX+75-b.lx;i2=b.on?'e_ogreb1':'e_ogreb0';r2=[b.rot,b.bob]}
     N2.src=src(i2);N2.style.left=x2+'px';N2.style.opacity=op;N2.style.transform=`scaleX(${flip}) translateY(${-r2[1]}px) rotate(${r2[0]}deg)`;
     // 바르가스: 오우거 뒤에서 걸어와 지켜봄 · 부숴주마! 때 동굴에 바위를 던짐
     const BD=$('bbd'),BN=$('bbn'),RK=$('brk'),RH=$('brh'),mvB=s>.3&&s<2.1||s>tCharge&&s<tMelee||s>=tMeleeEnd&&(good||s>=tBack);
     let bx=Math.max(ex+150,s>=tMeleeEnd?ex+150:DX+170),bi=mvB?'barg_w'+(1+Math.floor(s*6)%3):bIdle(s);
     RK.style.opacity=0;RH.style.opacity=0;
     const tS2=tSm===null?null:Math.max(tSm,2.1);   // 무대에 들어선 뒤 던짐
     if(tS2!==null&&s>=tS2&&s<tS2+SMD){const p=s-tS2,tx=110;bi=p<.35?'barg_r1':p<.7?'barg_r2':p<1.3?'barg_r3':p<1.65?'barg_r4':'barg_r5';
      if(p>=1.65&&p<2.15){const f=(p-1.65)/.5;RK.style.opacity=1;RK.style.left=mv(bx+97,tx-57,f)+'px';RK.style.bottom=(165+Math.sin(f*Math.PI)*60-f*135)+'px';RK.style.transform=`rotate(${-f*300}deg)`}
      if(p>=2.15){const f=(p-2.15)/.75;RH.style.opacity=f<.75?1:1-(f-.75)/.25;RH.style.left=(tx-75)+'px';thump=true}}
     BD.src=src(bi);BD.style.left=bx+'px';BD.style.opacity=op;BD.style.transform=`scaleX(${flip}) ${BRK(bi)}`;BN.style.left=(bx+110)+'px'}
   }
   // 투사체 (동시에 최대 4발)
   const PJ=$('bpj');
   ['bpj','bpj1','bpj2','bpj3'].forEach((id,j)=>{const E1=$(id),q=pjs[j];if(!q){E1.style.opacity=0;return}
    const[img,d,p,qi]=q,rk=img==='rock';if(img==='ascA'||img==='ascG'||img==='ascS'||(ARL&&qi===AQ)){E1.style.opacity=0;return}E1.src=src(img);E1.style.width=(img==='fireball'?90:rk?46:70)+'px';
    const ax=qi!=null?slot(qi)+(SQ[qi].cata?70:50):RX+70,bx=atk?(VB?VX+20:600):XE+20,x=d>0?mv(ax,bx,p):mv(bx,XS+60,p);
    E1.style.left=x+'px';E1.style.top=((rk?110:150)-Math.sin(p*Math.PI)*(rk?70:25))+'px';E1.style.opacity=1;E1.style.transform=rk?`rotate(${p*540}deg)`:`scaleX(${d})`});
   const HB=$('bhb');HB.style.opacity=(hitV||hitEn)?1:0;HB.style.left=(atk?(VB?VX+10:590):XE+30)+'px';HB.style.top='130px';
   // 근접 교전 (공격: 마을 위 / 방어: 동굴 앞)
   const fight=s>tMelee&&s<tMeleeEnd,cx=atk?(VB?VX-20:560):90;
   const C1=$('bc1'),C2=$('bc2'),B1=$('bb1'),SW=$('bsw'),SK=$('bsk');
   C1.style.left=cx+'px';C1.style.bottom='70px';C2.style.left=(cx-30)+'px';C2.style.bottom='62px';B1.style.left=(cx+10)+'px';B1.style.bottom='160px';SW.style.left=(cx+120)+'px';SW.style.bottom='178px';SK.style.left=(cx+100)+'px';SK.style.bottom='84px';
   [C1,C2,B1,SW,SK].forEach(e=>e.style.opacity=0);   // 큰 싸움 구름 대신 툭툭 (작은 먼지)
   // 마을 · 동굴 상태
   if(atk&&!VB){const st=s<tMelee?0:Math.min(vEnd,Math.floor((s-tMelee)/2.9*(vEnd+1)));if(VIL1)$('bvil').style.filter=`brightness(${1-st*.12}) saturate(${1-st*.15})`;else $('bvil').src=src(VS[st]);$('bvil').style.transform=(thump||hitV)?`translateX(${(k%2)*4-2}px)`:''}
   if(VB)vbFrame(s,k,hitV);
   const C=$('bcave');
   if(NEST){if(!atk)C.style.transform=thump?`translateX(${(k%2)*4-2}px)`:''}
   else if(atk)C.src=src(good&&s>tArr-.1?CD:CA);
   else{C.src=src(s<tMelee?CA:s<tMeleeEnd?CB:(good?(s>tBack+1?CD:CB):CC));C.style.transform=thump?`translateX(${(k%2)*4-2}px)`:''}
   if(SEA){   // 바다: 배와 네발론이 살짝 둥둥
    if(NEST)C.style.transform=(!atk&&thump?`translateX(${(k%2)*4-2}px)`:'')+` translateY(${Math.sin(s*1.7)*4}px) rotate(${Math.sin(s*1.3)*1.2}deg)`;
    const V2=$('bvil');if(V2&&!VB)V2.style.transform=(atk&&(thump||hitV)?`translateX(${(k%2)*4-2}px)`:'')+` translateY(${Math.sin(s*1.5+1.7)*3}px) rotate(${Math.sin(s*1.1+.6)*.8}deg)`}
   if(s<tRes){if(atk?(thump&&!pTh)||(hitV&&!pHV):(thump&&!pTh))BH.add(s,hitV&&!pHV?.5:.4)}pTh=thump;pHV=hitV;   // 부딪히거나 맞을 때마다
   {const el=atk?(VB?null:$('bvil')):$('bcave'),h=s<tRes?Math.max(BH.lv(s),SMV?SMV.vhit(s):0):0;BH.hit(el,h,s,atk&&!!VIL1)}
   // 전리품 들고 천천히 귀환
   const LT=$('blt');
   if(LUI>=0)LT.style.opacity=0;
   else if(atk&&good&&s>=tBack&&s<tArr&&LB){const r=(s-tBack)/backDur;LT.style.width='auto';LT.style.height=(LB==='b'?150:105)+'px';LT.style.bottom='22px';LT.style.left=mv(VX+20,100,r)+'px';LT.style.opacity=r>.92?(1-r)/.08:1;LT.src=src(LB==='b'?'bb':'bs'+(1+Math.floor(s*6)%4));LT.style.transform=`scaleX(-1) translateY(${Math.sin(s*1.8)*-3}px) rotate(${Math.sin(s*1.4)*1.5}deg)`}   // 바다: 전리품 실은 배가 돌아옴
   else if(atk&&good&&s>=tBack&&s<tArr){const r=(s-tBack)/backDur,lh=BT_SZ[BT_LOOT[lu]?lu:'gob']||BT_SZ0;LT.style.width='auto';LT.style.height=lh+'px';LT.style.bottom=lu==='drake'?'95px':(lu==='dm'||lu==='df')?'80px':'24px';LT.style.left=mv(VX+20,100,r)+'px';LT.style.opacity=r>.92?(1-r)/.08:1;LT.src=src((lu==='dm'||lu==='df')?L[Math.floor(s*7)%3]:L[Math.floor(s*4)%3]);LT.style.transform=`scaleX(${LF}) translateY(${Math.abs(Math.sin(s*6))*-3}px)`}else LT.style.opacity=0;
   if(ASC)ascFrame(s);
   if(ARL)arlFrame(s);
   // 승패 표시 (사라지지 않음)
   const b=Math.min(1,Math.max(0,(s-tBan)/.45));$('bban').style.opacity=b;$('bban').style.transform=`translateX(-50%) scale(${.2+b*.8})`;$('bbig').style.opacity=b;
   // 글 · 진행 막대 · 전투 기록
   $('bx').textContent=pick(ttl,s);$('btip').textContent=pick(tip,s);
   const pc=Math.min(100,s/tRes*100);$('bfill').style.width=pc+'%';$('bpct').textContent=Math.floor(pc)+'%';
   let lg='';logs.forEach((x,i)=>{if(s>=logT[i])lg=x});$('blog').textContent=lg;$('blog').style.color=lg.includes('참전')?'#c0262a':'';$('blog').style.borderColor=lg.includes('참전')?'#c0262a':'';$('blog').style.opacity=lg&&s>2.1&&s<tMeleeEnd+.3?1:0;
   if(SMV)['bsmt','bsmc'].forEach((id,L)=>{const cv=$(id),bw=$('bw');if(cv&&bw){if(cv.width!==bw.clientWidth){cv.width=bw.clientWidth;cv.height=bw.clientHeight}const x=cv.getContext('2d');x.clearRect(0,0,cv.width,cv.height);if(s<tRes||L===0)SMV.draw(x,cv.width,cv.height,s,L)}if(L===0){const bc=$('bcave');if(bc)bc.style.opacity=SMV.nestHide(s)?0:''}});   // 층: 배경 > 건물 > 세계수(bsmt) > 유닛(bsmc)
   {const cv=$('busr'),bw=$('bw');if(cv&&bw){if(cv.width!==bw.clientWidth){cv.width=bw.clientWidth;cv.height=bw.clientHeight}const x=cv.getContext('2d');x.clearRect(0,0,cv.width,cv.height);USV.draw(x,cv.width,cv.height,s);if(s<tRes)BH.draw(x,s,atk?(VB?null:rectOf('bvil')):rectOf('bcave'),cv.height-30);if(SMV&&s<tRes)SMV.draw(x,cv.width,cv.height,s,2)}}
   {const cv=$('bskc'),bw=$('bw');if(cv&&bw){if(cv.width!==bw.clientWidth){cv.width=bw.clientWidth;cv.height=bw.clientHeight}
    const x=cv.getContext('2d');x.clearRect(0,0,cv.width,cv.height);const Hh=cv.height,gy=Hh*.66;
    const o={x,W:cv.width,H:Hh,A:atk?[Math.min(VX-90,330),gy]:[150,gy],E:atk?[VB?VX+80:610,gy]:[300,gy],U:atk?[Math.min(VX-60,360),gy]:[150,gy],rd:SKRD,shk:0};
    o.im=skIm;o.HD=USV.head(s,Hh);o.EU=!atk;{const vs=id=>{const el=$(id);if(!el||el.style.display==='none'||getComputedStyle(el).opacity==='0')return null;const r=rectOf(id);if(r)r[4]=/angel|griff|harp/.test(el.getAttribute('src')||'');return r};o.EUR=EUN.map(vs).filter(Boolean);o.EBL=atk&&!VB?rectOf('bvil'):null}   // [가운데x, 가운데y, 폭, 높이, 공중]{const tx=SMV&&SMV.treeX?SMV.treeX():null;if(tx!=null)o.T=[tx,gy]}
    if(atk){const vis=id=>{const el=$(id);return el&&el.style.display!=='none'&&getComputedStyle(el).opacity!=='0'?rectOf(id):null},hd=USV.head(s,Hh);if(hd)o.U=[hd[0],gy];   // 실제 위치로 조준: 주인공 · 맨 앞 우리 무리 · 적(없으면 마을)
     let fa=null;for(let i=0;i<4;i++){const r=vis('bq'+i);if(r&&r[0]>-20&&(fa===null||r[0]>fa))fa=r[0]}o.A=[fa??o.U[0],gy];
     let fe=null;for(const id of EUN){const r=vis(id);if(r&&(fe===null||r[0]<fe))fe=r[0]}o.EU=fe!==null;if(fe===null&&!VB){const r=rectOf('bvil');if(r)fe=r[0]}if(fe!==null)o.E=[fe,gy]}
    if(s<tRes)for(const e of SKE){o.hold=e.hold;if(s>=e.t&&s<e.t+Math.max(SKFX.lenOf(e.k,o),(SKFX.SK[e.k]||[]).some(x=>x[2]&&x[2].hold)?e.hold:0)){o.dt=s-e.t;o.H=atk?USV.hand(e.t,Hh):null;SKFX.draw(e.k,o)}}
    if(s<tRes&&PRM.length){const vs=id=>{const el=$(id);return el&&el.style.display!=='none'&&getComputedStyle(el).opacity!=='0'?rectOf(id):null},RA=[0,1,2,3].map(i=>vs('bq'+i)).filter(Boolean),RE=o.EUR.length?o.EUR:o.EBL?[o.EBL]:[];
     for(const a of PRM)if(s>=a.t)skPerm(x,a,s,a.side==='E'?(a.nofly?RE.filter(r=>!r[4]):RE):RA,skIm,tMeleeEnd+.7)}   // 유닛이 있으면 유닛만, 없으면 건물   // 지속 버프 · 디버프
    if(OQ>=0&&s<tRes)oniFx(x,cv.width,Hh,s,o.EUR.length?o.EUR:o.EBL?[o.EBL]:[],skIm);
    if(VQ>=0&&s<tRes)vmpFx(x,s,o.EUR.length?o.EUR:o.EBL?[o.EBL]:[]);
    if(NQ>=0&&s<tRes)nifFx(x,cv.width,Hh,s,o.EUR.length?o.EUR:o.EBL?[o.EBL]:[],skIm);
    if(s<tRes)skTypoAll(x,SKE,s,P.uj,USV.head(s,Hh)||[o.U[0],gy-60]);   // 스킬 타이포   // 마법사: 손에서 발사
    if(SMV&&s<tRes)SMV.top(x,cv.width,Hh,s);   // 종말의 예언 (맨 위)
    if(SMV&&s<tRes)o.shk=Math.max(o.shk,SMV.shake(s));   // 소환: 쿵 · 콰앙
    bw.style.translate=o.shk>0?`${(Math.sin(s*83)*o.shk).toFixed(1)}px ${(Math.cos(s*67)*o.shk*.6).toFixed(1)}px`:''}}
   if(s>=tRes){done=true;$('bload').style.display='none';$('bskip').style.display='none';$('bres').style.display='block';
    $('bw').style.height='150px';$('bban').style.width='120px';$('bban').style.top='2px';$('bbig').style.top='76px';$('bbig').style.fontSize='17px';
    if($('bvil')&&!VB){$('bvil').style.width='160px';$('bvil').style.bottom='24px';if(!VIL1)$('bvil').src=src(VS[vEnd])}
    if(VB){$('bvil').style.height='120px';$('bvil').style.bottom='16px';$('bbn').style.display='none';[0,1,2,3].forEach(j=>{const o=$('bo'+j);if(o)o.style.opacity=0})}
    C.style.width='130px';C.style.bottom='20px';W.style.opacity=0;$('brg').style.opacity=0;N.style.opacity=0;LT.style.opacity=0;
    [C1,C2,B1,SW,SK,PJ,HB,$('bep')].forEach(e=>e.style.opacity=0);$('blog').style.opacity=0;
    $('bx').textContent='결과';fit();return}
   requestAnimationFrame(frame)}
  requestAnimationFrame(frame);
  await finish;
 }catch(e){err('battle',e)}
 document.body.innerHTML='';try{await host.hideContainer()}catch(e){err('close',e)}
 playing=false;
}

/* ---------- 정찰 연출 (만화 칸을 넘기듯) ----------
   성공: scp1~9 / 실패: scp1~7 → scx1~4 (화살 맞고 기절) */
const SC_CSS=`
.sc-card{width:348px!important}
.sc-win{position:relative;height:430px;border-radius:14px;overflow:hidden;border:3px solid #6b4a2b;background:#2b2418}
.sc-win img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0;transition:opacity .14s}
.sc-win img.on{opacity:1}
.sc-shake{animation:scShake .35s steps(2) 2}
@keyframes scShake{0%{transform:translate(0)}50%{transform:translate(-7px,3px)}100%{transform:translate(6px,-2px)}}
.sc-flash{position:absolute;inset:0;background:#ff2a1a;opacity:0;pointer-events:none;z-index:4}
.sc-flash.on{animation:scFlash .5s ease-out}
@keyframes scFlash{0%{opacity:.55}100%{opacity:0}}
.sc-pop{position:absolute;left:50%;top:14px;transform:translateX(-50%) scale(.3);opacity:0;z-index:5;padding:5px 14px;border:3px solid #050304;border-radius:0;background:#9c211b;box-shadow:inset 3px 3px 0 #d5503c,inset -3px -3px 0 #450a0a;color:#f9eed2;text-shadow:2px 2px 0 #250505;font-weight:700;font-size:15px;white-space:nowrap;transition:all .25s cubic-bezier(.3,1.6,.5,1)}
.sc-pop.on{opacity:1;transform:translateX(-50%) scale(1)}
.sc-big{top:auto!important;bottom:10px;font-size:25px!important;transition:opacity .3s}
.sc-win{border:3px solid #7c6846!important;border-radius:0!important;box-shadow:0 0 0 3px #050304;background:#130d0c!important}.sc-win img{object-fit:cover!important}.sc-res .bt-rs{grid-template-columns:1fr}
`;
async function scoutPlay(P){
 if(playing||!P)return;playing=true;diag.played++;
 const wait=ms=>new Promise(r=>setTimeout(r,ms));
 try{
  ensureHead();
  if(!document.getElementById('bt-style')){const st=document.createElement('style');st.id='bt-style';st.textContent=BT_CSS;document.head.appendChild(st)}
  if(!document.getElementById('sc-style')){const st=document.createElement('style');st.id='sc-style';st.textContent=SC_CSS;document.head.appendChild(st)}
  const good=P.o==='great'||P.o==='ok';
  const seq=good?[['scp1',700],['scp2',600],['scp3',800],['scp4',800],['scp5',700],['scp6',700],['scp7',700],['scp8',1200],['scp9',900]]
   :[['scp1',700],['scp2',600],['scp3',800],['scp4',800],['scp5',700],['scp6',700],['scp7',700],['scx1',1000],['scx2',900],['scx3',1100],['scx4',1500]];
  const U={};await Promise.race([Promise.all([...new Set(seq.map(x=>x[0]))].map(async n=>{const u=btImg(n);if(u&&await decodeImg(u))U[n]=u})),wait(5000)]);
  const tip={scp1:'풀숲으로 숨어드는 중...',scp3:'살금살금 고개를 내미는 중...',scp4:'망원경으로 살피는 중...',scp8:'적어 두는 중...',scp9:'몰래 빠져나오는 중...',scx1:'적어 두는 중...',scx2:'들켰다!',scx3:'화살이 날아왔다!',scx4:'정찰병이 쓰러졌다...'};
  const OK={great:'대성공',ok:'성 공',fail:'실 패',worst:'대실패'}[P.o]||'';
  const rows=(P.rows||[]).map(r=>`<div class="bt-rc"><span>${esc(r[0])}</span><b class="${esc(r[2]||'')}">${esc(r[1])}</b></div>`).join('');
  document.body.innerHTML=`<div class="bt"><div class="bt-wrap" style="width:348px"><div class="sc-card">
<div class="bt-tt"><span id="sx">정찰 중</span><i>~</i><i>!</i></div>
<div class="sc-win" id="sw">${seq.map(([n],i)=>`<img data-i="${i}" src="${U[n]||''}">`).join('')}<i class="sc-flash" id="sf"></i><div class="sc-pop" id="sp">!! 숨은 전투원 발견</div><div class="sc-big" id="sb" style="color:${good?'#d08a1c':'#c0462e'}">${OK}</div></div>
<div id="sload"><div class="bt-bar"><div class="bt-fill" id="sfill"></div><span class="bt-pct" id="spct">0%</span></div><div class="bt-tip" id="stip">${esc((P.ttl||'')+' 근처 풀숲으로 숨어드는 중...')}</div></div>
<div class="bt-res sc-res" id="sres"><div class="bt-rs">${rows}</div><div class="bt-badge${good?' ok':''}">${esc(P.badge||'')}</div><button class="bt-ok" id="sok">확인</button></div>
<button class="bt-skip" id="sskip">건너뛰기 ›</button>
</div></div></div>`;
  const $=i=>document.getElementById(i);
  const fit=()=>{const w=document.querySelector('.bt-wrap');if(w)w.style.transform=`scale(${Math.min(1,(innerWidth-16)/348,(innerHeight-50)/640)})`};fit();addEventListener('resize',fit);
  await host.showContainer('fullscreen');
  let skip=false;$('sskip').onclick=()=>{skip=true};
  const imgs=[...document.querySelectorAll('#sw img')];
  const total=seq.reduce((a,b)=>a+b[1],0);let t=0;
  for(let i=0;i<seq.length;i++){
   if(skip)break;
   const [n,ms]=seq[i];
   imgs.forEach((im,j)=>im.classList.toggle('on',j===i));
   if(tip[n])$('stip').textContent=tip[n];
   if(n==='scp3'||n==='scp4')$('sx').textContent='정찰 중';
   if(n==='scx2'){$('sx').textContent='들켰다';}
   if(n==='scx3'){$('sw').classList.remove('sc-shake');void $('sw').offsetWidth;$('sw').classList.add('sc-shake');$('sf').classList.remove('on');void $('sf').offsetWidth;$('sf').classList.add('on')}
   if(n==='scp8'&&P.hid)$('sp').classList.add('on');
   const st=performance.now();
   while(performance.now()-st<ms&&!skip){const p=Math.min(100,(t+performance.now()-st)/total*100);$('sfill').style.width=p+'%';$('spct').textContent=Math.floor(p)+'%';await wait(40)}
   t+=ms;
  }
  imgs.forEach((im,j)=>im.classList.toggle('on',j===seq.length-1));
  $('sfill').style.width='100%';$('spct').textContent='100%';
  $('sx').textContent=good?'정찰 성공':'정찰 실패';$('sb').style.opacity=1;
  if(P.o==='worst'){$('sf').classList.remove('on');void $('sf').offsetWidth;$('sf').classList.add('on')}
  await wait(skip?200:900);
  $('sload').style.display='none';$('sskip').style.display='none';$('sres').style.display='block';$('sw').style.height='230px';$('sx').textContent='결과';fit();
  await new Promise(r=>{$('sok').onclick=()=>r()});
 }catch(e){err('scout',e)}
 document.body.innerHTML='';try{await host.hideContainer()}catch(e){err('close',e)}
 playing=false;
}

/* ---------- 보스 등장 연출 (보내주신 E005/E006/E007/E003 정규식을 그대로 옮김) ----------
   움직임은 원본과 같고, 렉을 줄이려고 left/right/top·filter 대신 transform·opacity로만 움직임(GPU 처리).
   봇 이미지 주소를 쓰려고 메인 화면 위에 직접 그림. Lua가 숨겨 둔 dm-fxa-char/bg/mbg/mark 에서 주소를 읽음.
   A = E005·E003 타이밍, B = E006·E007 타이밍(중앙 마크 있음). from/to = charSlideInPC 시작/끝. */
const BOSS_T={E005:{p:'A',to:'52%',d:202},E003:{p:'A',to:'calc(100vw - 75.2vh)',d:115,mp:'0%',mr:'calc(62vw - 41.5vh)'},
 E006:{p:'B',to:'calc(100vw - 75.2vh)',d:197.5,mp:'0%'},E007:{p:'B',to:'45%',d:195},
 E008:{p:'A',to:'45%',d:200,mr:'-40vw'}};   // mr = 모바일 캐릭터 오른쪽 위치 (없으면 15vw) · mp = 모바일 배경 가로 위치 (0% 왼쪽, 없으면 가운데)
const BOSS_P={   // 앞에 경고 1.6초가 붙음 (BOSS_W)
 A:{bg:3.0,wb:0,ch:0,bar:5.1,mbg:2.0,mdk:5.0,mch:5.0,mbar:7.0},
 B:{bg:3.5,wb:1.5,ch:1.5,bar:5.8,mbg:2.5,mdk:5.5,mch:5.5,mbar:7.5}};
const BOSS_W=1.6,BOSS_HOLD=4.2;   // 띠가 박힌 뒤 머무는 시간
const bossMs=(code,mo)=>{const q=BOSS_P[BOSS_T[code].p];return (BOSS_W+(mo?q.mbar:q.bar)+BOSS_HOLD+.75)*1000};
/* 이름 도트 글꼴: Galmuri11 Bold (OFL) 영문·숫자. 글자 = 폭 1자리 + 14줄×3자리(16진) */
const BGL={" ":"5000000000000000000000000000000000000000000","!":"5000006006006006006006006006000006006000000","\"":"600001b01b01b01b000000000000000000000000000","#":"a0000d80d81fe1fe06c06c0ff0ff036036036000000","$":"900001807e0ff0db01f07e0f80db0ff07e018000000","%":"c00000e31f39b1df0ee0703b87dc6ce7c6380000000","&":"b00003c07e06606607e03c37e3e71c33ff37e000000","'":"5000006006006006000000000000000000000000000","(":"500000c00e00600700300300300700600e00c000000",")":"500000300700600e00c00c00c00e006007003000000","*":"700000000000000c02d03f01e03f02d00c000000000","+":"90000000000180180180ff0ff018018018000000000",",":"5000000000000000000000000000000006006004002","-":"600000000000000000001f01f000000000000000000",".":"5000000000000000000000000000000006006000000","/":"700003003003801801c00c00e006007003003000000","0":"800003e07f06306306306306306306307f03e000000","1":"5000006007007006006006006006006006006000000","2":"800003e07f06306307003801c00e00707f07f000000","3":"800003e07f06306007c03c06006006307f03e000000","4":"800003803c03c03603603303307f07f030030000000","5":"800007f07f00300303f07f06306006307f03e000000","6":"800003e07f06300303f07f06306306307f03e000000","7":"800007f07f06007003003801801c00c00c00c000000","8":"800003e07f06306307f03e06306306307f03e000000","9":"800003e07f06306306307f07e06006307f03e000000",":":"5000000000000006006000000006006000000000000",";":"5000000000000006006000000006006004002000000","<":"700000000003003801c00e00700e01c038030000000","=":"600000000000000001f01f00001f01f000000000000",">":"700000000000300700e01c03801c00e007003000000","?":"700001e03f03303303801c00c00c00000c00c000000","@":"900007c0fe0c70f30fb0db0fb0f300707e07c000000","A":"900001801803c03c03c06606607e0ff0c30c3000000","B":"800003f07f06306307f03f06306306307f03f000000","C":"800003e07f06300300300300300306307f03e000000","D":"800003f07f06306306306306306306307f03f000000","E":"700003f03f00300303f03f00300300303f03f000000","F":"700003f03f00300303f03f003003003003003000000","G":"800003e07f06300307b07b06306306307f03e000000","H":"800006306306306307f07f063063063063063000000","I":"500000f00f00600600600600600600600f00f000000","J":"800006006006006006006006006306307f03e000000","K":"90000c30e307303b01f00f01f03b0730e30c3000000","L":"700000300300300300300300300300303f03f000000","M":"a0001831831c71c71ef1ef1ff1bb1bb193193000000","N":"800006306706706f06f07f07b07b073073063000000","O":"800003e07f06306306306306306306307f03e000000","P":"800003f07f06306306307f03f003003003003000000","Q":"800003e07f06306306306306307b03b07f06e000000","R":"800003f07f06306306307f03f033073063063000000","S":"800003e07f06300300f03e07806006307f03e000000","T":"90000ff0ff018018018018018018018018018000000","U":"800006306306306306306306306306307f03e000000","V":"90000c30c30e706606607e03c03c03c018018000000","W":"d000c63c63c63ef76f66f67fe79e39c30c30c000000","X":"800006306307703603e01c03e036077063063000000","Y":"90000c30c30e706607e03c018018018018018000000","Z":"800007f07f06007003801c00e00700307f07f000000","[":"500000f00f00300300300300300300300f00f000000","\\":"700000300300700600e00c01c018038030030000000","]":"500000f00f00c00c00c00c00c00c00c00f00f000000","^":"600000400e01f01b000000000000000000000000000","_":"800000000000000000000000000000007f07f000000","`":"500000300700e00c000000000000000000000000000","a":"700000000000001f03f03003e03f03303f03e000000","b":"800000300300303b07f06706306306707f03b000000","c":"800000000000003e07f06300300306307f03e000000","d":"800006006006006e07f07306306307307f06e000000","e":"800000000000003e07f06307f07f00307f07e000000","f":"600001c01e00601f01f006006006006006006000000","g":"800000000000006e07f07306307307f06e06007e03e","h":"800000300300303b07f067063063063063063000000","i":"3000003003000003003003003003003003003000000","j":"500000c00c00000c00c00c00c00c00c00c00c00f007","k":"800000300300306307303b01f01f03b073063000000","l":"3000003003003003003003003003003003003000000","m":"b00000000000019b3ff377333333333333333000000","n":"800000000000003b07f067063063063063063000000","o":"800000000000003e07f06306306306307f03e000000","p":"800000000000003b07f06706306306707f03b003003","q":"800000000000006e07f07306306307307f06e060060","r":"600000000000001b01f007003003003003003000000","s":"700000000000003e03f00301f03e03003f01f000000","t":"600000000600601f01f00600600600601e01c000000","u":"800000000000006306306306306307307f06e000000","v":"800000000000006306307703603e01c01c008000000","w":"b0000000000003333333b71b61fe1fe0cc0cc000000","x":"800000000000006307703e01c01c03e077063000000","y":"800000000000006306307703603e03c01c01c00f007","z":"700000000000003f03f03801c00e00703f03f000000","{":"600001c01e00600600600300600600601e01c000000","|":"5000006006006006006006006006006006006000000","}":"600000700f00c00c00c01800c00c00c00f007000000","~":"a00000000000000019e1ff0f3000000000000000000"};
const bgl=c=>BGL[c]||BGL['?'];
const bfxCv=(w,h,f)=>{const o=document.createElement('canvas');o.width=w;o.height=h;f(o.getContext('2d'));return o.toDataURL()};
// 글자들 → 도트 칸 [x,y] (4줄마다 한 칸 밀어 기울임)
function bfxCells(t){let x=0;const P=[];for(const c of t){const g=bgl(c);for(let r=0;r<14;r++){const v=parseInt(g.substr(1+r*3,3),16);for(let i=0;i<12;i++)if(v>>i&1)P.push([x+i+Math.floor((13-r)/4),r+3])}x+=parseInt(g[0],16)}return{P,w:x}}
// k: 0 테두리+그림자 · 1 글자색 · 2 흰색 · 3 띠 무늬 · 4 테두리+글자
function bfxDraw(P,w,k){return bfxCv(w+14,22,g=>{const f=(dx,dy,c)=>P.forEach(p=>{g.fillStyle=c||(p[1]<9?'#fff04a':'#ffcf00');g.fillRect(p[0]+dx+3,p[1]+dy+1,1,1)});
 if(k===0||k===4){for(let a=0;a<=3;a++)for(let b=-1;b<=2;b++)f(a,b,'#000');for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)f(a,b,'#0055ff')}
 if(k===1||k===4)f(0,0);if(k===2)f(0,0,'#fff');if(k===3)f(0,0,'#0f3514')})}
// 폰에서 긴 이름은 두 줄로 (띄어쓰기 중 가장 고르게 나뉘는 곳)
function bossLines(name,mo){const W=t=>bfxCells(t).w;if(!mo||W(name)<=120)return[name];
 const s=name.split(' ');let best=[name],m=W(name);for(let i=1;i<s.length;i++){const a=[s.slice(0,i).join(' '),s.slice(i).join(' ')],w=Math.max(W(a[0]),W(a[1]));if(w<m){m=w;best=a}}return best}
function bossName(name,mo){
 const L=bossLines(name,mo),ws=L.map(t=>bfxCells(t).w+8),cw=Math.max(...ws),ch=L.length>1?37:22,n=name.length;let h=['','',''],i=0;
 L.forEach((t,r)=>{let x=mo?Math.round((cw-ws[r])/2):0;for(const c of t){const w=parseInt(bgl(c)[0],16);
  if(c!==' '){const P=bfxCells(c).P;for(const z of [0,1,2])h[z]+=`<img class="bfx-l${z===2?' bfx-lw':''}" alt="" src="${bfxDraw(P,w,z)}" style="left:calc(var(--k)*${x});top:calc(var(--k)*${r*15});width:calc(var(--k)*${w+14});animation-delay:calc(var(--b) + ${(z===2?.38+.05*n+.45+i*.045:.38+i*.05).toFixed(3)}s)">`}
  x+=w;i++}});
 return{cw,ch,h:`<div class="bfx-nm ${mo?'bfx-mo':'bfx-pc'}">${h.join('')}</div>`}}
function bossCSS(code,name){
 const t=BOSS_T[code],q={},K='bfx'+code+'_',b0=BOSS_P[t.p];for(const k in b0)q[k]=+(b0[k]+BOSS_W).toFixed(2);
 const A=bossName(name,false),M=bossName(name,true),wn=bfxCells('WARNING').w+14,gh=bfxCells(name.toUpperCase()+'   ');
 const ghU=bfxCv(gh.w,20,g=>{g.fillStyle='#0f3514';gh.P.forEach(p=>g.fillRect(p[0]%gh.w,p[1],1,1))});
 const hz=bfxCv(16,16,g=>{for(let y=0;y<16;y++)for(let x=0;x<16;x++){g.fillStyle=(x+y)%16<8?'#2d6a30':'#0a1f0e';g.fillRect(x,y,1,1)}});
 const cell=(v)=>`--k:${v};--k:round(down,${v},.5px)`;
 const src=`
.P-intro{--b:${q.bar}s;--e:${(q.bar+BOSS_HOLD).toFixed(2)}s;position:fixed;inset:0;width:100vw;height:100vh;background:#000;z-index:9999;overflow:hidden;animation:${K}fadeOut .3s ease calc(var(--e) + .45s) forwards}
.P-intro img{image-rendering:pixelated}
.P-st{position:absolute;inset:0;animation:${K}shk .42s steps(1) var(--b) both}
.P-mark{position:absolute;top:50%;left:50%;width:450px;height:450px;transform:translate(-50%,-50%);background-size:contain;background-repeat:no-repeat;background-position:center;z-index:0;opacity:1;image-rendering:pixelated}
.P-full{position:absolute;top:0;left:0;width:100vw;height:100vh;background-size:cover;background-position:center;image-rendering:pixelated;z-index:1;transform:translateX(-100vw);will-change:transform;animation:${K}bgSlideFull 2.5s cubic-bezier(.22,1,.36,1) ${q.bg}s forwards}
.P-full::after{content:'';position:absolute;inset:0;background:#000;opacity:0}
.P-mo{display:none}
.P-wbar{position:absolute;top:0;left:20%;width:150px;height:100vh;background:white;z-index:3;transform:translateY(-100vh);will-change:transform;animation:${K}slideDown 3s ${q.wb}s forwards}
.P-char{position:absolute;top:50%;right:${t.to};height:110vh;width:auto;max-width:none;transform:translate(250vw,-50%);will-change:transform;z-index:4;animation:${K}charSlideInPC 3s cubic-bezier(.45,.05,.55,.95) ${q.ch}s forwards}
.P-band{position:absolute;left:0;right:0;top:73%;height:22vh;z-index:7;overflow:hidden;animation:${K}band .32s steps(9) var(--b) both;background:linear-gradient(#b7ff00,#b7ff00) 0 0/100% 1.2vh no-repeat,linear-gradient(#b7ff00,#b7ff00) 0 100%/100% 1.2vh no-repeat,linear-gradient(#0f3514,#0f3514) 0 1.2vh/100% .6vh no-repeat,linear-gradient(#0f3514,#0f3514) 0 calc(100% - 1.2vh)/100% .6vh no-repeat,repeating-linear-gradient(180deg,transparent 0 .6vh,rgba(0,0,0,.16) .6vh 1.2vh),#2d6a30}
.P-gh{--g:1.65vh;position:absolute;left:0;top:50%;width:calc(100vw + var(--g)*${gh.w});height:calc(var(--g)*20);background:url(${ghU}) 0 0/calc(var(--g)*${gh.w}) 100% repeat-x;image-rendering:pixelated;opacity:.32;animation:${K}gh ${(gh.w*.045).toFixed(1)}s linear infinite}
.P-tab{position:absolute;left:0;bottom:27vh;z-index:8;padding:.9vh 5vh .9vh 2.4vh;background:#b7ff00;color:#0f3514;font:700 3.2vh/1.2 'Galmuri11','Noto Sans KR',sans-serif;white-space:nowrap;clip-path:polygon(0 0,calc(100% - 3.6vh) 0,calc(100% - 3.6vh) 33%,calc(100% - 2.4vh) 33%,calc(100% - 2.4vh) 66%,calc(100% - 1.2vh) 66%,calc(100% - 1.2vh) 100%,0 100%);animation:${K}tab .24s steps(6) calc(var(--b) + .3s) both}
.P-hp{position:absolute;z-index:8;right:3.2vh;bottom:32vh;width:4.6vh;height:43.05vh;border:.7vh solid #050304;box-sizing:border-box;background:repeating-linear-gradient(0deg,transparent 0 1.15vh,#050304 1.15vh 1.5vh),linear-gradient(90deg,#fff04a 60%,#ff9a00 60%);box-shadow:0 0 0 .5vh #b7ff00,0 0 0 1vh #0f3514;animation:${K}hpi .2s steps(4) calc(var(--b) + .5s) both}
.P-hc{position:absolute;inset:0;background:#050304;transform-origin:top;animation:${K}hc 1.26s steps(28) calc(var(--b) + .75s) both}
.P-nm{position:absolute;z-index:9;${cell(`min(${(74/A.cw).toFixed(4)}vw,${(20/A.ch).toFixed(4)}vh)`)};left:5vw;top:calc(84vh - var(--k)*10);width:calc(var(--k)*${A.cw});height:calc(var(--k)*${A.ch})}
.P-l{position:absolute;display:block;max-width:none;height:calc(var(--k)*22);margin:0;animation:${K}let .3s steps(6) both}
.P-lw{opacity:0;animation:${K}wh .16s steps(1) both}
.P-fl{position:absolute;inset:0;background:#fff;opacity:0;z-index:20;animation:${K}fl .28s steps(1) var(--b) both}
.P-wn{position:absolute;inset:0;z-index:30;background:#000;animation:${K}off .01s linear ${BOSS_W}s forwards}
.P-wg{position:absolute;inset:0;background:radial-gradient(circle,#14401d,#061208 75%);animation:${K}pls .8s steps(4) infinite alternate}
.P-ws{position:absolute;inset:0;background:repeating-linear-gradient(180deg,rgba(0,0,0,.45) 0 .6vh,transparent .6vh 1.2vh)}
.P-hz{position:absolute;left:0;right:0;height:11.8vh;z-index:2;overflow:hidden;box-sizing:border-box;border:solid #b7ff00;border-width:.9vh 0}
.P-hz i{position:absolute;left:-20vh;right:-20vh;top:0;bottom:0;background:url(${hz}) 0 0/20vh 100%;image-rendering:pixelated;animation:${K}hz 1s linear infinite}
.P-ht{top:14vh;animation:${K}htL .22s steps(5) both,${K}up .2s steps(4) 1.4s forwards}
.P-hb{bottom:14vh;animation:${K}htR .22s steps(5) both,${K}dn .2s steps(4) 1.4s forwards}
.P-hb i{animation-direction:reverse}
.P-wt{position:absolute;z-index:3;left:50%;top:50%;${cell(`min(${(80/wn).toFixed(4)}vw,1.8vh)`)};width:calc(var(--k)*${wn});max-width:none;height:calc(var(--k)*22);transform:translate(-50%,-50%);animation:${K}bk .36s steps(1) .15s infinite both}
.P-bl{position:absolute;left:0;right:0;height:8.5vh;background:#000;z-index:40;transform:scaleY(0);transform-origin:top;animation:${K}bl .4s steps(7) var(--e) both}
@media (max-aspect-ratio:1/1){
.P-intro{--b:${q.mbar}s;--e:${(q.mbar+BOSS_HOLD).toFixed(2)}s}
.P-mark{width:80vw;height:80vw}
.P-pc{display:none}.P-mo{display:block}
.P-full{background-position:${t.mp||'50%'} 50%;animation:${K}bgSlideFull 3.5s cubic-bezier(.22,1,.36,1) ${q.mbg}s forwards}
.P-full::after{animation:${K}bgDarken 1.5s ease ${q.mdk}s forwards}
.P-char{height:113vh;right:${t.mr||'15vw'};animation:${K}charSlideInMobile 2.5s cubic-bezier(.45,.05,.55,.95) ${q.mch}s forwards}
.P-wbar{left:8%;width:50px}
.P-band{height:18vh;top:75%}
.P-gh{--g:1.3vh}
.P-tab{bottom:25vh;font-size:2.3vh}
.P-hp{bottom:28vh;right:2vh;width:3.6vh}
.P-nm{${cell(`min(${(94/M.cw).toFixed(4)}vw,${((M.ch>22?17:15)/M.ch).toFixed(4)}vh)`)};left:calc((100vw - var(--k)*${M.cw})/2);top:calc(84vh - var(--k)*${M.ch>22?18:11});width:calc(var(--k)*${M.cw});height:calc(var(--k)*${M.ch})}
}`;
 const kf=`
@keyframes ${K}bgDarken{to{opacity:.6}}
@keyframes ${K}charSlideInMobile{0%{transform:translate(165vw,-50%)}100%{transform:translate(0,-50%)}}
@keyframes ${K}slideDown{0%{transform:translateY(-100vh)}100%{transform:none}}
@keyframes ${K}bgSlideFull{0%{transform:translateX(-100vw)}100%{transform:none}}
@keyframes ${K}charSlideInPC{0%{transform:translate(${t.d}vw,-50%)}100%{transform:translate(0,-50%)}}
@keyframes ${K}fadeOut{to{opacity:0;visibility:hidden;pointer-events:none}}
@keyframes ${K}shk{0%{transform:none}12%{transform:translate(-1.6vh,1.2vh)}26%{transform:translate(1.4vh,-1vh)}42%{transform:translate(-1vh,-.8vh)}58%{transform:translate(.8vh,.6vh)}76%{transform:translate(-.4vh,.3vh)}88%,100%{transform:none}}
@keyframes ${K}fl{0%{opacity:0}1%{opacity:.95}30%{opacity:.35}60%,100%{opacity:0}}
@keyframes ${K}let{0%{opacity:0;transform:translateY(-14vh)}55%{opacity:1;transform:translateY(1.4vh)}70%{transform:translateY(-.6vh)}85%,100%{opacity:1;transform:none}}
@keyframes ${K}wh{0%{opacity:0}5%{opacity:1}75%,100%{opacity:0}}
@keyframes ${K}off{to{visibility:hidden;opacity:0}}
@keyframes ${K}hc{0%{transform:none}90%,100%{transform:scaleY(0)}}
@keyframes ${K}pls{from{opacity:.25}to{opacity:1}}
@keyframes ${K}hz{to{transform:translateX(-20vh)}}
@keyframes ${K}htL{from{transform:translateX(-120vw)}to{transform:none}}
@keyframes ${K}htR{from{transform:translateX(120vw)}to{transform:none}}
@keyframes ${K}up{to{transform:translateY(-30vh)}}
@keyframes ${K}dn{to{transform:translateY(30vh)}}
@keyframes ${K}bk{0%{opacity:1}62%,100%{opacity:.12}}
@keyframes ${K}band{0%{transform:translateX(-101%)}75%,100%{transform:none}}
@keyframes ${K}gh{from{transform:translate(0,-50%)}to{transform:translate(calc(var(--g)*-${gh.w}),-50%)}}
@keyframes ${K}tab{0%{transform:translateX(-110%)}75%,100%{transform:none}}
@keyframes ${K}hpi{0%{transform:translateX(14vh)}75%,100%{transform:none}}
@keyframes ${K}bl{0%{transform:scaleY(0)}80%,100%{transform:scaleY(1)}}`;
 return src.replace(/\.P-/g,'.bfx-')+src.replace(/\.P-/g,'.x-risu-bfx-')+kf;
}
// 화면 내용: u = 그림 주소 {char,bg,mbg,mark}, sub = 띠 위 문구 (없으면 안 나옴)
function bossHTML(code,name,sub,u){
 const e=dsEsc,W=bfxCells('WARNING');let h='<div class="bfx-intro"><div class="bfx-st">';
 if(BOSS_T[code].p==='B'&&u.mark)h+=`<div class="bfx-mark" style="background-image:url('${e(u.mark)}')"></div>`;
 h+=`<div class="bfx-full bfx-pc" style="background-image:url('${e(u.bg)}')"></div><div class="bfx-full bfx-mo" style="background-image:url('${e(u.mbg||u.bg)}')"></div>`;
 h+=`<div class="bfx-wbar"></div><img src="${e(u.char)}" class="bfx-char" alt=""><div class="bfx-band"><div class="bfx-gh"></div></div>`;
 if(sub)h+=`<div class="bfx-tab">${e(sub)}</div>`;
 h+='<div class="bfx-hp"><div class="bfx-hc"></div>';
 h+='</div>'+bossName(name,false).h+bossName(name,true).h+'</div><div class="bfx-fl"></div>';
 h+=`<div class="bfx-wn"><div class="bfx-wg"></div><div class="bfx-ws"></div><div class="bfx-hz bfx-ht"><i></i></div><div class="bfx-hz bfx-hb"><i></i></div><img class="bfx-wt" alt="" src="${bfxDraw(W.P,W.w,4)}"></div>`;
 for(let i=0;i<12;i++)h+=`<div class="bfx-bl" style="top:${(i*8.34).toFixed(2)}vh"></div>`;
 return h+'</div>';
}
// 그림을 도트로: 세로 rows 칸으로 줄이고 색을 16단계로. 안 되면 원본 그대로
async function bossPx(url,rows){
 try{const im=new Image();im.crossOrigin='anonymous';im.src=url;await im.decode();
  const h=Math.min(rows,im.naturalHeight),w=Math.round(im.naturalWidth*h/im.naturalHeight),c=document.createElement('canvas');c.width=w;c.height=h;
  const g=c.getContext('2d',{willReadFrequently:true});g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';g.drawImage(im,0,0,w,h);
  const D=g.getImageData(0,0,w,h),d=D.data;for(let i=0;i<d.length;i+=4){if(d[i+3]<111){d[i+3]=0;continue}d[i]=Math.round(d[i]/17)*17;d[i+1]=Math.round(d[i+1]/17)*17;d[i+2]=Math.round(d[i+2]/17)*17;d[i+3]=255}
  g.putImageData(D,0,0);const b=await new Promise(r=>c.toBlob(r,'image/png'));if(!b)return url;
  const o=URL.createObjectURL(b);if(await decodeImg(o))return o;URL.revokeObjectURL(o)}catch(e){err('boss px',e)}
 return url}
const BOSS_ROWS={char:396,bg:360,mbg:420,mark:150};

/* ---------- 보스 연출 v2: 플러그인 화면 안에서 재생 (렉 해결) ----------
   봇 에셋을 플러그인이 직접 읽어서(getCharacter → readImage) 플러그인 전용 화면에 그림.
   채팅 화면(무거운 메인 화면)과 분리되고, 이미지를 미리 다 풀어 둔 뒤 시작해서 중간에 끊기지 않음.
   BGM: 보스 표에 bgm 파일 이름이 있으면 같이 재생하고, 끝날 때 서서히 줄임. */
const assetCache=new Map();let charAssets=null,charAssetsAt=0;
async function assetList(){
 if(charAssets&&Date.now()-charAssetsAt<60000)return charAssets;
 const c=await host.getCharacter();charAssets=(c&&c.additionalAssets)||[];charAssetsAt=Date.now();return charAssets;
}
const MIME={png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp',gif:'image/gif',mp3:'audio/mpeg',ogg:'audio/ogg',wav:'audio/wav',m4a:'audio/mp4',aac:'audio/aac',webm:'audio/webm'};
async function assetURL(name){
 if(!name)return '';if(assetCache.has(name))return assetCache.get(name);
 const want=name.toLowerCase(),bare=want.replace(/\.[a-z0-9]+$/,'');
 const list=await assetList();
 const e=list.find(x=>{const n=String(x[0]||'').toLowerCase(),ext=String(x[2]||'').toLowerCase();return n===want||n+'.'+ext===want||n===bare||n.replace(/\.[a-z0-9]+$/,'')===bare});
 if(!e)return '';
 const data=await host.readImage(e[1]);if(!data)return '';
 const ext=(String(e[2]||'')||(name.match(/\.([a-z0-9]+)$/i)||[])[1]||'png').toLowerCase();
 const url=URL.createObjectURL(new Blob([data],{type:MIME[ext]||'application/octet-stream'}));
 assetCache.set(name,url);return url;
}
async function decodeImg(url){if(!url)return false;const im=new Image();im.src=url;try{await im.decode();return true}catch{return false}}
const ghBoss=n=>GH_BASE&&n?ghv(GH_BASE+'boss/'+n.replace(/\.[a-z0-9]+$/i,'')+'.'+IMG_EXT):'';
/* ---------- BGM ----------
   1) 플러그인 화면에서 재생 (깃허브 → 봇 에셋 순서, 서서히 커지고 줄어듦)
   2) 브라우저가 플러그인 화면의 자동 재생을 막으면, 채팅 화면에 숨긴 오디오로 재생 (크기 조절은 안 됨) */
let bgmNow=null;
function fadeTo(au,to,ms,then){const from=au.volume,t0=performance.now();let fin=false;const end=()=>{if(fin)return;fin=true;clearInterval(iv);try{au.volume=to}catch{}if(then)then()};
 const iv=setInterval(()=>{const k=Math.min(1,(performance.now()-t0)/ms);try{au.volume=from+(to-from)*k}catch{}if(k>=1)end()},40);setTimeout(end,ms+150)}
async function bgmStart(kind,mainUrl,name){
 await bgmStop();
 const cur={kind};bgmNow=cur;
 const file=name||BGM_FILES[kind],loop=kind==='destiny';
 const gh=GH_BASE&&file?ghv(GH_BASE+'bgm/'+file+'.'+BGM_EXT):'';
 let blocked=false;
 for(const get of [async()=>gh,async()=>assetURL(file).catch(()=>'')]){
  const u=await get();if(!u)continue;
  try{const au=new Audio(u);au.loop=loop;au.volume=0;await au.play();if(bgmNow!==cur){au.pause();return}cur.au=au;fadeTo(au,BGM_VOL,900);return}
  catch(e){if(e&&e.name==='NotAllowedError'){blocked=true;break}}
 }
 const srcs=[gh,mainUrl].filter(Boolean);
 if(!srcs.length||!doc||bgmNow!==cur)return;
 try{
  const body=await doc.querySelector('body');const r=await doc.createElement('div');await r.setClassName('dfx-bgm');
  await r.setInnerHTML('<audio autoplay'+(loop?' loop':'')+' preload="auto">'+srcs.map(u=>'<source src="'+dsEsc(u)+'">').join('')+'</audio>');
  await body.appendChild(r);release(body);
  if(bgmNow!==cur){try{await r.remove()}catch{}release(r);return}
  cur.el=r;if(blocked)diag.errors.push('bgm: 플러그인 화면 자동재생 막힘 → 채팅 화면에서 재생');
 }catch(e){err('bgm',e)}
}
async function bgmStop(){
 const cur=bgmNow;bgmNow=null;if(!cur)return;
 if(cur.au){const a=cur.au;fadeTo(a,0,800,()=>{try{a.pause();a.currentTime=0;a.removeAttribute('src');a.load()}catch{}})}
 if(cur.el){try{await cur.el.remove()}catch{}release(cur.el)}
}
async function bossPlayLocal(code,name,f,sub){
 if(!BOSS_T[code]||playing)return false;
 playing=true;
 // 이미지 주소: 깃허브 → 안 되면 봇 에셋. 다 풀어 둔 뒤 시작 → 움직이는 중에 끊기지 않음
 const u={},px=[];
 try{
  await Promise.all(['char','bg','mbg','mark'].map(async k=>{
   if(!f[k])return;const g=ghBoss(f[k]);
   if(g&&await decodeImg(g)){u[k]=g;return}
   const a=await assetURL(f[k]).catch(()=>'');if(a&&await decodeImg(a))u[k]=a}));
 }catch(e){err('boss asset',e)}
 if(!u.char||!u.bg){playing=false;return false}
 for(const k of Object.keys(u)){const o=await bossPx(u[k],BOSS_ROWS[k]);if(o!==u[k]){px.push(o);u[k]=o}}
 diag.played++;
 const main=await bossAssets().catch(()=>({}));
 try{
  ensureHead();
  const h='<style>'+bossCSS(code,name)+'.bfx-intro{contain:strict}</style>'+bossHTML(code,name,sub,u)+'<div class="skip">건너뛰기 ▶▶</div>';
  document.body.innerHTML=h;
  bgmStart('boss',main.bgm,f.bgm).catch(e=>err('bgm',e));
  let done;const end=new Promise(r=>done=r);
  let t=0;
  setTimeout(()=>document.body.addEventListener('click',()=>{clearTimeout(t);done()},{once:true}),1200);
  await host.showContainer('fullscreen');
  t=setTimeout(done,bossMs(code,innerWidth<=innerHeight));
  await end;
 }catch(e){err('boss local',e)}
 px.forEach(o=>URL.revokeObjectURL(o));
 bgmStop().catch(()=>{});
 document.body.innerHTML='';try{await host.hideContainer()}catch(e){err('close',e)}
 playing=false;return true;
}

/* ---------- 운명 선택 직후: 대사(보라색, 떠올랐다 사라짐) / 지문(누르면 다음) ---------- */
const INTRO=[["q", "\"헤에~ 그걸 골랐구나. 내 생각과는 다른 운명의 길이야.\""], ["n", ["그녀는 턱을 괴고 몸을 앞으로 살짝 기울이며, 당신의 눈을 똑바로 쳐다봅니다. 깊이를 알 수 없는 푸른 눈동자가 기묘하게 반짝입니다."]], ["q", "\"내가 이길지, 그녀가 이길지... 재밌게 지켜보고 있을게.\""], ["n", ["그 순간, 당신은 그녀의 맑은 눈동자 표면에 비친 '자신의 모습'을 보았습니다.\n거기에는 인간이 아닌, 흉측하고 일그러진 초록색 괴물의 얼굴이 비치고 있었습니다.", "경악하여 비명을 지르기도 전에, 발밑의 공간이 무너지며 당신의 몸이 거대한 심연 속으로 빨려들 듯이 뒤로 쓰러집니다."]]];
// 단계: ['q',대사,색(p 보라/g 초록/r 빨강)] 떠올랐다 자동으로 사라짐 · ['n',[지문...]] 누르면 다음 · ['img',이름] 삽화(누르면 다음, 이후 배경으로)
//       ['sfx',효과음] 크게 흔들림 · ['petals'] 붉은 꽃잎 흘러내림 시작 · ['boss',코드] 보스 등장 연출
const userName=(t,u)=>String(t).replace(/\{\{user\}\}/gi,u||'User');
async function scenePlay(steps,opt){
 opt=opt||{};const U=t=>userName(t,opt.user);
 if(playing)return false;playing=true;diag.played++;
 let onTap=null,bossDone=false;
 try{
  ensureHead();
  document.body.innerHTML=`<div class="ix ix-${opt.theme||'violet'}"><div class="ix-bd"></div><div class="ix-smoke"></div><div class="ix-smoke ix-s2"></div><div class="ix-pet"></div><div class="ix-stage"></div><div class="ix-pic"></div><div class="ix-tap">눌러서 계속</div></div>`;
  await host.showContainer('fullscreen');
  let root=document.querySelector('.ix');
  const $=c=>root.querySelector(c);
  // 삽화 미리 받아 두기
  const urls={};
  await Promise.all([...new Set(steps.filter(x=>x[0]==='img'||x[0]==='full'||x[0]==='scroll'||x[0]==='pan'||x[0]==='anim').flatMap(x=>x[0]==='pan'?[x[1],x[2]]:x[0]==='anim'?x[1]:[x[1]]))].map(async n=>{urls[n]=await eventImg(n).catch(()=>'')}));
  let wake=null;onTap=ev=>{if(ev.type==='keydown'&&!/^(Enter| |ArrowRight)$/.test(ev.key))return;if(wake){const w=wake;wake=null;w()}};
  // 건너뛰기 (우측 상단): 남은 장면을 모두 넘김
  let skipped=false;const waiters=new Set();
  const wait=ms=>skipped?Promise.resolve():new Promise(r=>{const f=()=>{clearTimeout(t);waiters.delete(f);r()};const t=setTimeout(f,ms);waiters.add(f)});
  {const sk=document.createElement('button');sk.className='ix-skip';sk.textContent='건너뛰기 ▶▶';
   sk.addEventListener('click',ev=>{ev.stopPropagation();if(skipped)return;skipped=true;sk.remove();[...waiters].forEach(f=>f());if(wake){const w=wake;wake=null;w()}});
   document.body.appendChild(sk)}
  document.addEventListener('click',onTap);document.addEventListener('keydown',onTap);
  const tap=async()=>{if(skipped)return;root.classList.add('ix-wait');await new Promise(r=>{wake=r});root.classList.remove('ix-wait')};
  await wait(700);
  for(let si=0;si<steps.length;si++){if(skipped)break;const st=steps[si];
   const k=st[0],v=st[1];
   if(k==='q'){
    const ms=3400+v.length*55;
    $('.ix-stage').innerHTML=`<p class="ix-q ix-q-${st[2]||'p'}" style="animation-duration:${ms}ms">${st[2]==='rs'?`<span class="ix-shk">${esc(U(v))}</span>`:esc(U(v))}</p>`;
    await wait(ms+250);
   }else if(k==='n'){
    $('.ix-stage').innerHTML='<div class="ix-n">'+v.map((p,i)=>`<p style="animation-delay:${(i*.9).toFixed(1)}s">${esc(U(p)).replace(/\*\*([^*\n]+)\*\*/g,'<b>$1</b>').replace(/\*([^*\n]+)\*/g,'<i>$1</i>').replace(/\n/g,'<br>')}</p>`).join('')+'</div>';
    await wait(900+(v.length-1)*900);
    await tap();
    const n=$('.ix-stage').firstChild;if(n)n.classList.add('ix-out');
    await wait(650);$('.ix-stage').innerHTML='';
   }else if(k==='img'){
    const u=urls[v];if(!u)continue;root.classList.remove('ix-black');
    $('.ix-pic').innerHTML=`<img src="${dsEsc(u)}" alt="">`;$('.ix-pic').classList.add('ix-on');
    await wait(1100);await tap();
    $('.ix-bd').style.backgroundImage=`url("${u.replace(/"/g,'%22')}")`;$('.ix-bd').classList.add('ix-on');
    $('.ix-pic').classList.remove('ix-on');await wait(700);$('.ix-pic').innerHTML='';
   }else if(k==='anim'){
    // 이어지는 그림: 첫 장 → 다음 장들을 차례로 겹쳐 바꿈 (0.45초씩) → 마지막 장에서 누르면 넘어감
    const us=v.map(n=>urls[n]).filter(Boolean);if(!us.length)continue;root.classList.remove('ix-black');
    $('.ix-pic').innerHTML=`<div class="ix-anim"><img src="${dsEsc(us[0])}" alt=""><img class="ix-anim-t" alt=""></div>`;$('.ix-pic').classList.add('ix-on');
    await wait(1000);const b=$('.ix-anim img'),t=$('.ix-anim-t');
    for(let i=1;i<us.length;i++){t.style.transition='none';t.style.opacity=0;t.src=us[i];await wait(40);t.style.transition='opacity .45s';t.style.opacity=1;await wait(480);b.src=us[i]}
    await wait(800);await tap();
    $('.ix-bd').style.backgroundImage=`url("${us[us.length-1].replace(/"/g,'%22')}")`;$('.ix-bd').classList.add('ix-on');
    $('.ix-pic').classList.remove('ix-on');await wait(700);$('.ix-pic').innerHTML='';
   }else if(k==='full'){
    // 화면 전체를 덮는 삽화 (클라이맥스) — 누르면 살짝 어두워진 채 뒤에 남음
    const u=urls[v];if(!u)continue;
    const f=document.createElement('div');f.className='ix-full';f.style.backgroundImage=`url("${u.replace(/"/g,'%22')}")`;
    root.insertBefore(f,$('.ix-stage'));await wait(60);f.classList.add('ix-on');
    await wait(1600);await tap();if(si<steps.length-1){f.classList.add('ix-dim');await wait(600)}
   }else if(k==='sfx'){
    $('.ix-stage').innerHTML=`<p class="ix-sfx">${esc(v)}</p>`;root.classList.add('ix-shake');
    await wait(1800);root.classList.remove('ix-shake');$('.ix-stage').innerHTML='';
   }else if(k==='petals'){
    let h='';for(let i=0;i<54;i++){const f=i%4===0,sz=f?(20+Math.random()*16):(9+Math.random()*13);
     h+=`<i class="${f?'ix-pf':''}" style="--l:${(Math.random()*104-2).toFixed(1)}%;--s:${sz.toFixed(0)}px;--d:${(f?5.5:7)+Math.random()*6}s;--dl:${(Math.random()*7).toFixed(2)}s;--x:${(Math.random()*16-8).toFixed(1)}vw;--r:${Math.random()<.5?-1:1}"></i>`}
    $('.ix-pet').innerHTML=h;$('.ix-pet').classList.add('ix-on');
   }else if(k==='boss'){
    const bo=opt.boss;if(!bo||!bo.f||bossDone)continue;
    // 보스 연출이 같은 화면을 쓰므로 잠깐 떼어 두었다가 다시 붙임
    const keep=root;keep.remove();playing=false;
    let okb=false;try{okb=await bossPlayLocal(bo.code,bo.name,bo.f,bo.sub);if(!okb)okb=await bossPlay(bo.code,bo.name,bo.sub)}catch(e){err('boss',e)}
    bossDone=true;playing=true;
    document.body.innerHTML='';document.body.appendChild(keep);root=keep;
    await host.showContainer('fullscreen');await wait(500);
   }else if(k==='fx'){
    const kind=opt.variant;if(kind!=='reborn'&&kind!=='corrupt')continue;
    const keep=root;keep.remove();playing=false;
    try{await play(kind,opt.who||'루카',kind==='reborn'?'마족 전생':'타락',kind==='reborn'?'60c890':'c490e8')}catch(e){err('fx',e)}
    playing=true;ensureHead();document.body.innerHTML='';document.body.appendChild(keep);root=keep;
    await host.showContainer('fullscreen');await wait(400);
   }else if(k==='sys'){
    // 시스템 창: ['sys', 제목, [줄...]] → 누르면 다음
    $('.ix-stage').innerHTML=`<div class="ix-sys"><b>${esc(U(v))}</b>${(st[2]||[]).map(l=>`<p>${esc(U(l))}</p>`).join('')}</div>`;
    await wait(1200);await tap();
    const n=$('.ix-stage').firstChild;if(n)n.classList.add('ix-out');await wait(650);$('.ix-stage').innerHTML='';
   }else if(k==='tbc'){
    // To be continue: 붉게 흔들리며 떠오름 → 잠시 머묾 → 4초 동안 천천히 사라짐
    root.classList.add('ix-black');$('.ix-bd').classList.remove('ix-on');
    $('.ix-stage').innerHTML=`<p class="ix-tbc">${esc(v)}</p>`;
    await wait(2600);const t=$('.ix-stage').firstChild;if(t)t.classList.add('ix-tbc-out');
    await wait(4100);$('.ix-stage').innerHTML='';
   }else if(k==='sysfail'){
    const f=document.createElement('div');f.className='sfl ix-sfl';
    f.innerHTML='<div class="sfl-scan"></div><div class="sfl-box"><div class="sfl-t" data-t="SYSTEM : FAILED">SYSTEM : FAILED</div><div class="sfl-s">[ ERROR ]</div></div>';
    root.appendChild(f);await wait(3600);f.classList.add('ix-sfl-out');await wait(500);f.remove();
   }else if(k==='pan'){
    // 세로 그림: 화면을 꽉 채워(모바일은 양옆이 조금 잘림) 아래→위로 올라가 얼굴(맨 위)에서 멈춤
    // → 글(있으면, 누르면 넘어감) → 두 번째 그림으로 번뜩 → 2초 → 끝
    const u1=urls[v],u2=urls[st[2]],paras=st[3]||[];if(!u1)continue;
    const pn=document.createElement('div');pn.className='ix-pan';
    const a=new Image(),b=new Image();a.src=u1;if(u2)b.src=u2;b.className='ix-pan-b';
    pn.appendChild(a);if(u2)pn.appendChild(b);
    const dk=document.createElement('i');dk.className='ix-pan-dk';pn.appendChild(dk);
    const fl=document.createElement('i');fl.className='ix-flash';pn.appendChild(fl);
    root.appendChild(pn);
    await new Promise(r=>{if(a.naturalHeight)r();else{a.onload=r;a.onerror=r}});
    const iw=a.naturalWidth||832,ih=a.naturalHeight||1216;
    const sc=Math.max(innerWidth/iw,innerHeight*1.3/ih);
    const w=iw*sc,h=ih*sc,dist=Math.max(0,h-innerHeight),top0=-dist;
    const eyeY=ih*.29*sc,topEnd=Math.min(0,Math.max(-dist,innerHeight*.42-eyeY));// 멈출 곳: 눈이 화면 42% 높이
    for(const im of [a,b]){im.style.width=w+'px';im.style.top=top0+'px'}
    fl.style.setProperty('--fy',Math.min(90,(topEnd+eyeY)/innerHeight*100).toFixed(1)+'%');// 눈 높이에서 번뜩
    await wait(60);pn.classList.add('ix-on');await wait(1200);
    const run=topEnd-top0;
    if(run>0){const dur=Math.max(4000,run*4.5),t0=performance.now();
     await new Promise(r=>{function f(t){const p=Math.min(1,(t-t0)/dur),e=1-Math.pow(1-p,3);
      const y=(top0+run*e)+'px';a.style.top=y;b.style.top=y;if(p<1)requestAnimationFrame(f);else r()}requestAnimationFrame(f)})}
    else await wait(1500);
    await wait(700);
    if(paras.length){
     root.classList.add('ix-pantxt');pn.classList.add('ix-pan-dark');
     $('.ix-stage').innerHTML='<div class="ix-n">'+paras.map((p,i)=>`<p style="animation-delay:${(i*.9).toFixed(1)}s">${esc(U(p))}</p>`).join('')+'</div>';
     await wait(900+(paras.length-1)*900);await tap();
     const n=$('.ix-stage').firstChild;if(n)n.classList.add('ix-out');await wait(650);$('.ix-stage').innerHTML='';
     pn.classList.remove('ix-pan-dark');root.classList.remove('ix-pantxt');await wait(500);
    }
    if(u2){pn.classList.add('ix-pan-2');root.classList.add('ix-shake');await wait(500);root.classList.remove('ix-shake')}
    await wait(2000);
    // 뒤에 장면이 더 있으면: 바뀐 그림을 배경으로 남기고 덮개를 걷음 (마지막 장면이면 예전처럼 그대로)
    if(si<steps.length-1){const ub=u2||u1;$('.ix-bd').style.backgroundImage=`url("${ub.replace(/"/g,'%22')}")`;$('.ix-bd').classList.add('ix-on');
     pn.style.transition='opacity .7s';pn.style.opacity='0';await wait(750);pn.remove()}
   }else if(k==='scroll'){
    // 웹툰 스크롤: 세로로 긴 이미지를 위→아래로 천천히 스크롤
    const u=urls[v];if(!u)continue;
    root.classList.add('ix-black');$('.ix-bd').classList.remove('ix-on');$('.ix-bd').style.backgroundImage='';
    const sc=document.createElement('div');sc.className='ix-scroll';
    const im=new Image();im.src=u;
    sc.appendChild(im);root.insertBefore(sc,$('.ix-stage'));
    await wait(100);
    // 이미지 로드 후 높이 계산
    await new Promise(r=>{if(im.naturalHeight)r();else{im.onload=r;im.onerror=r}});
    const ih=im.naturalHeight||4352,iw=im.naturalWidth||896;
    const vw=Math.min(innerWidth,896),scale=vw/iw,realH=ih*scale;
    const viewH=innerHeight;
    im.style.width=vw+'px';im.style.top='0px';
    sc.classList.add('ix-on');
    await wait(1200);
    // 스크롤 애니메이션: 위에서 아래로
    const scrollDist=Math.max(0,realH-viewH);
    const duration=Math.max(6000,scrollDist*4.5);// 느리고 자연스럽게
    const start=performance.now();
    await new Promise(r=>{
     function frame(t){
      const p=Math.min(1,(t-start)/duration);
      const ease=p<0.5?2*p*p:(1-Math.pow(-2*p+2,2)/2);// easeInOutQuad
      im.style.top=(-scrollDist*ease)+'px';
      if(p<1)requestAnimationFrame(frame);else r()
     }
     requestAnimationFrame(frame);
    });
    await wait(1500);// 끝에서 잠시 머무름
    sc.classList.remove('ix-on');
    await wait(1200);sc.remove();
   }
  }
  $('.ix-stage').innerHTML='';root.classList.add('ix-fall');
  await wait(1900);
 }catch(e){err('scene',e)}
 if(onTap){document.removeEventListener('click',onTap);document.removeEventListener('keydown',onTap)}
 document.body.innerHTML='';try{await host.hideContainer()}catch(e){err('close',e)}
 playing=false;
 return bossDone;
}
const INTRO_OUTER=[["n",["아무것도 보이지 않는다.","칠흑같은 어둠 속...","양의 울음소리만이 메아리 친다."]],
 ["q","\"잘왔단다 사랑하는 아가\"","rs"],
 ["n",["당신은 누군가가 자신을 껴안아 주는듯한 느낌이 들었다.","아무런 생각도 들지 않는다. 당신은 그저 어머니의 품속에서 심연으로 빨려들어갔다."]]];
const introPlay=id=>id==='outer'?(()=>{try{if(GH_BASE){const au=new Audio(ghv(GH_BASE+'sfx/bleat.mp3'));au.volume=.7;setTimeout(()=>au.play().catch(()=>{}),1600)}}catch{}return scenePlay(INTRO_OUTER,{theme:'blood'})})():scenePlay(INTRO,{theme:'violet'});
// 이야기 재생: 책(text) → 화면 글자 연출(tail/scene) → 보스 (연출 안에서 이미 나왔으면 생략)
// 책장에서 연 이야기: 펼침 연출 → (책이면 덮개 없이) 이야기
async function shelfStory(id,cat,user,variant){
 const st=STORIES[id];if(!st)return;
 if(cat){await shelfIntro(cat,st.title);if(st.text)autoOpen=true}
 try{await storyPlay(id,null,user,variant)}finally{autoOpen=false}
}
async function storyPlay(id,boss,user,variant,who){
 const st=STORIES[id];if(!st)return;
 if(st.text)await bookPlay(id);
 let sc=st.scene||st.tail;let used=false;
 if(st.open){const o=st.open[variant]||st.open.corrupt;const c=sc.map(x=>x.slice());c[0]=['n',[o.lead,...c[0][1]]];sc=o.steps.concat(c)}
 if(sc)used=await scenePlay(sc,{theme:st.theme,boss,user,variant,who});
 if(boss&&boss.f&&!used){if(!await bossPlayLocal(boss.code,boss.name,boss.f,boss.sub))await bossPlay(boss.code,boss.name,boss.sub)}
}

/* ---------- 이야기책: 정해진 이벤트를 책처럼 보여 줌 ----------
   글은 아래 STORIES 원문 그대로. [img|이름.png] = 바로 앞 글의 삽화, *** = 장면 전환.
   삽화는 깃허브 event/ 폴더(webp) → 없으면 같은 이름의 봇 에셋.
   PC: 왼쪽 삽화 · 오른쪽 글 / 모바일: 삽화 한 장 → 글 한 장 */
/* kind: 'main' = 메인 책장(도착 시 자동) / 'back' = 뒷면책장(답변 아래 "펼쳐보기"로만, 보라색) */
const STORIES={
 ariel1:{title:"하늘의 균열",kind:'main',theme:'rose',scene:[["n", ["바람 한 점 없이 묵직하게 가라앉은 한낮의 숲."]], ["n", ["고블린 둥지 외곽의 수풀 사이로, 조잡한 가죽 조끼에 뼈 장식을 단 고블린 정찰병 하나가 몽둥이를 짚은 채 조심스레 발걸음을 옮기고 있었습니다. 나뭇잎 사이로 내리쬐는 햇살 속에서 주변의 냄새를 킁킁거리며 흔적을 찾던 녀석의 시야에, 문득 바닥 풀잎 사이에서 이질적인 무언가가 번쩍였습니다."]], ["n", ["낙엽 더미 위에 떨어진 그것은, 손바닥만 한 **투명한 유리 조각**처럼 보였습니다."]], ["n", ["하지만 단순한 깨진 병 조각 따위가 아니었습니다. 흙먼지가 묻어 있어야 할 표면 위로 비치는 것은, 땅바닥이 아니라 마치 맑은 대낮의 푸른 하늘과 흰 구름 그 자체였습니다. 마치 하늘의 표면 한 조각을 날카롭게 떼어내어 바닥에 떨어뜨려 놓은 듯한, 기괴하고 신비로운 파편."]], ["n", ["*\"끼륵…?\"*"]], ["n", ["고블린 정찰병이 고개를 갸웃거리며 조심스레 손을 뻗어 그 파편을 주워 들려던 바로 그 순간—"]], ["img", "R001.ARIEL.1.webp"], ["n", ["**챙—! 쩌저적!**"]], ["n", ["머리 위 아득한 상공에서, 거대한 유리창이 깨져나가는 듯한 날카롭고 웅장한 파열음이 숲 전체를 뒤흔들었습니다."]], ["n", ["고블린이 화들짝 놀라 고개를 치켜들었습니다. 눈앞에 펼쳐진 것은 믿을 수 없는 광경이었습니다. 구름 한 점 없이 푸르기만 하던 하늘 한가운데에, 마치 투명한 얼음판에 도끼질이라도 가한 것처럼 거대한 거미줄 모양의 균열이 쩍쩍 갈라져 나가고 있었습니다."]], ["n", ["**파아아앙—!**"]], ["n", ["마침내 한계에 달한 하늘의 껍질이 산산조각 나며 사방으로 찬란한 빛의 파편들을 흩뿌렸습니다.\n깨어진 차원의 틈새 너머, 필멸자들의 시야에는 결코 닿지 않던 천상의 백색 회랑과 황금빛 궁전의 실루엣이 눈이 멀 듯한 성광(聖光)과 함께 모습을 드러냅니다. 그리고 그 눈부신 빛의 장막을 가르며 지상으로 강림하는 거대한 날갯짓들의 소리."]], ["n", ["순백의 로브와 눈부신 황금빛 흉갑을 두른 수십, 수백의 천사들이 일제히 순백의 날개를 펼치며 하늘을 메우기 시작했습니다. 지상에 단 한 번도 존재한 적 없는 조각상 같은 완벽한 미모, 그러나 그 아름다운 얼굴들 위에는 지상의 미천한 벌레들을 내려다보는 지독한 오만과 경멸이 서려 있었습니다."]], ["img", "R001.ARIEL.2.webp"], ["n", ["그리고 그 군세의 최정점, 천상의 빛을 등지고 나른하게 허공에 떠 있는 한 존재."]], ["n", ["허리까지 물결치는 눈부신 바다색 푸른 머리칼, 자비로운 성녀처럼 감미롭게 휘어진 입술, 그리고 풍만한 육체를 아슬아슬하게 감싼 순백의 비단 드레스. 등 뒤로 거대한 순백의 날개를 펼친 채 머리 위로 교차하는 십자 별빛의 헤일로를 띄운 여인— 4대 대천사이자 자칭 지식과 자비의 대천사, **아리엘**이었습니다."]], ["n", ["그녀는 양팔에 백조의 형상을 딴 황금빛 하프, 창세의 신기 **'여신의 자비'**를 우아하게 안아 든 채, 지상의 축축한 숲과 그 안쪽에 웅크린 고블린 둥지를 향해 나직이 눈길을 내리깔았습니다."]], ["q", "\"어머나… 저런 더럽고 추악한 벌레들이 대지를 기어 다니며 신성한 섭리를 어지럽히고 있었군요.\"", "w"], ["n", ["아리엘이 하프의 황금빛 현을 가볍게 튕기자, 청아하면서도 대기를 무겁게 짓누르는 공명음이 숲 전체로 퍼져 나갔습니다. 그녀의 입가에는 티 없이 맑고 우아한, 그러나 뼛속까지 시릴 정도로 잔혹한 미소가 걸려 있었습니다."]], ["q", "\"여신님의 뜻을 거스르는 사악한 변종(Irregular)이 숨어 있는 둥지라 들었사온데… 후후, 어디 이 자비로운 아리엘 앞에서 얼마나 버틸 수 있을지, 재롱을 한번 감상해 보도록 하지요.\"", "w"], ["n", ["그녀의 나긋나긋한 손짓 하나에, 공중을 메우고 있던 순백의 천사 기동조들이 일제히 손에 쥔 황금빛 활과 창을 겨누며 지상을 향해 음속의 속도로 낙하하기 시작했습니다."]], ["n", ["마침내, 천상이 보낸 첫 번째 심판의 서막이 열리는 순간이었습니다."]]]},
 iona:{title:"이오나 탄생",kind:'main',theme:'green',scene:[["img", "R001.EVENT.1.webp"], ["img", "R001.EVENT.2.webp"], ["img", "R001.EVENT.3.webp"], ["img", "R001.EVENT.4.webp"], ["img", "R001.EVENT.5.webp"], ["img", "R001.EVENT.6.webp"], ["img", "R001.EVENT.7.webp"]]},
 luxor:{title:"다가오는 위기",kind:'main',theme:'blood',scene:[["n", ["검붉은 번개가 암흑 대륙의 낮은 창공을 갈기갈기 찢어발겼다.", "우르릉거리는 천둥소리가 채 가시기도 전에 또 다른 핏빛 섬광이 먹구름의 아가리를 비집고 터져 나와, 기괴하게 솟구친 마왕성의 검은 첨탑들을 시뻘겋게 물들였다. 한 줄기 햇빛조차 온전히 내려앉지 못하는 저주받은 대지 위에서, 오직 성채 한복판에 뚫린 거대한 아치형 창문들만이 깨어난 마수의 충혈된 눈알처럼 불길한 선홍빛을 토해 내고 있었다."]], ["n", ["성벽 바깥에서 몰아치는 유황 섞인 비바람 소리도 두껍게 쌓아 올린 흑요석 내벽까지는 뚫고 들어오지 못했다. 어둡고 서늘한 성 내부의 대회랑을 채우는 것은 양옆 기둥마다 늘어선 황금 화로의 타닥거리는 불꽃 소리와, 거울처럼 매끄럽게 닦인 자수정빛 대리석 바닥을 일정하게 내리찍는 날카로운 구두굽 소리뿐이었다."]], ["n", ["또각. 또각.", "한 치의 흐트러짐도, 망설임도 없는 보폭이 적막한 복도를 길게 울렸다."]], ["img", "R012.EVENT.0.webp"], ["n", ["화로의 일렁이는 불빛을 받아 가장 먼저 번쩍인 것은 가느다란 금빛 끈으로 발목을 감싼 황금색 하이힐이었다. 뾰족한 뒷굽이 대리석을 찍을 때마다 탄력 있게 뻗은 구릿빛 종아리와 허벅지를 가로지르는 검은 가죽 밴드가 푸른 비단 자락 사이로 아찔하게 드러났다. 몸에 빈틈없이 밀착된 반투명한 칠흑색 보디수트는 터질 듯이 부풀어 오른 풍만한 가슴선과 한 손에 잡힐 듯 잘록한 허리, 유려하게 벌어진 골반의 곡선을 가리기는커녕 오히려 보란 듯이 당당하게 과시하고 있었다.", "이마 위에서 똬리를 튼 황금 코브라 장식과 청록색 보석이 박힌 자칼 귀 모양의 왕관 아래로, 허리 너머까지 곧게 뻗은 흑발 안쪽의 푸른 머리카락이 신비로운 인광을 흘렸다. 양쪽 귓불에서 흔들리는 황금 앙크 귀걸이 사이로 드러난 고혹적인 얼굴에는 숨길 생각조차 없는 짜증이 짙게 서려 있었다. 붉은 흰자위 한가운데 박힌 금빛 동공이 차갑게 가늘어졌다."]], ["n", ["마왕군 사천왕 중 한 명이자, 수천 년 전 대륙을 발밑에 꿇렸던 고대 왕국의 지배자, 네페루 카 아누비스트."]], ["n", ["하얀 붕대를 칭칭 감은 왼팔 끝의 황금 발톱 장갑이 허공을 긁듯 까딱거렸고, 고대 과학의 정수로 빚어낸 오른팔의 황금 기계 의수 관절에서는 푸른 에너지 코어가 불쾌한 기색을 대변하듯 낮게 웅웅거렸다. 한창 고대 병기 설계도를 점검하던 처소에서 밑도 끝도 없는 소집령 하나로 불려 나온 참이었다."]], ["q", "\"바쁜 사람을 오라가라 하다니, 요즘 것들은 예절이라곤 찾아볼 수 없군.\"", "y"], ["n", ["나지막이 씹어 뱉은 목소리가 차가운 회랑의 공기를 날카롭게 베었다."]], ["n", ["스카우트라는 번거로운 형식을 빌려 이 오합지졸 마왕군에 발을 들인 뒤로 단 하루도 심기가 편한 날이 없었다. 피비린내와 녹슨 쇠 냄새만 진동하는 이 음침한 성채도, 법도와 격식이라곤 눈을 씻고 찾아봐도 없는 야만적인 마족 놈들의 작태도 모조리 역겨웠다. 감히 왕 중의 왕인 짐을 졸개 부리듯 호출하다니, 옛 왕국의 추상같던 시절이었다면 전령의 혀부터 뽑아 모래 구덩이에 산 채로 파묻었을 불경이었다."]], ["n", ["회랑 끝자락, 천장까지 까마득하게 치솟은 대전의 육중한 양개문 앞을 지키고 서 있던 마왕군 근위병들이 구두 소리를 듣자마자 기겁하며 허리를 아흔 도로 꺾었다."]], ["q", "\"아, 아누비스트 님...!\"", "w"], ["q", "\"도착하셨습니까! 지, 지금 당장 문을 열겠습니다!\"", "w"], ["n", ["철제 투구 너머로 안색이 하얗게 질린 병사들이 비명처럼 복창하며 온몸으로 문고리를 밀어젖혔다. 힘으로 찍어 누르는 다른 사천왕들 앞에서도 사시나무 떨듯 구는 놈들이라지만, 감히 시선조차 맞추지 못한 채 이마를 무릎까지 처박는 꼴을 보자니 한심하기 짝이 없었다. 네페루 카는 고개 숙인 졸개들에게 눈길 한 번 던지지 않고, 끼이익 묵직한 마찰음을 내며 벌어지는 문틈 사이로 성큼 발을 들였다."]], ["n", ["대전 안쪽의 공기는 복도보다 한층 더 탁하고 무겁게 가라앉아 있었다.", "핏빛 융단이 길게 깔린 넓디넓은 홀 양옆으로 중무장한 고위 마족들과 군단 장교들이 숨소리조차 죽인 채 줄지어 서 있었다. 그리고 그 서슬 퍼런 침묵의 끝, 자신들보다 한참이나 높은 검은 대리석 계단 꼭대기에 그 녀석이 자리하고 있었다."]], ["n", ["암흑 대륙의 모든 마족을 통합했다는 현대의 지배자. 인간과 엘프들이 이름만 듣고도 치를 떤다는 마왕, 발렌티아 데스모데우스."]], ["n", ["네페루 카는 계단 맨 아래에 딱 멈춰 서서 턱을 비스듬히 치켜들고 위쪽을 올려다보았다.", "거창한 악명이 무색할 만큼, 자기 몸집보다 두 배는 커 보이는 거대한 진홍빛 옥좌 한가운데 파묻히듯 앉아 있는 것은 첫눈에 보면 영락없이 여자로 착각할 만한 가냘픈 외형의 소년이었다. 핏기라곤 없는 눈처럼 새하얀 피부 위로 붉은 안감이 비치는 긴 흑발이 흘러내리고, 머리 양옆으로 굽이진 검은 산양 뿔 위에는 날카로운 가시 왕관이 위태롭게 얹혀 있었다. 등 뒤로 펼쳐진 네 장의 붉은 박쥐 날개와 검은 모피를 덧댄 호화로운 제복만 아니었다면, 어디 귀족 가문 온실 구석에서 약 사발이나 들이켜고 있을 법한 병약한 계집아이 꼴이었다."]], ["n", ["심지어 그 마왕이라는 작자는 사천왕을 불러 모아 놓고도 다리를 느슨하게 꼬고 앉아, 한 손으로 턱을 괸 채 꾸벅꾸벅 졸고 있었다. 짙은 그늘이 내려앉은 눈꺼풀이 파르르 떨릴 때마다 나른하고 얕은 숨소리가 새어 나왔다."]], ["img", "R012.EVENT.1.webp"], ["n", ["그 우스꽝스러운 옥좌 바로 오른편을 지키고 선 여자의 기색은 정반대였다.", "터질 듯한 가슴 밑선과 옆구리, 허벅지 바깥쪽이 대담하게 파인 칠흑색 홀터넥 보디수트 위로 은빛 사슬을 주렁주렁 감은 장신의 마족 여인. 머리 양옆으로 솟구친 거대한 악마의 뿔과 등 뒤의 자홍색 날개, 그리고 차가운 은테 안경 너머로 번뜩이는 찢어진 적안이 계단 아래의 네페루 카를 매섭게 쏘아보았다. 마왕의 비서이자 사천왕의 필두, 유스티나 데스모데우스였다."]], ["n", ["네페루 카가 무릎을 꿇기는커녕 고개조차 까딱하지 않은 채 불량하게 짝다리를 짚자, 서류철을 받쳐 들고 있던 유스티나의 미간이 사납게 구겨졌다."]], ["q", "\"쯧.\"", "r"], ["n", ["유스티나가 가볍게 혀를 찼다."]], ["n", ["단 한 음절의 짧은 파열음이었다. 마력을 터뜨린 것도, 주먹을 쥔 것도 아니었다. 그러나 그 서늘한 혀 차는 소리가 대전의 높은 천장을 타고 메아리치는 순간, 홀 양옆에 도열해 있던 마족 장교들의 어깨가 일제히 전기라도 통한 듯 움찔거렸다. 누군가는 어금니가 으스러져라 입을 악물었고, 뒷줄의 하급 마족 몇은 본능적인 공포에 질려 다리가 풀릴 듯 부들부들 몸을 떨었다. 맨주먹 하나로 암흑 대륙의 쟁쟁한 강자들을 모조리 피떡으로 짓이겨 동생을 옥좌에 앉힌 괴물의 살기였다."]], ["n", ["오직 네페루 카만이 그 살벌한 위압감을 코웃음으로 흘려 넘기며 황금 의수의 손가락을 까딱였다."]], ["q", "\"마왕님이 네 녀석의 편의를 봐주신다고 하여 기고만장하지 마라, 네페루 카.\"", "r"], ["n", ["유스티나가 은테 안경 너머로 시뻘건 안광을 번뜩이며 낮게 으르렁거렸다. 다른 사천왕 놈들이 어전에서 저 따위 태도를 보였다면 진작에 머리통을 대리석 바닥에 처박고 성한 갈비뼈 개수를 세어 보게 만들었을 터였다. 주먹으로 굴복시킨 부하가 아니라 군단 지휘력과 고대 과학 지식을 높이 사 스카우트해 온 객장이라는 사정만 아니었어도, 저 뻣뻣하게 솟은 자칼 귀는 벌써 반으로 접히고도 남았다."]], ["n", ["네페루 카 역시 눈썹 하나 까딱하지 않고 금빛 눈동자를 가늘게 좁혀 유스티나를 마주 노려보았다.", "계단 위와 아래를 사이에 두고 고대 여왕의 오만한 마기와 사천왕 필두의 폭력적인 투기가 무형의 칼날처럼 정면에서 맞부딪쳤다. 황금 화로의 불길들이 보이지 않는 압력에 짓눌려 일제히 옆으로 눕고, 숨이 턱 끝까지 막힌 마족 병사들의 투구 속에서 거친 헐떡임이 비집고 나왔다."]], ["n", ["*내 고귀한 옥체에 네년 따위의 천박한 주먹 먼지가 묻게 둘 줄 아느냐. 힘자랑밖에 모르는 무식한 암캐 같으니.*"]], ["n", ["팽팽하게 당겨진 기싸움 끝에, 먼저 눈을 감은 것은 유스티나였다."]], ["n", ["그녀는 코끝으로 짧고 가벼운 한숨을 내쉰 뒤, 검은 가죽 서류철 위에 끼워 두었던 양피지 명령서를 집어 들었다. 여기서 당장 대전을 부숴 가며 예절 교육을 시켜 봤자 옆에서 모처럼 단잠에 빠진 동생의 잠만 깨울 뿐이다. 다시 눈을 뜬 유스티나가 계단 아래의 네페루 카를 향해 검은 장갑 낀 손가락을 뻗어 날카롭게 가리켰다."]], ["img", "R012.EVENT.2.webp"], ["q", "\"마왕님의 명령이다. 네페루 카 아누비스트, 지금 당장 출정하도록.\"", "r"], ["n", ["*마왕의 명령?*", "네페루 카의 속내에서 기가 찬 코웃음이 터져 나왔다. 실로 지나가던 사막 도마뱀이 배를 잡고 뒤집어질 헛소리였다."]], ["n", ["이 대전에 서 있는 눈 달린 자라면 누구나 훤히 아는 노릇 아닌가. 저 드높은 옥좌에 쪼그려 앉아 꾸벅꾸벅 고개나 주억거리는 발렌티아는 어디까지나 허울 좋은 꼭두각시에 불과했다. 제 손으로 숟가락 하나 들 의욕조차 없는 무기력한 꼬맹이가 대륙 침공의 작전 명령 따위를 직접 내렸을 리가 없다. 마왕군이라는 거창한 간판도 속을 까놓고 보면, 저 성질 더럽고 다혈질인 여자 하나한테 마족이란 녀석들 전원이 멱살 잡혀 질질 끌려다니고 있는 삼류 소극일 뿐이었다. 그야말로 한심할 따름이었다."]], ["n", ["유스티나의 차가운 목소리가 명령서의 내용을 낭독했다."]], ["q", "\"목표는 수인과 드워프의 자치구, '강철모래연맹'. 그들을 무력으로 굴복시키고 마왕님 앞에 무릎을 꿇게 하도록.\"", "r"], ["q", "\"칫... 마음대로 지껄이기는...\"", "y"], ["n", ["네페루 카가 어금니를 지그시 깨물며 노골적으로 인상을 구겼다. 이글거리는 열풍과 모래 먼지만 가득한 동쪽 사막의 최전선으로 짐을 쫓아내 버리겠다 이거지. 회의 때마다 고분고분 존댓말을 쓰지 않고 거슬리게 구니, 눈앞에서 치워 버리려는 유스티나의 얄팍한 속셈이 손바닥 보듯 뻔했다."]], ["n", ["바로 그 순간이었다.", "짜증스럽게 가늘어졌던 네페루 카의 뇌리 속으로 번쩍 하고 날카로운 섬광 하나가 스쳐 지나갔다."]], ["n", ["*...잠깐, 그렇다면...?*", "그늘진 황금 코브라 관 아래에서 그녀의 금빛 눈동자가 스르르 크게 벌어졌다."]], ["n", ["강철모래연맹. 옛날 자신들의 발밑을 기던 천박한 노예 핏줄 수인 놈들과, 땅굴 속에서 쇠망치나 두드리는 드워프 쟁이들이 손잡고 세운 동쪽 대사막의 자치구."]], ["n", ["그 끝없는 모래 바다 밑바닥에는 아득한 고대 시대, 자신이 절대적인 지배자로 군림하던 위대한 왕국 '안쿠바르'가 통째로 파묻혀 있었다."]], ["n", ["애초에 자신이 마왕의 씨앗 따위 저급한 타락의 힘을 경멸하면서도, 굳이 스카우트라는 명분을 받아들여 이 야만적인 마왕군에 협력해 준 이유가 무엇이었던가. 단신으로 움직여서는 인간과 수인들의 성가신 눈초리를 일일이 쳐내기 번거로우니, 마왕군의 거창한 위세와 병력을 고기방패 삼아 모래 밑에 잠든 고대 병기를 손쉽게 되찾기 위해서가 아니던가."]], ["n", ["황금 기계 의수의 예리한 발톱 끝이 그녀의 매끄러운 턱선 위로 천천히 올라가 닿았다. 어두운 앞머리 그림자 아래로 새하얀 송곳니가 드러나며 짙고 요염한 미소가 비집고 나왔다."]], ["n", ["*그렇군... 이 기회를 잘만 이용한다면... 꽤 재미있어지겠군.*"]], ["n", ["유스티나가 직접 감시하러 따라붙지 않는 단독 원정군 사령관 자리다. 이딴 졸린 꼬마 녀석이나 성질 나쁜 투견 여자의 명령을 듣는 치욕스러운 굴욕에서 벗어나, 옛 왕국의 찬란한 영광을 되찾을 절호의 기회가 제 발로 굴러들어온 셈 아닌가."]], ["n", ["사막 지하 깊숙이 봉인된 대신병장(對神兵裝) '어센션'.", "여신의 권능조차 모방하여 빚어냈던 그 신의 갑주만 다시 이 손에 넣는다면, 저 계단 위에서 거들먹거리는 년놈들 따위는 애초에 상대조차 되지 않는다! 마왕의 지옥불이든 유스티나의 무식한 주먹질이든, 인공 태양의 열선 한 줄기면 재도 남지 않고 증발해 버릴 테니까!"]], ["n", ["가슴 깊은 곳에서 치밀어 오르는 서늘한 환희를 매끄럽게 감춘 네페루 카가, 조금 전까지의 불쾌함을 씻은 듯이 지우고 여유롭게 미소 지었다."]], ["q", "\"좋아, 그 임무 받아주지. 병력은 내 마음대로 사용해도 괜찮겠지?\"", "y"], ["n", ["출정군의 생사여탈권을 통째로 내놓으라는 뻔뻔한 통보였다. 유스티나의 눈썹이 험악하게 치켜올라가며 무언가 쏘아붙이려던 찰나, 네페루 카는 대꾸할 틈조차 주지 않고 대전을 빠져나가기 위해 미련 없이 몸을 휙 돌렸다. 푸른 뒷머리와 비단 장식이 유려한 원을 그리며 휘날렸다."]], ["n", ["그 순간이었다.", "조용히 고개를 떨군 채 잠들어 있던 마왕 발렌티아가 스르르 눈을 떴다."]], ["img", "R012.EVENT.3.webp"], ["q", "\"...네 뜻대로 잘 풀리면 좋겠네, 아누비스트.\"", "w"], ["n", ["등 뒤에서 날아와 꽂힌 것은 유스티나의 고함이 아니었다. 잠기가 덜 가신 듯 느릿하고 나른하게 늘어지는, 어린 소년의 목소리였다."]], ["n", ["계단을 내려가려던 황금 구두굽이 거짓말처럼 뚝 멈추어 섰다."]], ["n", ["네페루 카의 어깨가 자신도 모르게 움찔 굳어졌다. 척추를 타고 기분 나쁜 한기가 거미줄처럼 기어 올라왔다. 그녀가 반사적으로 고개를 휙 돌려 계단 위를 쳐다보았을 때, 발렌티아는 한 손으로 턱을 괸 자세 그대로 반쯤 뜬 진홍빛 눈동자를 가늘게 휘며 해맑게 웃고 있었다."]], ["n", ["위협도, 마력의 압박도 없는 천진난만한 눈웃음이었다."]], ["n", ["그런데도 그 초점 흐린 붉은 눈동자와 시선이 마주친 순간, 네페루 카는 마치 자신의 머릿속에서 짠 반역의 설계도를 처음부터 끝까지 모조리 꿰뚫어 보고 비웃는 듯한 섬뜩한 이질감에 숨이 턱 막혔다. 방금 전까지 으르렁거리던 유스티나마저 동생이 입을 열자마자 조용히 입을 다문 채 계단 위에서 그녀를 내려다보고 있을 뿐이었다."]], ["n", ["일순간 당혹감으로 크게 벌어졌던 네페루 카의 눈매가 순식간에 모욕감과 분노로 매섭게 일그러졌다."]], ["n", ["황금 의수의 손가락이 끼이익 소리를 내며 허공을 움켜쥐었다. 감히 짐이 누구 앞에서 움찔한단 말이냐. 지 누나 등 뒤에 숨어 낮잠이나 자는 저런 꼭두각시 꼬맹이의 잠꼬대 따위에! 우연이다. 그저 아무 생각 없이 뱉은 인사치레에 괜히 신경을 곤두세울 가치도 없다."]], ["n", ["잠시 발렌티아를 노려보던 네페루 카는 이를 악물며 신경질적으로 다시 몸을 홱 돌렸다."]], ["n", ["*흥! 지금은 좋을 대로 지껄이시지!*"]], ["n", ["어두운 마왕성의 대회랑을 박차고 걸어 나가는 그녀의 구두 소리가, 천둥 치는 암흑의 풍경을 뒤로한 채 아득히 멀어져 갔다."]], ["anim", ["R012.EVENT.3.webp", "R012.EVENT.4.webp", "R012.EVENT.5.webp", "R012.EVENT.6.webp", "R012.EVENT.7.webp", "R012.EVENT.8.webp"]], ["n", ["축축하고 음산했던 흑요석 복도의 잔상이 눈이 멀 듯 부서져 내리는 열대의 태양 빛 속으로 녹아 사라졌다.", "피비린내 나는 번개구름 대신 머리 위를 가득 메운 것은, 티끌 한 점 없이 시리도록 푸른 사막의 창공이었다."]], ["n", ["끝을 가늠할 수 없는 황금빛 모래 바다가 지평선 끝까지 파도처럼 굽이치고 있었다. 수천 년 전, 고대 왕국 안쿠바르가 대륙을 호령하던 시절에는 분명 사시사철 푸르른 녹음과 비옥한 수로가 넘실거렸던 땅이었다. 그러나 영생을 탐했던 옛 제국의 대의식이 배신자의 칼끝에 어그러진 그날 이후, 풍요롭던 대지는 생명을 잃고 완전히 메마른 모래에 둘러싸여 버렸다."]], ["n", ["살갗을 벗겨 낼 듯 뜨거운 열풍이 사구의 능선을 깎아 내며 금빛 모래 안개를 피워 올렸다."]], ["n", ["그 숨 막히는 백주 대낮의 사막 한복판을, 거대하고 호화로운 황금 가마 한 채가 흔들림 하나 없이 미끄러지듯 가로지르고 있었다."]], ["n", ["육중한 가마채를 어깨에 짊어진 자들은 피와 살을 가진 산 자가 아니었다. 칠흑 같은 중갑으로 전신을 빈틈없이 두르고, 검붉은 뿔이 솟은 투구 틈새로 시뻘건 안광만을 번뜩이는 마왕군 최정예 언데드—데스나이트들이었다. 발목까지 푹푹 빠지는 모래밭 위에서도 지치는 기색조차 없이 척, 척 기계적인 보폭을 맞추어 나아가는 그들 위로, 황금 날개 문양이 새겨진 남청색 등받이와 군기가 높다랗게 나부꼈다."]], ["n", ["네페루 카는 푹신한 비단 시트가 깔린 황금 가마 위 옥좌에 다리를 꼬고 앉아 있었다."]], ["n", ["황금 기계 의수의 손등으로 가볍게 턱을 괸 채, 붉고 금빛이 어우러진 눈화장 아래로 두 눈을 나른하게 감은 거만한 자세였다. 사막의 살인적인 직사광선이 내리쬐건만 고대 왕족의 신성 방벽을 얇게 두른 그녀의 매끄러운 구릿빛 피부에는 땀방울 하나 맺히지 않았다."]], ["n", ["얼마나 모래 언덕을 넘어왔을까. 사막의 바람 소리를 가르며 가마 아래쪽에서 음산하고 메마른 목소리가 흘러나왔다."]], ["img", "R012.EVENT.9.webp"], ["q", "\"아누비스트 님...\"", "w"], ["n", ["길게 내려앉아 있던 네페루 카의 속눈썹이 미세하게 떨리더니, 이내 천천히 들어 올려졌다."]], ["n", ["가늘게 뜬 눈꺼풀 사이로 선홍빛 흰자위와 타오르는 금빛 동공이 모습을 드러냈다. 무심하게 가라앉아 있던 그녀의 시선이 전방의 높은 모래 언덕 너머로 향했다."]], ["n", ["가마 행렬이 일제히 발걸음을 멈추었다. 선두에서 길을 인도하던 데스나이트 지휘관이 뜨거운 모래밭 위에 한쪽 무릎을 꿇고 앉아, 검은 철갑 주먹을 흉갑 위에 얹으며 깊숙이 고개를 숙였다."]], ["img", "R012.EVENT.10.webp"], ["q", "\"도착했습니다. 룩소르 자이라가 보입니다.\"", "w"], ["n", ["데스나이트의 보고에 네페루 카는 괴고 있던 황금 의수를 턱에서 떼어 내고 천천히 허리를 펴 자세를 바로잡았다."]], ["n", ["모래 언덕의 능선 너머, 아득한 열기 아지랑이 사이로 거대한 성채 도시가 위용을 드러내고 있었다."]], ["n", ["사막의 모래 폭풍과 외적의 침입을 동시에 막아 내기 위해 겹겹이 쌓아 올린 견고한 황토색 성벽과 빽빽한 망루들이 도시 외곽을 빈틈없이 에워싸고 있었다. 활짝 열린 아치형 정문 너머로는 푸른 야자수 가로수와 이국적인 하얀 돔 건물들이 발 디딜 틈 없이 펼쳐져 있었고, 그 모든 건축물들을 발밑에 거느린 도시 한복판에는 태양 빛을 통째로 삼킨 듯 눈부신 거대 황금색 피라미드가 하늘을 찌를 기세로 솟아 있었다."]], ["n", ["잠들지 않는 욕망의 도시, 룩소르 자이라."]], ["n", ["그러나 네페루 카의 안중에 후대의 미개한 수인과 드워프들이 쌓아 올린 천박한 유흥가 따위는 들어오지 않았다. 그녀의 두 눈은 오직 이 모래 땅 깊숙한 어딘가에서 옛 주인의 손길만을 기다리며 잠들어 있을 절대 병기 '어센션'만을 꿰뚫어 보고 있었다."]], ["n", ["가마 등받이에 등을 기댄 그녀의 입꼬리가 사납고도 매혹적으로 찢어지며, 붉은 두 눈동자가 시뻘건 광기로 활활 타올랐다."]], ["q", "\"가장 위대한 왕국이여, 짐이 돌아왔다! 본래 짐이 손에 넣었어야 했던 힘! 짐의 것을 다시 되찾을 시간이로고!\"", "y"], ["n", ["카랑카랑하게 울려 퍼진 옛 파라오의 외침이 뜨거운 사막의 대기를 짓눌렀다."]]]},
 moonwell:{title:"니플락시스의 각성",kind:'main',theme:'green',text:"엘프 자치령의 외곽, 영웅 나이엘라의 은거지이자 진보파의 상징인 마을 ‘문웰(Moonwell)’.\n전통적인 목조 건축만을 고집하는 엘프 사회의 금기를 깨고 단단한 석조 건물들이 들어선 이곳은, 인간과 드워프, 수인들이 엘프들과 한데 어울려 살아가는 기묘하고도 평화로운 마을이었다. 대장간에서는 쇳소리가 경쾌하게 울려 퍼지고, 거리에는 타 종족들의 활기찬 웃음소리가 끊이지 않았다.\n\n그 평화로운 마을을 굽어보는 언덕 위에는 순백의 대리석으로 지어진 장엄한 ‘세계수 신전’이 우뚝 솟아 있었다. 천장의 스테인드글라스를 통과한 따스한 햇살이 신전 내부로 쏟아져 내리고 있었으나, 바깥의 활기와는 대조적으로 신전 안은 숨이 막힐 듯이 고요하고 서늘했다.\n\n[img|E006.EVENT.1.png]\n\n그 거대한 성소의 제단 앞, 은빛이 감도는 아름다운 머리카락을 길게 늘어뜨린 하이 프리스트 라이라가 홀로 무릎을 꿇고 앉아 있었다. 평소 신도들과 마을 사람들에게 보여주던 한없이 자애롭고 다정한 눈웃음은 온데간데없었다. 두 손을 모으고 기도하는 그녀의 얼굴에는 심연처럼 깊고 서늘한 어둠만이 무겁게 내려앉아 있었다.\n\n겉으로 보기에 그녀는 모든 종족의 화합을 노래하는 고결한 성직자였으나, 그 아름다운 껍데기 아래 감춰진 그녀의 내면은 언제나 시커먼 증오와 뒤틀린 열망으로 가득 차 있었다.\n\n조용히 기도를 마친 라이라가 천천히 자리에서 일어나, 신전 테라스 너머로 펼쳐진 아래쪽 마을의 전경을 내려다보았다.\n\n[img|E006.EVENT.2.png]\n\n따스한 햇살 아래에서 아무런 걱정도 없이 하하호호 웃고 떠드는 어리석은 군중들. 그리고 그 평화로운 풍경 한가운데서, 라이라의 차가운 시선이 단 한 사람에게로 꽂혔다.\n\n전대 하이 프리스트이자, 한때 라이라가 자신의 세계 그 자체로 여기며 동경하고 우러러보았던 완벽한 우상, ‘에이라’.\n고결하고 숭고해야만 했던 그 스승은 지금, 천박하고 볼품없는 드워프 대장장이(빌리언)의 옆에 서서 더할 나위 없이 행복하고 온화한 미소를 짓고 있었다. 엘프의 긍지도, 하이 프리스트의 책무도 한낱 수컷 하나 때문에 내던져 버린 배신자.\n\n[img|E006.EVENT.3.png]\n\n*‘다 죽여버리고 싶네요.’*\n\n우아하게 포개어 쥔 라이라의 손끝에 핏기가 가실 정도의 힘이 들어갔다. 에이라가 저토록 평범하고 천박한 행복에 안주하여 웃을 때마다, 과거 그녀를 신처럼 따랐던 라이라의 자존심과 신념은 갈기갈기 찢겨 나가는 듯했다.\n\n*‘언니가 틀렸다는 것을... 당신이 버린 이 자리에서 내가 얼마나 위대한 영웅이 되는지, 저 어리석은 선택이 얼마나 끔찍한 대가를 치르게 될지 내 손으로 똑똑히 증명해 보이겠어요.’*\n\n그녀의 시선이 배신자인 스승에게서 한 치도 떨어지지 않고 살의를 불태우던 바로 그때였다.\n\n*\"...여기다.\"*\n\n정적에 잠긴 신전 등 뒤에서, 누군가 귓가에 대고 속삭이는 듯한 어둡고 축축한 목소리가 울려 퍼졌다.\n\n\"...누구시죠?\"\n\n[img|E006.EVENT.4.png]\n\n라이라가 흠칫 놀라며 황급히 뒤를 돌아보았다. 아무도 없어야 할 신전 중앙 홀. 그러나 그녀가 시선을 돌린 순간, 둔중한 파열음과 함께 순백의 대리석 바닥 일부가 아래로 무너져 내리며 칠흑 같은 어둠을 머금은 비밀스러운 지하 통로가 입을 벌렸다.\n\n계단 아래에서부터 뿜어져 나오는 것은 수백 년 동안 빛을 보지 못한 묵은 흙냄새와, 본능적인 공포를 자극하는 불길하고도 매혹적인 기운이었다. 이성적으로는 절대 저 안으로 발을 들여놓아서는 안 된다는 경고가 머릿속에서 울리고 있었다.\n\n하지만 라이라는 홀린 듯이, 자신의 지팡이 ‘봉인의 지팡이’를 고쳐 쥐고 그 어두운 계단 아래로 또각또각 걸음을 옮겼다.\n\n[img|E006.EVENT.5.png]\n\n지하 깊숙한 곳으로 내려갈수록 현대의 건축 양식은 사라지고, 수천 년 전 고대 엘프들의 양식으로 지어진 거대하고도 음산한 지하 성소가 모습을 드러냈다. 그리고 그 가장 깊은 심연의 끝에, 겹겹의 고대 주술과 금줄로 단단히 봉인된 하나의 사당(Shrine)이 자리 잡고 있었다.\n\n사당에 가까워질수록, 아까부터 들려오던 그 정체불명의 목소리는 더욱 선명하고 달콤하게 라이라의 뇌리를 파고들었다. 라이라는 저 봉인 너머에 도사린 존재가 세계의 멸망을 부르는 마수 ‘니플락시스’라는 사실을 알지 못했다. 다만 그 목소리가 자신의 가장 깊은 상처와 욕망을 정확히 꿰뚫어 보고 있다는 것만은 알 수 있었다.\n\n*\"복수하고 싶지?\"*\n\n사당 안에서 흘러나오는 목소리가 뱀처럼 라이라의 귓바퀴를 감쌌다. \n에이라의 행복한 미소를 박살 내고, 모든 이들이 자신에게 매달려 구원을 갈구하게 만들 수 있는 힘. 라이라는 마른침을 삼키며 떨리는 손을 뻗어, 수백 년간 닫혀 있던 사당의 봉인을 열어젖혔다. 그리고 그 안에 안치되어 있던 불길하고도 매혹적인 검은 씨앗을 손아귀에 움켜쥐었다.\n\n\"당신은 누구신가요?\"\n\n라이라가 씨앗을 쥐자, 그녀의 지팡이 속에 봉인되어 있던 ‘마왕의 씨앗’ 파편과 사당의 씨앗이 공명하며 검붉은 마기가 폭발하듯 피어올랐다. 흐릿하게 메아리치던 목소리가 마침내 바로 옆에서 속삭이는 것처럼 완벽하고 또렷한 여자의 음성으로 바뀌었다.\n\n[img|E006.EVENT.6.png]\n\n**\"안녕~? 사랑스러운 아이야, 난 세계수란다.\"**\n\n***\n\n그로부터 이틀의 시간이 흘렀다.\n여느 때와 다름없이 고요한 세계수 신전의 긴 회랑. 하이 프리스트 라이라가 다른 엘프 사제 한 명과 함께 복도를 걸어가고 있었다. 두 사람 사이에는 어떠한 대화도 오가지 않았고, 오직 대리석 바닥을 울리는 발소리만이 정적을 채우고 있었다.\n\n[img|E006.EVENT.9.png]\n\n앞서 걷는 라이라의 하얀 손아귀 안에는, 이틀 전 지하 성소에서 손에 넣은 ‘어둠의 씨앗’이 은밀하게 감춰져 있었다. 손바닥을 간지럽히는 씨앗의 불길한 고동을 느끼며, 라이라는 조용히 두 눈을 감고 깊은 고뇌에 잠겼다.\n\n[img|E006.EVENT.10.png]\n\n*‘세계수의 어두운 이면, 파괴의 사신 니플락시스...’*\n\n지난 이틀간 그 존재와 교감하며, 라이라는 자신이 깨운 것이 단순한 정령이 아니라 세상을 멸망시킬 수도 있는 끔찍한 괴물이라는 사실을 알게 되었다. 과연 이 괴물의 부활을 돕는 것이 옳은 일일까? 모든 연극이 끝나는 마지막 순간에, 세계수의 하이 프리스트인 자신의 힘으로 이 흉악한 마수를 완벽하게 통제하고 토벌하여 영웅이 될 수 있을까?\n\n찰나의 망설임이 그녀의 발걸음을 무겁게 붙잡던 바로 그 순간이었다.\n\n[img|E006.EVENT.11.png]\n\n라이라의 뇌리 속으로, 오늘 아침에도 드워프 남편의 팔짱을 끼고 마을 사람들과 환하게 웃고 있던 ‘에이라’의 행복한 얼굴이 선명하게 떠올랐다.\n\n*울컥—!*\n\n그 얼굴을 떠올리자마자, 라이라의 아랫배—자궁 깊숙한 곳에서부터 시커멓고 사악한 감정의 격류가 용암처럼 부글부글 끓어올랐다. 이성적인 고민 따위는 그 검은 열기 앞에서 순식간에 증발해 버렸다. 에이라가 틀렸다는 것을 증명하기 위해서라면, 자신이 진정한 영웅으로 추앙받기 위해서라면 이 무대 위의 어떤 희생도 정당화될 수 있었다.\n\n망설임은 짧았다.\n\n[img|E006.EVENT.12.png]\n\n라이라가 우뚝 걸음을 멈추고, 뒤따라오던 엘프 사제를 향해 천천히 몸을 돌렸다. \n언제나 온화하고 다정한 미소만을 띠고 있던 하이 프리스트 라이라. 그러나 지금 뒤를 돌아본 그녀의 얼굴에는 어떠한 감정도 읽을 수 없는 싸늘하고 죽은 듯한 무표정(Deadpan)만이 걸려 있었다. 태어나서 처음 마주하는 라이라의 낯설고 소름 끼치는 표정에, 뒤따르던 사제가 당황하여 걸음을 멈추고 눈을 크게 떴다.\n\n\"라, 라이라 님...?\"\n\n\"미안해요.\"\n\n사제가 미처 반문하거나 몸을 피할 틈조차 없었다. 다정하고 나긋나긋한 존댓말과 함께, 라이라의 손이 번개처럼 뻗어 나가 사제의 가슴팍 한가운데에 ‘어둠의 씨앗’을 사정없이 쑤셔 박았다.\n\n[img|E006.EVENT.13.png]\n\n\"무, 무슨...\"\n\n그것이 불쌍한 엘프 사제가 자신의 의지로 내뱉은 마지막 목소리였다.\n\n가슴팍을 파고든 씨앗이 심장과 신경계를 단숨에 잠식하자마자, 끔찍한 파열음과 함께 사제의 가슴에서 검푸른 식물 줄기와 촉수들이 폭발하듯 뿜어져 나왔다. 살아 움직이는 덩굴들이 비명을 지를 새도 없이 사제의 전신을 휘감아 덮쳤고, 피부는 치명적인 초록빛으로 물들며 머리 위로는 피처럼 붉은 꽃봉오리가 기괴하게 피어올랐다.\n\n[img|E-Blight corruption.png]\n\n순식간에 완료된 ‘블라이트(Blight) 타락’.\n원래 사제가 가지고 있던 자아와 영혼은 흔적도 없이 씹어 삼켜지고, 그 빈 껍데기 속으로 거대한 마수의 분신이 내려앉았다.\n\n바닥에 쓰러져 부들부들 경련하던 사제의 육체가 기괴한 관절 소리를 내며 천천히 몸을 일으켜 세웠다.",tail:[["img", "E006.EVENT.14.png"], ["n", ["초록빛으로 변이된 얼굴 위로 분홍빛 안광이 번뜩이고, 입가에는 찢어질 듯한 고혹적인 미소가 걸렸다. 그녀의 붉은 입술 사이로 흘러나온 목소리는 더 이상 라이라가 알던 그 성실한 사제의 것이 아니었다."]], ["q", "\"아~ 좋네, 육체라는 것은... 안 그러니~? 내 아이야.\"", "g"], ["n", ["신성해야 할 세계수의 신전 한복판에, 달콤하고도 역겨운 죽음의 꽃향기가 진하게 퍼져 나가기 시작했다."]]]},
 nifl:{title:"마왕수 강림",kind:'main',theme:'blood',scene:[["n", ["얼마나 지났을까. 심장 고동 소리가 멎는 것과 동시에, 꽃봉오리 안에서 맑고도 소름 끼치는 여자의 웃음소리가 메아리쳤다."]], ["q", "\"아하하하하하—!!\"", "r"], ["n", ["웃음소리가 울려 퍼지자마자, 따스한 빛이 감돌던 하늘이 순식간에 먹구름에 잠식당하며 핏빛 어둠으로 뒤덮였다.", "그리고 다음 순간—"]], ["sfx", "콰아아아아앙—!!"], ["n", ["거대한 꽃봉오리가 내부에서부터 폭발하듯 산산조각 터져 나갔다. 폭발의 여파로 발생한 치명적인 마력의 충격파(10d10 피해)가 주변의 지형지물을 박살 내며 가까이 있던 모든 것들을 사방으로 튕겨냈다."]], ["petals"], ["n", ["화려하게 흩날리는 수만 장의 붉은 꽃잎들.\n자욱한 꽃보라의 한가운데서, 마침내 완벽한 육체를 되찾은 한 여인의 실루엣이 모습을 드러냈다."]], ["boss", "E006"], ["n", ["신비롭고도 치명적인 초록빛 피부. 빛을 받으면 노란빛이 감도는 칠흑 같은 긴 머리카락 사이로는 붉은 장미와 가시 덩굴이 왕관처럼 얽혀 있었고, 실오라기 하나 걸치지 않은 관능적인 나신은 오직 붉은 꽃잎과 덩굴만이 아슬아슬하게 중요 부위를 가리고 있었다.", "파괴의 사신이자 세계수의 진정한 영혼, 마수 ‘니플락시스’.", "그녀는 핏빛으로 물든 하늘 아래에서 두 팔을 활짝 벌리고, 황홀경에 취한 붉은 눈동자로 세상을 내려다보며 자신의 완전한 부활을 만천하에 선포했다."]], ["q", "\"경배하라! 세상의 어머니가 돌아왔도다!\"", "g"], ["img", "E006.EVENT.8.png"], ["img", "E006.png"], ["n", ["그녀의 선언과 함께, 하늘을 뒤덮은 수만 장의 붉은 꽃잎들이 죽음의 눈보라처럼 전역으로 흩날려 내려앉았다.", "공포에 질려 도망치던 자들도, 비명을 지르던 평범한 이들도—하늘에서 떨어지는 그 아름다운 붉은 꽃잎이 피부에 닿는 즉시 숨을 멈췄다. 단 한 장의 꽃잎만 스쳐도 육체가 초록빛으로 변이되고 머리에서 꽃이 피어나며, 자아를 잃고 기계적으로 미소 짓는 하급 블라이트(Blight)의 군단으로 즉각 변이되기 시작했다.", "오직 절대적인 무력을 지닌 영웅과 다른 마왕의 씨앗의 권능에 속한 자들을 제외한 모든 생명이, 단숨에 세상의 어머니가 거느리는 거대한 꽃밭의 일부로 편입되는 파멸의 순간이었다."]]]},
 clear:{title:"숙적의 강림",kind:'main',text:"타오르는 불길과 매캐한 연기 속에서, 마지막까지 저항하던 시작의 마을의 숨통이 완전히 끊어졌다. 무너져 내린 목책과 피로 물든 흙바닥 위에서 열다섯 마리의 고블린들이 승리에 취해 기괴한 환호성을 지르며 날뛰고 있었다.\n\n바로 그 순간, 거친 숨을 몰아쉬는 User의 눈앞 허공이 일렁이며 반투명한 황금빛 시스템 패널이 떠올랐다.\n\n`[CONGRATULATIONS!]`\n\n[img|CLEAR.EVENT.1.png]\n\n선명하게 새겨진 축하의 문구. 그것을 확인한 User의 입가에서 마침내 안도의 한숨과 함께 비틀린 미소가 새어 나왔다. 해냈다. 원작에서 용사 에단에게 허무하게 찢겨 죽을 운명이었던 초반 네임드 몬스터의 예정된 파멸을, 자신의 손으로 완벽하게 비틀어 엎어버린 것이다. 이제 지긋지긋한 죽음의 공포에서 벗어나 이 세계에서 진짜로 살아남았다는 해방감이 온몸을 감쌌다.\n\n그러나—그 안도감이 채 가시기도 전이었다.\n\n*툭.*\n\n세상의 모든 소리가 거짓말처럼 사라졌다. \n\n[img|CLEAR.EVENT.2.png]\n\n방금 전까지 붉게 타오르던 화염도, 피 냄새를 맡고 날뛰던 부하 고블린들의 움직임도, 심지어 바람에 흩날리던 재조차 허공에 박제된 듯 완벽하게 멈추어 섰다. 푸르스름하던 하늘은 순식간에 칠흑 같은 어둠으로 뒤덮였고, 그 암흑의 허공에서 눈부신 황금빛 깃털들이 소리 없이 하나둘씩 지상으로 흩날리며 떨어져 내렸다. 오직 User만이 이 정지된 시간 속에서 홀로 숨을 쉬고 있었다.\n\n**\"그래서, 너였니?\"**\n\n머리 위, 까마득한 창공에서 오만하고도 서늘한 여자의 목소리가 천둥처럼 울려 퍼졌다.\n\n[img|CLEAR.EVENT.3.png]\n\n얼어붙은 목을 억지로 꺾어 하늘을 올려다본 User의 동공이 극한의 공포로 확장되었다. 칠흑 같은 어둠을 가르고, 감히 똑바로 쳐다볼 수조차 없는 막대한 빛의 무리와 거대한 황금빛 날개를 펼친 초월적인 존재가 허공에 떠 있었다. 너무나도 강렬한 후광 때문에 그 이목구비조차 제대로 보이지 않았으나, User의 모든 세포와 본능이 미친 듯이 경종을 울리고 있었다.\n\n*‘위험하다. 저건 절대 이길 수 없다. 죽는다!’*\n\n빛에 싸인 존재가 발밑의 벌레를 내려다보듯 경멸과 짜증이 가득 담긴 목소리로 내뱉었다.\n\n**\"내가 만든 아름다운 시나리오가 이딴 저급한 쓰레기 때문에 망쳐지다니... 짜증나네.\"**\n\n그녀의 가느다란 손끝이 허공에서 가볍게 한 번 번쩍였다.\n\n[img|CLEAR.EVENT.4.png]\n\n*콰아아아앙—!!*\n\n단 한 번의 손짓과 함께, 시야에 존재하는 모든 것이 순식간에 소멸하듯 박살 났다. 대지가 갈라지고 폐허가 된 건물들과 부하 고블린들이 흔적도 없이 찢겨 나갔다. 저항이나 반격 따위는 애초에 성립조차 하지 않는 절대적인 폭력. 보이지 않는 거대한 충격파가 User의 육체를 그대로 짓뭉갰고, 온몸의 뼈가 으스러지며 초록빛 피가 분수처럼 터져 나왔다. 단 일격에 생명력이 바닥(HP 1)까지 추락한 User는 부러진 사지를 달달 떨며 피투성이가 된 채 바닥을 굴렀다.\n\n[img|CLEAR.EVENT.5.png]\n\n꺼져가는 시야 너머로, 강렬한 빛에 가려진 그녀가 불쾌하게 미간을 한껏 찌푸리고 있는 것이 생생하게 느껴졌다.\n\n**\"죽이려고 했는데... 어째서 아직 살아있는 거지? 뭐, 상관없어... 네놈의 더러운 피가 내 땅에 튄다고 생각하면 역겨우니까...\"**\n\n빛의 존재는 피웅덩이 속에서 헐떡이는 User를 더러운 오물이라도 보는 듯한 혐오감 어린 시선으로 내려다보더니, 이내 황금빛 잔상만을 남긴 채 까마득한 하늘 너머로 자취를 감추었다.\n\n[img|CLEAR.EVENT.6.png]\n\n그녀가 사라지자마자, 기괴하고도 놀라운 일이 벌어졌다.\n\n마치 고장 난 시계의 태엽을 거꾸로 감은 것처럼, User를 제외한 세상의 모든 것이 원래대로 되돌아가기 시작했다. 갈라지고 산산조각 났던 대지와 건물들이 순식간에 복구되었고, 피조차 남기지 못하고 폭사했던 부하 고블린들이 아무 일도 없었다는 듯 원래 있던 자리에서 되살아나 다시 끽끽거리며 움직이기 시작했다.\n\n시간이 되감긴 세상 속에서, 오직 박살 난 육체로 피를 철철 흘리며 바닥을 기어가는 User의 참상만이 현실로 남아 있었다.\n\n점점 차갑게 식어가는 육체와 아득해지는 의식 속에서, User는 피 섞인 거품을 토해내며 단 한 가지를 머릿속에 깊게 각인시켰다.\n\n*‘저 여자... 저 여자가 나의 진짜 숙적이다...’*"},
 hero:{title:"용사의 장",kind:'back',text:"하늘에 구멍이라도 뚫린 듯 차가운 폭우가 쏟아져 내리는 험준한 산길이었다. 굵은 빗줄기가 나뭇잎을 때리는 소리와 질척거리는 진흙탕을 밟는 군홧발 소리가 산속을 어지럽게 메웠다. \n\n그 행렬의 뒤편, 비에 젖어 무거워진 후드 달린 우비를 깊게 눌러쓴 한 소녀—성녀 후보생 셀레스틴 드 뤼미에르가 묵묵히 걸음을 옮기고 있었다. 몰락한 남작가의 막내딸로서 가문이 강요하는 정략결혼의 도구로 팔려 가기 싫어 스스로 성도 베스타리아의 성녀 후보생으로 지원한 그녀였으나, 현실의 교단은 결코 신성하거나 아름다운 곳이 아니었다.\n\n[img|C002.EVENT.1.png]\n\n\"크하하! 그래서 그 세 번째 후보생 년이 처음엔 어찌나 도도하게 굴던지 말이야. 막상 침대 위에선 허리를 제일 잘 흔들더군!\"\n\"원래 성녀 후보라는 것들이 다 그렇지 않나? 명색만 성녀지, 시골 귀족들이 돈 몇 푼에 팔아넘긴 계집들이 태반인데. 어차피 몇 년 뒤면 정식 성녀 한 명 빼고는 전부 외딴 수녀원에 처박혀 늙어 죽을 신세들이잖아?\"\n\"어이, 뒤에 계신 저 분도 가슴팍은 제법 여물었던데, 오늘 밤 야영지에서 한번 건드려보는 건 어때?\"\n\n그녀의 앞장서 걷고 있는 호위 기사들은 자신들이 모셔야 할 성녀 후보생이 바로 뒤에 있다는 사실조차 안중에 없는 듯, 빗소리에 섞여 저열하고 음담패설 가득한 무용담을 낄낄거리며 떠들어댔다. 다른 성녀 후보생들과 동침했던 이야기부터 여자들의 몸매를 품평하는 역겨운 대화까지. \n\n하지만 셀레스틴은 우비 후드 아래로 차갑게 가라앉은 갈색 눈동자를 내리깔 뿐, 그들의 무례함을 지적하거나 화를 내는 데에 굳이 감정을 소모하지 않았다. 그들이 지껄이는 말이 잔혹한 사실임을 그녀 자신이 누구보다 잘 알고 있었기 때문이다. 이곳에서 살아남아 자신의 길을 스스로 선택하기 위해서는, 저런 버러지 같은 자들의 말 따위에 일일이 흔들려서는 안 되었다. 그녀는 허리춤에 찬 호신용 메이스와 영웅 등급의 회복 지팡이 ‘오브 베니트(Aube Bénite)’를 쥔 손에 조용히 힘을 주며 침묵 속에 걸음을 이어갔다.\n\n***\n\n\n바로 그때였다.\n\n*쿵—!*\n\n빗소리와 기사들의 천박한 웃음소리를 뚫고, 셀레스틴의 등 뒤 아주 먼 곳에서부터 형언할 수 없이 거대하고도 처절한 ‘무언가’가 그녀의 영혼을 강하게 잡아끌었다. 피와 절망, 그리고 꺼져가는 생명이 내뿜는 강렬한 파동. 성녀로서의 천부적인 직감인지, 아니면 설명할 수 없는 운명의 부름인지 알 수 없었으나, 걸음을 멈춘 셀레스틴의 심장이 맹렬하게 요동치기 시작했다.\n\n그녀가 우뚝 멈춰 서서 뒤를 돌아보자, 앞서가던 기사 중 한 명이 눈살을 찌푸리며 성큼성큼 다가와 물었다.\n\n\"성녀님, 무슨 일이십니까?\"\n\n그 뒤를 따르던 다른 기사가 비열하고 장난기 가득한 미소를 지으며 노골적인 성희롱을 던졌다.\n\n\"혹시 볼일이 급하신 거라면, 저기 수풀 뒤쪽이 아주 아늑한데 말입니—\"\n\n*촤아아악!*\n\n기사가 채 말을 끝맺기도 전이었다. 셀레스틴은 그의 역겨운 농담을 완전히 무시한 채, 진흙탕 물을 거세게 튀기며 몸을 돌려 방금 전 자신이 걸어왔던 산길 너머—그 강렬한 이끌림이 느껴지는 절벽 아래쪽을 향해 전속력으로 내달리기 시작했다.\n\n[img|C002.EVENT.2.png]\n\n\"어, 어이! 이 폭우 속에 어디로 뛰는 거야?!\"\n\"하! 내버려 둬. 귀족 아가씨라더니 비 맞고 돌아버렸나 보지. 천천히 따라가자고.\"\n\n갑작스러운 그녀의 돌발 행동에 기사들은 어이없다는 듯 코웃음을 치며 비웃었고, 전혀 다급할 것 없다는 듯 느릿느릿하고 건성건성한 걸음으로 그녀의 뒤를 터벅터벅 따라붙었다.\n\n***\n\n\n거친 숨을 몰아쉬며 수풀을 헤치고 절벽 아래의 공터에 도달한 셀레스틴의 두 눈이 크게 떠졌다.\n\n쏟아지는 빗줄기 아래, 진흙과 붉은 선혈이 뒤섞인 차가운 바닥 위에 한 소년(에단)이 처참한 몰골로 쓰러져 있었다. 온몸의 뼈가 성한 곳이 없는 듯 사지가 기괴하게 꺾여 있었고, 찢어진 누더기 옷 사이로 드러난 상처에서는 핏물이 빗물에 씻겨 끝없이 흘러나오고 있었다. 당장 다음 순간에 숨이 끊어져도 전혀 이상하지 않을 치명상이었다.\n\n*‘저 위에서... 떨어진 건가?’*\n\n셀레스틴이 반사적으로 고개를 들어 소년이 굴러떨어졌을 법한 까마득한 절벽 위를 올려다보았다. 폭우가 쏟아지는 잿빛 하늘 너머, 절벽 위의 숲 쪽에서부터 시커멓고 자욱한 연기가 기둥처럼 치솟아 오르고 있었다. 단순한 산불이 아니었다. 마을 하나가 통째로 불타고 학살당할 때나 피어오를 법한 죽음의 연기였다.\n\n[img|C002.EVENT.3.png]\n\n\"젠장, 저 연기는 뭐야?!\"\n\"심상치 않다! 근처에서 대규모 교전이 벌어진 게 틀림없어! 전원 발도하라, 후보생을 호위해!\"\n\n뒤늦게 어슬렁거리며 도착한 호위 기사들도 절벽 너머로 피어오르는 시커먼 연기와 바닥에 널브러진 소년의 참상을 보자마자 단숨에 얼굴이 굳어졌다. 방금 전까지의 경박하고 오만하던 태도는 순식간에 사라졌다. 베테랑 기사로서 사태의 심각성과 근처에 도사리고 있을지 모를 미지의 위협을 직감한 그들은 일제히 검을 뽑아 들고, 사방을 경계하며 셀레스틴의 주변을 둥글게 에워쌌다.\n\n***\n\n\n\n기사들이 경계 태세를 갖추는 사이, 셀레스틴은 주저 없이 진흙탕 위에 무릎을 꿇고 앉아 죽어가는 소년의 곁으로 다가갔다. 그녀의 손에 들린 영웅 등급의 지팡이 ‘오브 베니트’의 보석이 빗속에서 눈부신 순백의 성광을 뿜어냈다.\n\n\"버텨요...! 제발 숨을 놓지 말아요!\"\n\n셀레스틴은 자신의 체력과 마력이 바닥나는 것조차 아랑곳하지 않고, 내면에 잠재된 신성력을 최대치로 끌어올려 소년의 육체에 쏟아부었다. \n\n*우우우웅—!*\n\n황금빛과 백색이 어우러진 경이로운 성력이 소년의 전신을 감싸 안았다. 그것은 일반적인 사제들이 구사하는 평범한 치유 마법의 영역을 아득히 초월해 있었다. 으스러졌던 뼈가 제자리를 찾아 맞춰지고, 찢겨 나간 근육과 피부가 눈으로 보일 정도의 속도로 아물어 붙는—그야말로 ‘재생(Regeneration)’에 가까운 기적적인 회복이었다.\n\n[img|C002.EVENT.4.png]\n\n따스한 신성력이 차갑게 식어가던 심장에 다시 불을 지피자, 죽음의 문턱을 넘어가던 에단의 감긴 눈꺼풀이 미세하게 떨리며 천천히 들어 올려졌다.\n\n흐릿하고 뿌옇게 번진 시야 너머로, 따스한 황금빛 후광과 함께 자신을 내려다보는 한 여성의 실루엣이 어른거렸다. 너무나도 익숙하고 다정한 이목구비. 에단의 혼미한 의식 속에서, 그 얼굴은 언제나 자신을 지켜주며 환하게 웃어주던 누나 플로라의 미소와, 바람에 황금빛으로 출렁이던 고향 언덕 위의 따스한 밀밭의 환영과 겹쳐 보였다.\n\n소년의 갈라진 입술 사이로, 애타게 그리워하던 단어가 실바람처럼 새어 나왔다.\n\n\"누... 나...?\"\n\n***\n\n\n그러나 소년의 애절한 부름에 돌아온 것은, 플로라의 따스한 손길이 아닌 서늘하고도 단호한 목소리였다.\n\n**\"누구더러 누나라는 거죠?\"**\n\n[img|C002.EVENT.5.png]\n\n귀족 특유의 자존심과 기품이 묻어나는 엄격한 음성에, 에단의 흐릿했던 동공이 마침내 초점을 되찾았다. \n\n빗방울이 뚝뚝 떨어지는 우비 아래에서 자신을 내려다보고 있는 소녀. 분명 이목구비는 자신의 누나 플로라와 소름 끼칠 정도로 똑같이 닮아 있었으나, 어깨까지 흘러내리는 찬란한 금발과 흔들림 없는 갈색 눈동자를 가진 그녀는 누나가 아닌 완전히 다른 사람이었다.\n\n[img|C002.EVENT.6.png]\n\n그리고 현실을 자각한 바로 그 찰나—에단의 뇌리 속으로 방금 전까지 자신이 겪었던 지옥도가 섬광처럼 스쳐 지나갔다.\n\n화염에 휩싸여 무너져 내리던 시작의 마을. 처절한 비명소리. 그리고 자신을 무참히 짓밟고 모든 것을 앗아간 그 흉측하고 거대한 초록색 괴물(User)의 소름 끼치는 얼굴까지.\n\n\"아... 아아악...!!\"\n\n감당할 수 없는 극한의 공포와 절망이 심장을 후벼 팠고, 정신적 충격을 이기지 못한 에단은 눈을 까뒤집으며 다시금 깊은 무의식의 심연으로 정신을 잃고 쓰러졌다.\n\n바로 그 순간이었다. 기절한 에단의 해어진 셔츠 앞섶이 푸른 빛으로 타오르더니, 그의 가슴팍과 손등 위로 고대 신화에서나 전해 내려오던 찬란하고도 위엄 있는 ‘푸른 문장’이 선명하게 떠올랐다. 죽음의 운명을 단 한 번 거스르고 깨어난 그릇의 증명.\n\n주변을 경계하던 호위 기사 중 한 명이 그 문장을 발견하고는 경악에 찬 목소리로 산이 떠나가라 외쳤다.\n\n**\"용사다! 저건... 용사의 문장이야!!\"**\n\n쏟아지는 폭우와 기사들의 술렁임 한가운데서, 셀레스틴은 거친 숨을 몰아쉬며 자신의 발밑에 쓰러진 소년과 그 가슴에 새겨진 푸른 문장을 내려다보았다. 정치적 도구로 팔려 가기 싫어 도망치듯 선택한 성녀 후보생의 길. 그러나 지금 이 순간, 그녀는 자신이 결코 거스를 수 없는 거대한 운명의 소용돌이 한복판으로 완벽하게 휘말려 들어갔음을 본능적으로 직감하고 있었다."},
 marahad:{title:"마라하드의 세상",kind:'main',theme:'forest',scene:[["n", ["아득한 과거,"]], ["img", "RB008EVENT.1.webp"], ["n", ["눈부신 백색 대리석으로 지어진 엘프들의 왕성 실반도르.\n화려한 보석 장신구를 주렁주렁 매단 젊은 귀족 청년, 엘레리온은 황금빛 의자에 비스듬히 기대앉아 따분하다는 듯 하품을 내쉬었다. 조각처럼 수려한 외모와 하이엘프의 고귀한 신분 덕분에 태어날 때부터 모두의 찬사와 사랑을 독차지하며 자라온 그에게, 세상은 그저 자신을 위해 준비된 거대한 놀이터에 불과했다. 아직 영겁에 가까운 젊음이 남아 있는데 결혼이라는 족쇄에 묶일 생각 따위는 추호도 없었다."]], ["q", "\"엘레리온, 내 사랑하는 아들아. 언제까지 그리 허송세월만 보낼 셈이냐?\"", "w"], ["n", ["그의 앞에서 황금 월계관을 쓴 백금발의 여인, 세계수의 대사제장 엘레스트라가 싸늘하면서도 기품 있는 목소리로 훈계를 이어갔다. 그녀의 회색 눈동자에는 아들을 향한 맹목적인 애정과 동시에, 시커먼 권력욕이 이글거리고 있었다."]], ["q", "\"명심하거라. 우리 가문의 피야말로 이 엘븐하임에서 가장 순결하고 위대한 혈통이다. 네가 나이리다 공주와 혼인하여 왕좌에 오르는 것만이, 우리의 고귀한 핏줄이 모든 엘프들 위에 군림할 유일한 길이란 말이다. 지금 당장 공중정원으로 가서 공주의 환심을 사도록 해라.\"", "w"], ["q", "\"아아, 알겠습니다, 어머니. 가보도록 하죠. 그 잘난 공주님의 얼굴이나 한 번 봐주면 될 것 아닙니까.\"", "w"], ["n", ["어머니의 끝없는 채근에 결국 두 손을 든 엘레리온은, 건방진 미소를 흘리며 자리에서 일어났다. 그에게 있어 나이리다 공주는 그저 어머니의 야망을 채우고 자신의 완벽한 인생에 화룡점정을 찍어줄 화려한 '트로피' 그 이상도 이하도 아니었다.", "적어도, 공중정원의 입구에 들어서기 전까지는 그랬다."]], ["img", "RB008EVENT.2.webp"], ["n", ["화사한 봄볕이 쏟아지는 공중정원의 꽃밭 한가운데, 한 여인이 서 있었다.\n바람에 은실처럼 흩날리는 백은빛 머리카락과 햇살을 머금은 듯 해사한 미소. 하얀 꽃송이를 두 손에 소중히 감싸 쥐고 눈을 감은 채 향기를 맡고 있는 나이리다 공주의 모습을 본 순간, 오만하기 짝이 없던 엘레리온의 걸음이 그 자리에 우뚝 멈추었다.", "평생 타인의 시선을 즐기기만 했지, 누군가를 보며 심장이 이토록 거세게 요동쳐 본 적은 단 한 번도 없었다. 얼굴이 화끈거리고 호흡이 가빠졌다. 태어나 처음으로 '사랑'이라는 감정을 깨달은 엘레리온은, 평소의 능글맞고 오만한 태도는 온데간데없이 어떻게 다가가 말을 건네야 할지 몰라 그 자리에서 안절부절못하며 붉어진 얼굴을 붉혔다.", "바로 그때였다. 정원 반대편에서 규칙적이고 무거운 발소리가 다가왔다."]], ["q", "\"나이리다 공주님. 부르셨습니까.\"", "w"], ["img", "RB008EVENT.3.webp"], ["n", ["정중하고 차분한 중저음의 목소리. 은빛 갑옷을 갖춰 입은 흑발의 기사, 평민 출신으로는 이례적으로 왕국 기사단에 갓 입단한 마라하드였다. 그를 발견한 나이리다의 맑고 푸른 눈동자가 보석처럼 반짝이더니, 이내 볼을 부풀리며 장난스럽게 투정을 부렸다."]], ["q", "\"어휴, 참! 마라하드, 단둘이 있을 때는 그렇게 딱딱하게 '공주님'이라고 부르지 말라니까! 오늘도 내내 그 무뚝뚝한 얼굴만 하고 있을 거야?\"", "w"], ["q", "\"송구합니다, 공주님. 하오나 저는 천한 평민 출신의 기사이고, 공주님은 이 나라의 고귀한 왕족이십니다. 어찌 감히 예를 허물 수 있겠습니까.\"", "w"], ["q", "\"흥, 맨날 평민이니 예법이니... 내가 좋아서 다가가는 건데도 그렇게 선을 긋기만 하고. 정말 미워 죽겠어!\"", "w"], ["n", ["나이리다는 입술을 삐죽거리면서도, 마라하드의 단단한 갑옷 가슴팍에 스스럼없이 자신의 몸을 기댔다. 활달하고 웃음이 많은 그녀의 당돌한 애교에, 한결같이 차분하고 진중하던 마라하드의 입가에도 결국 어쩔 수 없다는 듯 부드럽고 깊은 미소가 번졌다. 그는 조심스럽지만 더없이 소중하게 나이리다의 가녀린 허리를 감싸 안았다."]], ["q", "\"미워하셔도 어쩔 수 없습니다. 평생 가장 가까운 곳에서 공주님의 그 밝은 미소를 지키는 것, 그것이 소인이 기사가 된 유일한 이유이니까요.\"", "w"], ["q", "\"바보... 그렇게 말하면 내가 화를 못 내잖아.\"", "w"], ["n", ["꽃잎이 흩날리는 정원 속에서 서로를 마주 보며 미소 짓는 두 연인의 모습은 한 폭의 그림처럼 완벽했다."]], ["img", "RB008EVENT.4.webp"], ["n", ["그러나 기둥 뒤에 숨어 그 모든 광경을 지켜보고 있던 엘레리온의 회색 눈동자는, 경악과 절망으로 찢어질 듯 일그러져 있었다.\n태어나 처음 느낀 순수한 연정이 고백조차 해보지 못한 채 산산조각 났다. 감정을 건강하게 표현하고 패배를 인정하는 법 따위 배운 적 없던 자아도취남에게, 이 첫 실연은 결코 용납할 수 없는 '모욕'이었다."]], ["n", ["원하는 것은 무슨 수를 써서라도 반드시 손에 넣어야만 직성이 풀리는 그의 뒤틀린 소유욕이 시커먼 분노로 타올랐다. 엘레리온의 새하얗게 질린 주먹 안에서, 나이리다에게 건네려 꺾었던 꽃송이가 짓이겨지며 푸른 즙을 뚝뚝 흘렸다. 그 길로 발길을 돌린 엘레리온이 향한 곳은, 자신의 소원이라면 무엇이든 들어줄 어머니 엘레스트라의 처소였다."]], ["img", "RB008EVENT.5.webp"], ["n", ["그러나 마라하드가 왕국의 모든 병력을 이끌고 당도한 최전선은 단순한 사투의 현장이 아니었다.\n그곳은 대재앙, 흡사 300년 전 세상을 멸망 직전까지 몰고 갔던 마왕의 재림이었다."]], ["img", "RB008EVENT.6.webp"], ["n", ["지평선 끝까지 시야를 완벽하게 뒤덮은 시커먼 마물들의 군세가 대지를 진동시키며 몰려들었다. 마라하드가 선두에서 포효하며 달려드는 거대한 사자의 형상을 단칼에 베어 넘기면, 그 쏟아지는 핏줄기가 채 땅에 닿기도 전에 빈자리를 메우듯 흉측한 용의 아가리가, 독액을 뿜는 뱀의 무리가, 기괴하게 뒤틀린 염소 괴수들이 끝없이 파도처럼 밀려들었다.", "하지만 전장의 기사들을 진정한 절망으로 몰아넣은 것은 마수들의 끝없는 물량이 아니었다."]], ["q", "\"크아아악! 저, 저건... 별조각 기사단 자매들이잖아?!\"", "w"], ["n", ["괴수들의 검은 장막 그 사이사이로, 명백히 어제까지 동료였던 여성 엘프들의 모습이 보였다. 그러나 그녀들의 머리에는 흉측한 염소 뿔이 돋아나 있었고, 붉게 충혈된 눈동자는 이성을 잃은 채 시커먼 광기로 번뜩이고 있었다. 마왕의 씨앗이 지닌 권능에 세뇌당해 적의 노예로 타락해 버린 옛 전우들이, 일제히 활시위를 당겨 아군의 심장을 향해 가차 없이 화살을 쏘아대고 있었다.", "어제까지 등을 맞대고 조국을 노래하던 자매들이 괴성을 지르며 서로의 목에 칼을 꽂는 아비규환의 생지옥."]], ["q", "\"정신 차려라! 제발... 제발 나를 그렇게 보지 마라! 크아아악!\"", "w"], ["n", ["처절한 비명이 전장을 가득 메우는 가운데, 마침내 갈라진 군세의 한가운데서 이 모든 지옥을 지배하는 군주, '키마이라'가 모습을 드러냈다.", "타락한 마수라기에는 눈이 시릴 정도로 완벽한 황금빛 머리카락과, 마치 신이 빚어낸 고대의 조각상을 연상시키는 탄탄하고 완성된 육체. 검은 갑주 사이로 적나라하게 노출된 풍만한 유방과 복근에서는 일말의 천박함이나 음란함조차 느껴지지 않았다. 머리 위로 솟아오른 거대한 뿔과 등 뒤에서 도사리는 뱀의 꼬리, 그리고 심연을 담은 듯 분홍빛으로 빛나는 마안을 번뜩이며 서 있는 그 자태는—너무나도 사악한 재앙의 화신이었으나, 동시에 전장 한복판에 강림한 너무나도 신성하고 압도적인 '파멸의 여신'의 현현처럼 보이기까지 했다.", "키마이라의 목을 노리고 돌격하던 마라하드의 등 뒤, 심장 부근을 날카로운 검날이 관통했다. 가장 믿었던 전우의 손에 의해 등 뒤에서 찔린 치명상. 이어지는 마수의 폭풍 같은 일격에 마라하드의 오른쪽 눈과 한쪽 귀마저 무참히 찢겨 나갔다.", "피가 분수처럼 쏟아지고 시야가 암전되는 죽음의 문턱.\n그러나 차가운 진흙탕에 쓰러진 마라하드의 머릿속에 떠오른 것은, 출정 직전 자신에게 '월광검'을 하사하며 반드시 살아 돌아오라고 눈물짓던 연인, 나이리다의 얼굴이었다."]], ["n", ["오직 사랑하는 여인에게 돌아가겠다는 처절한 일념 하나가 기적을 일으켰다. 피투성이가 된 마라하드의 손에 쥐어진 미스릴 검, 월광검이 세계수의 축복과 그의 불굴의 의지에 공명하며 눈부신 은빛 섬광을 터뜨렸다."]], ["img", "RB008EVENT.7.webp"], ["n", ["마라하드가 전장에서 피를 토하며 구르고 있던 바로 그 시각, 안전한 왕궁의 의사당에서는 엘레스트라와 엘레리온 모자의 진짜 마수가 발톱을 드러내고 있었다."]], ["q", "\"원로원의 장로들이여, 똑똑히 들으십시오! 세계수님께서 어찌하여 이 땅에 키마이라라는 재앙을 내리셨는지 아십니까?! 이 모든 사태는 저기 있는 나이리다 공주가 천한 짧은 귀 평민, 마라하드와 불결한 관계를 맺어 신성한 왕가의 피를 더럽혔기 때문입니다!\"", "w"], ["n", ["엘레스트라의 서슬 퍼런 일갈에 의사당 안의 장로들이 거세게 술렁였다. 단상 아래 차가운 대리석 바닥에 주저앉은 나이리다는 새하얗게 질린 얼굴로 고개를 내저었다."]], ["q", "\"아, 아닙니다! 대사제장님, 그것은 오해입니다! 마라하드는 그저 충직한 기사일 뿐, 저희 때문에 백성들이 죽어가다니요...!\"", "w"], ["q", "\"시끄럽다! 지금 세계수님의 신탁을 의심하는 것이냐?!\"", "w"], ["n", ["엘레스트라가 가차 없이 나이리다의 말을 찍어 눌렀다. 그 등 뒤에서 팔짱을 끼고 서 있던 엘레리온이, 절망에 빠진 나이리다를 내려다보며 비열하고도 만족스러운 미소를 지었다. 엘레스트라는 떨고 있는 공주의 코앞에 손가락을 들이밀며 최후통첩을 날렸다."]], ["q", "\"전방의 마라하드와 기사단은 이미 전멸했다는 보고가 들어왔다! 공주여, 정녕 도륙당하는 엘븐하임의 백성들을 구하고 싶다면 지금 당장 그대의 순결함을 증명하라! 대사제장의 고귀한 피를 이은 내 아들 엘레리온과 혼인하여, 더럽혀진 왕가의 핏줄을 깨끗이 씻어내고 세계수님의 분노를 잠재우란 말이다!\"", "w"], ["n", ["사랑하는 연인의 전사 소식, 그리고 자신의 사랑 때문에 조국과 백성들이 멸망하고 있다는 끔찍한 죄책감.\n결국 왕족으로서의 책임감에 짓눌린 나이리다의 눈에 맺혔던 눈물이 후드득 바닥으로 떨어졌다. 그녀에게는 조국과 백성을 버릴 수 있는 선택지 따위 처음부터 존재하지 않았다."]], ["img", "RB008EVENT.8.webp"], ["n", ["엘프 인구의 80% 이상이 학살 당했다. 출정했던 기사단의 태반이 시체로 남았으나—전쟁은 끝내 마라하드의 기적적인 승리로 막을 내렸다.", "불타버린 숲과 시체로 뒤덮인 잿빛 대지를 밟으며, 마라하드가 살아남은 소수의 부하들을 이끌고 귀향했다. 검붉은 적과 아군의 피로 범벅이 된 갑옷, 찢겨 나간 귀, 그리고 붕대로 감싼 한쪽 눈. 승리자들의 행군에는 그 어떤 환호도 기쁨도 없었다.\n처참한 상실감에 휩싸인 마라하드의 영혼을 지탱하고 있는 것은 단 하나, 성에서 자신을 기다리고 있을 나이리다의 그 해사하고 따뜻한 웃음뿐이었다."]], ["img", "RB008EVENT.9.webp"], ["n", ["그러나 마침내 굳게 닫혔던 실반도르 알현실의 거대한 문이 열렸을 때, 피투성이 영웅을 맞이한 것은 그가 알던 세상이 아니었다.", "높은 왕좌의 계단 위.\n화려한 순백과 황금빛의 국왕 예복을 걸친 엘레리온이 거만하게 턱을 치켜든 채 마라하드를 내려다보고 있었다. 그리고 그의 바로 옆, 엘레리온의 손이 어깨를 소유물처럼 단단히 감싸 쥐고 있는 곳에는—왕비의 예복을 입은 나이리다가 서 있었다."]], ["q", "\"오오, 보아라! 죽은 줄로만 알았던 우리의 용맹한 기사가 살아 돌아왔구나!\"", "w"], ["n", ["엘레리온의 과장된 목소리가 알현실에 울려 퍼졌다. 계단 아래에 선 마라하드는 숨조차 쉬지 못한 채 얼어붙었다.\n예전처럼 '마라하드!' 하고 밝게 부르며 달려와야 할 나이리다는, 차마 그의 처참한 몰골을 똑바로 마주 보지도 못한 채 창백하게 질린 얼굴로 고개를 깊이 숙이고 있었다.", "마라하드의 입술이 미세하게 떨렸다. 나이리다가 무언가 말하려는 듯 입술을 달싹이며 한 걸음 나서려 했으나,"]], ["q", "\"마라하드여... 그대가 전장에서...\"", "w"], ["q", "\"크하하! 마라하드여, 그대의 피나는 충성과 위대한 전공은 짐이 높이 치하하노라! 비록 천한 평민의 몸이나, 이 엘븐하임의 새로운 국왕인 나 엘레리온과 나의 사랑스러운 왕비 나이리다를 위해 실로 훌륭한 검이 되어주었도다!\"", "w"], ["n", ["엘레리온이 보란 듯이 나이리다의 말을 가로채며, 그녀의 어깨를 더욱 강하게 끌어안았다. 남편의 위압적인 태도 앞에서, 한때 그토록 당차고 활발했던 나이리다는 그대로 입을 다문 채 죄인처럼 시선을 바닥으로 떨구었다. 그녀는 남편 앞에서 단 한마디의 변명도, 위로의 말조차 건네지 못했다.", "그리고 그 순간, 마라하드의 남아 있는 한쪽 눈동자가 천천히 아래로 향했다.\n고개를 숙인 나이리다의 두 손이 조심스럽게 감싸 쥐고 있는 아랫배. 화려한 왕비의 드레스 위로, 이미 다른 사내의 새 생명을 품어 완만하게 불러와 있는 그녀의 배를 확인한 순간—마라하드의 머릿속에서 무언가가 끊어지는 소리가 났다."]], ["q", "\"소인... 마라하드.\"", "w"], ["n", ["얼마나 시간이 흘렀을까. 피투성이 갑옷을 입은 사내는 천천히, 기계처럼 한쪽 무릎을 꿇고 머리를 조아렸다.\n자신의 부서진 자아와 미쳐버릴 것 같은 고통을 틀어막기 위해, 그의 심장이 그 자리에서 영원히 얼어붙었다. 일말의 감정도, 온기도 남아 있지 않은 극도로 차갑고 공허한 목소리가 바닥을 기었다."]], ["q", "\"...폐하와 왕비 마마께, 승전을 보고드립니다.\"", "w"], ["n", ["목숨을 바쳐 지켜낸 조국과 연인에게 철저히 찬탈당한 그날, 마라하드의 세상은 산산조각이 나 무너져 내렸다."]]]},
 sylviel:{title:"실비엘의 세상",kind:'main',theme:'forest',scene:[["n", ["몇 년 전,"]], ["img", "R008.EVENT.1.webp"], ["n", ["눈부신 햇살이 쏟아지던 실반도르의 공중정원.\n노란 리본으로 양갈래 머리를 묶은 실비엘은 제 옆을 둥실 떠다니는 세계수의 정령, 엘드랏실을 향해 입술을 삐죽 내밀었다."]], ["q", "\"아 진짜, 엘드랏실! 할마마마의 고리타분한 예법 수업은 정말 질색이라니까? 내가 대사제장이지 무슨 목각 인형인 줄 아나 봐!\"", "w"], ["n", ["아이답게 투정을 부리며 정원 산책로를 통통 걸어가던 그때였다. 무성하게 우거진 대리석 기둥 너머의 수풀에서, 물기가 잔뜩 섞인 기묘하고 끈적한 마찰음이 바람을 타고 흘러나왔다."]], ["q", "\"응? 저기서 무슨 소리가...\"", "w"], ["n", ["호기심에 눈을 동그랗게 뜬 실비엘이 소리가 나는 쪽으로 발걸음을 옮기려 하자, 기척을 읽은 엘드랏실의 얼굴이 하얗게 질렸다."]], ["q", "\"앗, 실비엘! 저, 저쪽은 가시면 안 됩니다! 저기 분수대 쪽에 아주 예쁜 꽃이 피었는데, 제게 먼저 보여주기로 하셨잖아요!\"", "w"], ["n", ["엘드랏실이 당황하며 반투명한 날개옷으로 시야를 가리려 애썼지만, 오히려 그 서툰 만류가 어린 소녀의 오기를 자극했다. 엘드랏실의 품을 쏙 빠져나간 실비엘이 아름드리 나무 기둥 뒤에 숨어 소리의 진원지를 훔쳐본 순간, 그녀의 노란 눈동자가 지진이라도 난 듯 잘게 흔들렸다."]], ["img", "R008.EVENT.2.webp"], ["n", ["그곳에는 세상에서 가장 자상하고 위엄 넘치던 아버지 엘레리온이 서 있었다. 그리고 그의 품에 뱀처럼 매달려 입술을 포개고 설교를 나누고 있는 여인은 어머니가 아닌, 고모 아스텔리아였다. 타액이 은실처럼 늘어지며 혀가 뒤엉키는 적나라한 밀회. 심지어 엘레리온의 목덜미를 감싸 안은 아스텔리아는 나무 뒤에 숨은 조카와 눈이 마주쳤음에도, 오히려 실비엘을 보며 보란 듯이 눈웃음을 치고는 더욱 깊숙이 혀를 밀어 넣었다."]], ["img", "R008.EVENT.3.webp"], ["q", "\"실비엘! 안 돼요, 보지 마세요! 실비엘...!\"", "w"], ["n", ["등 뒤에서 엘드랏실이 애타게 소리쳤으나, 머릿속이 새하얗게 증발해 버린 실비엘의 귓가에는 윙윙거리는 이명 외엔 아무것도 들리지 않았다."]], ["img", "R008.EVENT.4.webp"], ["n", ["그로부터 며칠 후, 모두가 잠든 깊은 밤.\n실반도르의 어두운 복도를 홀로 걷는 실비엘의 작은 어깨는 무겁게 내려앉아 있었다. 며칠 밤을 꼬박 앓으며 고민한 끝에 내린 결론은 하나뿐이었다. 이 끔찍한 비밀을 홀로 감당할 수는 없다. 세상에서 가장 고결하고 다정한 어머니에게만은 사실을 털어놓고 위로를 받아야만 했다."]], ["img", "R008.EVENT.5.webp"], ["n", ["거대한 어머니의 침실 문 앞에 선 실비엘은 작게 심호흡을 한 뒤, 떨리는 손등을 들어 조심스레 문을 두드리려 했다.\n하지만 그녀의 주먹이 문짝에 닿기도 전에, 안에서 먼저 철컥 소리가 나며 문이 열렸다.", "문틈 너머의 노란 불빛을 등지고 걸어 나온 이는 사랑하는 어머니가 아니었다. 무거운 갑옷 대신 가슴팍이 훤히 풀어헤쳐진 가벼운 검은 셔츠 차림의 사내, 친위대 기사단장 마라하드였다. 심지어 그의 굵은 목덜미에는 방금 찍힌 듯 선명하고 붉은 입술 자국이 어지럽게 남아 있었다."]], ["img", "R008.EVENT.6.webp"], ["q", "\"다, 당신이 왜 여기서 나오는 거야... 여긴 어머니의...\"", "w"], ["n", ["실비엘이 경악으로 숨을 들이켜며 뒷걸음질 쳤다. 그러나 마라하드는 변명 한마디 하지 않고, 그저 알 수 없는 아련함과 씁쓸함이 뒤섞인 눈빛으로 가만히 그녀를 내려다볼 뿐이었다. 예전부터 자신을 볼 때마다 짓던 저 기분 나쁜 눈빛. 그 침묵이 실비엘의 이성을 끝내 폭발시켰다."]], ["q", "\"사용인을 부르기 전에 당장 여기서...!\"", "w"], ["n", ["실비엘이 마라하드의 가슴팍에 삿대질을 하며 비명처럼 소리치던 찰나였다. 열린 문틈 너머, 흐트러진 침대 시트 위에서 나른하게 몸을 일으킨 백발의 여인이 이쪽을 바라보며 나긋나긋하게 속삭였다."]], ["img", "R008.EVENT.7.webp"], ["q", "\"마라하드... 누가 왔나요...?\"", "w"], ["n", ["평생 단 한 번도 들어본 적 없는, 열기와 쾌락에 푹 젖어 있는 어머니의 달콤한 음성.\n그날 밤, 실비엘이 믿고 사랑했던 완벽한 세상은 산산조각이 나 무너져 내렸다."]]]},
 e007:{title:"루카의 정체",kind:'main',theme:'abyss',open:{"corrupt":{"steps":[["n",["『루카(C061)의 타락 게이지가 100/100에 도달했습니다.』\n『처리를 선택하십시오: [유지] / [마인 전생] / [타락]』"]],["n",["'드디어 끝났다. 원작에도 없던 이 정체불명의 여우 같은 년... 도대체 왜 볼 때마다 등골이 서늘했는지 모르겠지만, 이제 내 완벽한 노예로 만들면 이 유곽의 자금줄과 정보망은 전부 내 거다.'","{{user}}는 승리의 도취감에 젖어 입꼬리를 비틀어 올렸다. 그는 일말의 망설임도 없이 손을 뻗어 [타락]을 선택했다."]],["fx"],["sfx","우우웅―!"],["n",["{{user}}의 발밑에서 검붉고 역겨운 타락의 마기가 뱀처럼 피어올라, 침구 위에 쓰러져 있던 루카의 온몸을 휘감았다. 이제 그녀의 도덕과 자아는 박살 나고, 피부 위로 음란한 마성의 문양이 새겨지며 오직 고블린만을 섬기는 충실한 개로 다시 태어날 터였다.","적어도, {{user}}가 알고 있는 이 세계의 '시스템 상식'으로는 그래야만 했다."]],["sysfail"],["q","\"...어?\"","w"],["n",["{{user}}의 입에서 얼빠진 파열음이 새어 나왔다.","루카의 몸을 집어삼켰던 시커먼 마기가 마치 보이지 않는 거대한 벽에 부딪힌 것처럼 힘없이 흩어져 사라졌다. 음란한 문양도, 마력의 변이도 일절 일어나지 않았다.","침묵이 방 안을 짓눌렀다."]],["img","E007.EVENT.1.webp"]],"lead":"바닥에 누워 있던 루카가 천천히 고개를 들었다."},"reborn":{"steps":[["n",["『루카(C061)의 타락 게이지가 100/100에 도달했습니다.』\n『처리를 선택하십시오: [유지] / [마인 전생] / [타락]』"]],["n",["'드디어 끝났다. 원작에도 없던 이 정체불명의 여우 같은 년... 도대체 왜 볼 때마다 등골이 서늘했는지 모르겠지만, 아예 인간으로서의 자아를 싹 지우고 내 충실한 마족 하수인으로 다시 태어나게 해 주마.'","{{user}}는 승리의 도취감에 젖어 입꼬리를 비틀어 올렸다. 그는 일말의 망설임도 없이 손을 뻗어 [마인 전생]을 선택했다."]],["fx"],["sfx","우우웅―!"],["n",["{{user}}의 발밑에서 검붉고 농밀한 마기가 뿜어져 나와, 침구 위에 쓰러져 있던 루카의 온몸을 거대한 검은 고치 형태로 감싸 안았다. 이제 저 고치 안에서 인간의 나약한 육체와 영혼이 녹아내리고, 오직 고블린 왕만을 섬기는 새로운 마족으로 재구축될 터였다.","적어도, {{user}}가 알고 있는 이 세계의 '시스템 상식'으로는 그래야만 했다."]],["sfx","빠아아직―!"],["sysfail"],["q","\"...어?\"","w"],["n",["{{user}}의 입에서 얼빠진 파열음이 새어 나왔다.","루카를 감싸고 있던 검은 마기의 고치에 기괴한 균열이 가더니, 마치 내부에서 보이지 않는 거대한 손이 찢어발기기라도 한 것처럼 산산조각 나며 흩어져 사라졌다. 육체의 변이도, 마족으로의 재탄생도 일절 일어나지 않았다.","침묵이 방 안을 짓눌렀다."]],["img","E007.EVENT.1.webp"]],"lead":"바닥에 누워 있던 루카가 천천히 고개를 들었다."},"spare":{"steps":[["n",["『루카(C061)의 타락 게이지가 100/100에 도달했습니다.』\n『처리를 선택하십시오: [유지] / [마인 전생] / [타락]』"]],["n",["'잠깐... 기다려 봐.'","승리의 도취감에 젖어 손을 뻗으려던 {{user}}의 손끝이 허공에서 멈칫했다. 아랫배의 열기가 가라앉자, 하드코어 게이머 특유의 냉정한 직감과 의구심이 고개를 들었다."]],["n",["'이 여자, 원작 데이터에는 아예 존재하지 않던 이레귤러야. 처음 봤을 때부터 말도 안 되게 기분 나쁜 위화감이 있었다고. 정체도 모르는 녀석에게 섣불리 내 마기나 힘을 섞었다가 무슨 역풍을 맞을지 몰라. 굳이 힘을 쓸 필요 없겠지. 일단 현상 유지로 두고 정보를 캐내는 게 안전해.'","{{user}}는 신중하게 눈을 가늘게 뜨며 [유지]를 선택했다."]],["n",["시스템 창이 조용히 닫혔다. 타락의 마기를 주입하지 않았으니, 루카는 이성이 붕괴된 채 단순한 쾌락의 노예이자 포로로 남아 있어야 정상이었다.","침묵이 방 안을 감쌌다."]],["img","E007.EVENT.1.webp"]],"lead":"그때, 바닥에 널브러져 있던 루카가 천천히 고개를 들었다."}},scene:[["n",["{{user}}의 등줄기를 타고 얼음장 같은 소름이 쫙 끼쳤다. 방금 전까지 쾌락에 겨워 풀려 있던 그녀의 얼굴이, 마치 처음부터 아무 일도 없었다는 듯이 완벽할 정도로 평온하고 차갑게 가라앉아 있었기 때문이다. 가쁜 숨소리조차 멎어 있었다. 방금 전까지의 그 치열했던 교미와 절정, 흐트러진 모습은 전부 완벽하게 계산된 '연기'이자 거짓말이었다."]],["n",["{{user}}가 당황하여 뒷걸음질을 치려던 바로 그 순간이었다.","항상 실눈을 뜬 채 온화하고 자애로운 미소만을 짓고 있던 루카의 눈꺼풀이, 스르륵 위로 올라갔다."]],["img","E007.EVENT.2.webp"],["n",["숨이 턱 막혔다.","활짝 열려 드러난 그녀의 두 눈. 거기에는 인간이나 평범한 수인의 눈동자가 아닌, 가로로 길게 찢어진 기괴하고 황금빛으로 빛나는 '산양의 눈동자'가 박혀 있었다."]],["sfx","우우우웅―!"],["n",["그 눈과 마주치는 순간, {{user}}는 자신의 심장이 멎는 듯한 원초적인 공포에 사로잡혔다. 루카의 몸에서 뿜어져 나온 것은 타락의 마기 따위와는 차원이 다른, 공간 자체를 뒤틀어버릴 듯한 끔찍하고 이질적인 암흑의 힘이었다. 처음 그녀를 보았을 때부터 본능적으로 느꼈던 그 '심연을 들여다보는 듯한 불길함'의 정체가 지금 눈앞에서 실체를 드러내고 있었다."]],["q","\"아하... 불쌍하신 분.\"","y"],["n",["루카가 입꼬리를 길게 찢으며 소름 끼치는 미소를 지었다."]],["q","\"감히 그 알량한 힘으로 저를 지배하려 하셨나요? 후훗, 덕분에 아주 재미있는 구경을 했답니다.\"","y"],["n",["그녀의 목소리는 평소처럼 달콤했지만, 그 안에 담긴 것은 벌레를 내려다보는 초월자의 오만함과 조롱이었다. {{user}}는 본능적으로 단검을 뽑으려 했지만, 사지가 돌처럼 굳어 손가락 하나 까딱할 수 없었다."]],["img","E007.EVENT.3.webp"],["n",["루카는 공포에 질려 얼어붙은 {{user}}를 향해 마지막으로 짙은 비웃음을 날렸다."]],["q","\"재미 있는 유희였어요. 하지만 다음번에도 이렇게 될꺼라고 생각하진 마시길...\"","y"],["q","\"흥!\"","y"],["n",["그리고 다음 순간, 그녀의 육체가 마치 검은 그림자나 진흙처럼 스르륵 녹아내리더니, 방 안의 어둠 속으로 흔적도 없이 완전히 소멸해 버렸다.","텅 빈 화려한 방 안에는 오직 달콤한 우유 향기만이 기괴한 잔향처럼 떠돌고 있었다."]],["scroll","Evt007.webp"],["n",["빛 하나 존재하지 않는 칠흑 같은 심연 속에서, 방금 전까지 베르덴드의 유곽에 있었던 루카가 누군가의 앞에 공손하게 무릎을 꿇고 있었다.","그녀의 앞에는 한 여인이 서 있었다. 어둠에 가려 얼굴의 윤곽은 제대로 보이지 않았으나, 칠흑 속에서 형형하게 빛나는 한 쌍의 '황금빛 산양의 눈동자'만큼은 뚜렷하게 존재감을 드러내고 있었다. 그 여인에게서 뿜어져 나오는 사악함과 불길함은 루카의 그것과는 비교조차 할 수 없을 만큼 초월적이고 아득했다."]],["img","E007.EVENT.4.webp"],["q","\"어머니. 보고드립니다.\"","y"],["n",["루카가 경외심으로 가득 찬 목소리로 고개를 숙였다. 그녀는 자신이 방금 겪은 일—초록색 피부를 가진 기괴한 돌연변이 고블린의 외형과 그가 가진 '마왕의 씨앗'의 편린, 여자를 타락시키는 기이한 권능, 그리고 수컷으로서의 교미 능력과 정력에 이르기까지—모든 것을 어둠 속의 여인에게 세세하게 보고했다.","보고를 끝까지 들은 여인의 입가에 옅고 부드러운 미소가 번졌다."]],["q","\"고생했으니 이만 나에게 돌아오렴.\"","y"],["n",["나긋나긋하고 자애로운 어머니의 목소리였다."]],["img","E007.EVENT.5.webp"],["q","\"네, 어머니.\"","y"],["n",["루카의 얼굴에 황홀경에 가까운 기쁨이 피어올랐다. 대답과 동시에 루카의 아름다운 육체가 형태를 잃고 시커먼 진흙과 기괴한 촉수 덩어리로 변이하더니, 마치 처음부터 하나였던 것처럼 앞에 서 있는 여인의 몸속으로 스르륵 흡수되어 사라졌다.","루카는 독립된 개체가 아니었다. 눈앞의 이 초월적인 '어머니'가 세상을 관찰하기 위해 떼어놓았던 하나의 분신이자 단말기에 불과했던 것이다."]],["pan","E007.EVENT.6.webp","E007.EVENT.7.webp",["홀로 남은 여인은 루카가 전해준 '돌연변이 고블린'에 대한 기억과 감각을 음미하듯, 어둠 속에서 의미심장한 미소를 지어 보였다. 마치 머지않은 미래에 있을 그 기묘한 수컷과의 조우를 기약하는 듯한 눈빛이었다.","이윽고 그녀의 자태마저 깊은 심연의 어둠 속으로 천천히 가라앉으며 사라져 갔다."]]]},
 gs:{title:"고블린 슬레이어",kind:'main',theme:'forest',scene:[["n", ["기이한 빛무리가 걷히고 정신을 차렸을 때, 익숙했던 변방의 평원은 온데간데없었다.", "하늘을 가릴 듯 빽빽하게 우거진 낯선 수종(樹種)의 거목들과, 축축하게 젖어 썩어가는 낙엽 냄새가 진동하는 울창한 삼림. 명백히 자신들이 있던 세계의 숲이 아니었다."]], ["img", "GS_EVENT2.webp"], ["q", "\"여, 여긴 대체 어디죠...? 분명 방금 전까지만 해도 마을 외곽을 순찰하고 있었는데...\"", "w"], ["n", ["여사제가 하얗게 질린 얼굴로 지팡이를 두 손으로 꼭 쥔 채 주변을 두리번거렸다. 신성한 기운마저 어딘가 이질적으로 흐르는 낯선 공기에 그녀의 가녀린 어깨가 잘게 떨리고 있었다."]], ["q", "\"하아?! 이게 대체 무슨 일이야! 야, 오크볼그! 너 또 무슨 이상한 마법 두루마리라도 잘못 건드린 거 아니야?!\"", "w"], ["n", ["엘프 궁수가 기다란 귀를 쫑긋거리며 신경질적으로 활시위를 튕겼다. 당황스러움을 감추려 애쓰며 날 선 목소리를 내는 그녀를 보며, 옆에 서 있던 드워프 도사가 수염을 쓰다듬으며 껄껄 웃었다."]], ["img", "GS_EVENT4.webp"], ["q", "\"크하하! 진정하라고, 모루야! 저 녀석이 아무리 무모해도 우리 다섯을 통째로 다른 세상으로 날려버릴 재주는 없잖나. 그나저나 이 숲의 나무들, 꽤나 단단해 보이는 게 영험한 기운이 도는군 그래. 어이, 귀가 길어서 방향 감각도 남다를 텐데 어디로 가야 할지나 좀 찍어보지 그래?\"", "w"], ["q", "\"누가 모루라는 거야, 이 술통 영감탱이야! 지금 농담이 나와?!\"", "w"], ["n", ["엘프가 얼굴을 붉히며 발을 구르는 사이에도, 단 한 사람만은 이 기괴한 초현실적 사태에 조금도 동요하지 않았다.", "고블린의 피와 오물로 덕지덕지 더럽혀진 낡은 가죽 갑옷과 사슬 갑옷. 투구 틈새로 번뜩이는 안광은 이 세계의 풍경이나 전이의 원인이 아닌, 오직 바닥의 흙먼지와 수풀의 꺾인 흔적만을 집요하게 훑고 있었다."]], ["img", "GS_EVENT3.webp"], ["n", ["그의 묵묵한 등 뒤로, 거대한 체구의 리자드맨 승려가 발소리를 죽이며 조용히 다가왔다. 그는 긴 꼬리를 낮게 깔고 경계 태세를 유지한 채, 무릎을 굽히고 땅바닥을 조사하는 동료를 향해 낮게 물었다."]], ["q", "\"고블린 슬레이어 공. 소생의 눈에는 그저 짐승들이 지나간 길로만 보입니다만... 혹시 무언가 알아내신 것이 있으십니까?\"", "w"], ["n", ["소란스럽게 투덜거리던 엘프와 드워프, 그리고 불안해하던 여사제의 시선이 일제히 한곳으로 모였다.", "고블린 슬레이어는 대답 대신 장갑 낀 손으로 빽빽한 수풀 사이를 헤쳤다. 축축한 진흙 바닥 위, 어른의 손바닥보다도 작은 기형적인 발자국 몇 개와 역겨운 배설물의 흔적이 찍혀 있었다.", "손가락 끝으로 흙의 습도를 확인한 그는, 천천히 몸을 일으켜 뒤를 돌아보았다. 차갑고 메마른 철제 투구 너머로, 감정이 완전히 거세된 나직한 목소리가 숲의 정적을 갈랐다."]], ["img", "GS_EVENT5.webp"], ["q", "\"고블린 이다.\"", "w"], ["full", "GS_EVENT1.webp"]]},
 elixir:{title:"나무 녀석이 어쨌다고?",kind:'main',theme:'forest',scene:[["img", "R008.EVENT2.0.webp"], ["n", ["대리석 성벽과 화려한 궁정이 무너져 내린 엘븐하임의 지하.\n{{user}}은 축축하고 서늘한 한기가 감도는 나선 계단을 밟으며 성 지하 가장 깊은 곳으로 내려섰다. 지상에서 벌어졌던 치열한 혈투의 잔향조차 닿지 않는 완벽한 정적."]], ["n", ["동굴 전체를 집어삼킬 듯 뻗어 있는 거대한 뿌리들. 엘프들의 신앙이자 어머니라 불리던 세계수 엘드랏실의 심장부였다. 뿌리들이 얽혀 만든 거대한 천연 제단 한가운데, 어둠 속에서도 신비로울 정도로 영롱한 푸른빛을 뿜어내는 샘물이 고여 있었다.", "물방울이 수면에 떨어질 때마다 은은한 파문과 함께 농밀한 생명력이 공기 중으로 피어올랐다."]], ["n", ["*'……이게 바로 그거로군.'*"]], ["n", ["{{user}}의 눈동자가 이채를 띠었다. 원작 '데몬즈 판타지아'를 수없이 클리어했던 기억 속 데이터가 선명하게 뇌리를 스쳤다."]], ["sys", "[아이템: 회춘의 비약 (Elixir of Rejuvenation)]", ["원작 게임 내 효과: 아군 단일 개체의 HP 및 모든 상태 이상 100% 완전 회복.", "시스템/설정상 효과: 노화되거나 변질된 육체의 시간을 전성기의 형태로 강제 역행시키는 엘프 왕실의 비보."]], ["n", ["단순한 포션 한 병으로 취급하기엔 지닌 가치와 설정이 너무도 파격적인 물건이었다.\n엘븐하임을 장악한 자만이 손에 쥘 수 있는 궁극의 전리품."]], ["n", ["*'단순한 회복 포션으로 쓰기엔 아깝지.'*"]], ["q", "\"자…… 이걸 어떻게 써먹어야 할까...\"", "w"], ["n", ["시선은 대지를 벗어나, 구름조차 발밑에 두지 못하는 아득한 창공의 정점.\n신성한 황금빛 기둥들이 끝없이 늘어선 천상의 회랑으로 전환된다."]], ["img", "R008.EVENT2.1.webp"], ["n", ["그곳에는 속세의 필멸자들이 우러러보는 최상위 천사이자, 이 세계의 질서와 법을 엄격히 수호하는 '정의의 대천사' 제스티엘이 있었다. 그러나 평소 지상과 마족들을 내려다보며 짓던 오만하고 서슬 퍼런 위엄은 온데간데없었다."]], ["sfx", "털썩."], ["n", ["순백의 거대한 날개를 바닥에 질질 끌며, 제스티엘은 차가운 황금 바닥 위에 엎드려 사시나무 떨듯 전신을 떨고 있었다.\n이마가 바닥에 부딪혀 피가 배어 나올 정도로 깊게 조아린 채, 그녀는 감히 고개조차 들지 못했다."]], ["img", "R008.EVENT2.2.webp"], ["n", ["그녀의 눈앞에는 형체조차 분간할 수 없는, 그야말로 **'빛 그 자체'**라 불러야 마땅할 초월적인 존재가 군림하고 있었다.\n바라보는 것만으로 영혼이 불타 재가 될 것 같은 절대적인 권능. 시작의 마을이 함락되던 날, 단 한 번의 손짓으로 모든 것을 지워버리고 {{user}}을 빈사 상태로 몰아넣었던 바로 그 '숙적'의 본체였다."]], ["n", ["소름 끼치도록 투명하고 아름답지만, 바닥 모를 경멸과 권태가 짙게 깔린 나지막한 목소리가 허공을 짓눌렀다."]], ["q", "\"그래서…….\"", "y"], ["n", ["공간 전체가 잘게 진동했다."]], ["q", "\"나무 녀석이…… 어쨌다고?\"", "y"], ["n", ["제스티엘의 숨이 턱 막혔다. 심장이 쪼그라들다 못해 터져버릴 것 같은 압도적인 공포에, 대천사의 창백한 입술 사이로 간신히 떨리는 신음만이 새어 나왔다."]], ["q", "\"그, 그것이…… 하계의…… 벌레만도 못한 고블린 놈들이……\"", "w"], ["tbc", "To be continue..."]]},
 crossroad:{title:"크로스로드",kind:'main',text:"시작의 마을을 뒤로하고 공간 이동을 통해 새롭게 당도한 곳은, 아드리아 왕국 중부 상업과 교역의 심장부라 불리는 거대 성곽 도시 ‘크로스로드(Cross Road)’였다.\n\n지하 수로와 연결된 둥지 입구 너머로 모습을 드러낸 도시의 전경은 시골 마을과는 차원이 다른 위용을 자랑했다. 사방을 둘러싼 거대하고 두꺼운 회색빛 석조 성벽 위로는 철갑을 두른 경비병들이 장창(Pike)과 쇠뇌로 무장한 채 쉴 새 없이 성곽을 순찰하고 있었다. 성문 밖 가도에는 대륙 각지에서 몰려든 상단들의 마차와 호위 용병들이 끝없는 행렬을 이루었고, 성벽 안쪽의 상업 지구와 여관 거리에서는 수천 명의 인파가 내뿜는 열기와 소음이 하늘을 찌를 듯 피어올랐다.\n\n그러나 그 화려한 번영의 이면에는 극단적인 명암이 드리워져 있었다. 도시 중심부의 시청과 대교역소, 그리고 부유층의 저택들이 자리한 구역은 넓고 쾌적한 부지 위에 삼엄한 경비가 펼쳐져 있었으나, 성벽 외곽으로 밀려난 빈민가는 숨이 막힐 정도로 좁은 판잣집들이 다닥다닥 붙어 악취와 질병, 범죄의 온상이 되어 있었다. 영주 대신 막대한 자본으로 시장(Mayor)의 자리에 오른 거상 기드온이 지배하는 이 도시는, 모든 것이 돈과 숫자로 환산되는 철저하고도 냉혹한 자본의 요새였다.\n\n***\n\n같은 시각, 크로스로드에서 가장 화려하고 삼엄한 경비를 자랑하는 기드온의 대저택 집무실.\n\n최고급 융단이 깔리고 금박 장식이 빛나는 넓은 집무실 안에는 무거운 침묵만이 감돌고 있었다. 정교하게 조각된 참나무 책상 뒤에 앉은 시장 기드온은, 깃털 펜을 쥔 흰 장갑 낀 손만을 사각거리며 눈앞에 쌓인 서류 더미를 처리하는 데에만 열중하고 있었다. 그의 짙은 갈색 머리카락 아래로 비치는 차가운 푸른 눈동자는 단 한 번도 맞은편의 방문객을 향하지 않았다.\n\n집무실 한편의 고급 손님용 소파에는 동방의 붉은 치파오를 입은 한 소녀—유하오란이 앉아 있었다. 일가족을 몰살한 맹독의 원료인 ‘마족의 뿔’ 밀매업자를 추적해 동방 ‘롱(Long)’ 제국에서 바다를 건너온 제41황녀였다. 그러나 기드온은 그녀를 투명 인간 취급하며 철저히 무시했고, 그의 곁에 서 있는 검은 고양이 수인 메이드 네라는 지루한 듯 입을 벌려 하품을 하면서도 날카로운 노란 눈동자로 유하오란의 일거수일투족을 경계하고 있었다.\n\n[img|C004.EVENT.1.png]\n\n한 시간, 두 시간... 벽시계의 초침 소리가 유하오란의 인내심을 조금씩 갉아먹었다. 팔짱을 낀 채 다리를 꼬고 앉아 분노를 삭이던 유하오란은, 결국 한계에 달한 듯 자리를 박차고 일어났다. 검은 스파이크 너클이 장착된 그녀의 주먹이 부르르 떨렸다. 그녀는 거침없는 걸음으로 기드온의 책상 앞까지 성큼성큼 걸어가 책상 상판을 짚으며 거세게 항의했다.\n\n\"언제까지 기다리게 할 생각이야?\"\n\n집무실의 공기를 가르는 카랑카랑한 목소리. 그제야 기드온은 움직이던 깃털 펜을 멈추고 천천히 잉크병에 꽂아 넣었다. 그는 등을 의자 등받이에 기대며, 마치 성가신 파리라도 보는 듯한 시선으로 유하오란을 올려다보았다.\n\n[img|C004.EVENT.2.png]\n\n기드온은 작게 한숨을 내쉬더니, 입꼬리만을 비스듬히 올리며 어이가 없다는 듯 비릿한 미소를 지었다.\n\n\"...그래, 무슨 용무였었지?\"\n\n사람의 속을 뒤집어 놓는 그 오만한 태도에 유하오란의 미간이 일그러진 순간, 기드온의 옆을 지키고 서 있던 메이드 네라가 무심하고 나른한 목소리로 대신 대답했다.\n\n\"마족의 뿔 관련 이에요.\"\n\n\"언제?\"\n\n기드온이 짧게 묻자, 네라는 아무런 말 없이 자신의 품 안에서 미리 정리해 두었던 서류철 중 하나를 꺼내 기드온의 책상 위로 조용히 건넸다. 서류를 훑어보는 기드온의 태연자약한 모습에, 유하오란은 그동안 억눌러왔던 피 맺힌 울분을 참지 못하고 버럭 소리를 질렀다.\n\n\"내가 모를 줄 알아? 당신 때문에 내 가족들은! 당신이 판매한 그 독 때문에!\"\n\n어머니와 형제들이 피를 토하며 죽어가던 끔찍한 밤의 기억이 그녀의 갈색 눈동자를 붉게 물들였다. 그러나 그녀의 절규에도 기드온의 표정은 미동조차 하지 않았다. 오히려 그는 서류를 덮으며 정말로 황당하다는 듯 차갑게 코웃음을 쳤다.\n\n\"말은 똑바로 해야지. 내가 판매한 것은 독이 아니야.\"\n\n[img|C004.EVENT.3.png]\n\n기드온은 깍지 낀 두 손을 턱밑에 괴고는, 감정이 전혀 담기지 않은 상인의 목소리로 말을 이었다.\n\n\"마족의 뿔은 사용하기에 따라 다양한 용도로 이용 가능하지, 희귀한 도구 레어 아이템 그야말로 만능의 도구다. 거기다 구매한 도구를 어떻게 사용 하는지는 상인의 이해범위 밖이다.\"\n\n철저하게 책임을 회피하며 피해자의 고통을 단순한 상거래의 논리로 치부하는 파렴치한 궤변. 유하오란의 이성이 끊어지며 책상을 뛰어넘어 다시 한번 고함을 치려던 바로 그 찰나였다.\n\n콰아아아앙—!!\n\n집무실의 두꺼운 유리창이 깨질 듯이 덜컥거리고, 저택 전체와 거리 전체를 뒤흔드는 귀가 멀 것 같은 굉음이 도시 외곽에서부터 울려 퍼졌다.\n\n***\n\n시선은 거대한 굉음의 진원지, 크로스로드의 성벽 밖 평원으로 향한다.\n\n평화로워야 할 성벽 너머의 드넓은 평원 위에, 어느새 거대한 짐승의 가죽과 해골로 장식된 야만적인 군막들이 세워져 있었다. 그리고 그 막사들 앞에는 흉포한 기세를 뿜어내는 오우거 부족, ‘붉은 뿔 부족’의 대군이 대지를 시커멓게 뒤덮은 채 진열을 갖추고 있었다.\n\n[img|E005.EVENT.1.png]\n\n\"히, 히이이익...! 저, 저게 다 뭐야?! 오우거가 왜 저렇게 많아?!\"\n\n성벽 위 망루를 지키던 경비대장 한스와 경비병들은 눈앞에 펼쳐진 비현실적인 광경에 완전히 패닉에 빠졌다. 한스는 허리춤의 술통을 잡으려던 손조차 덜덜 떨며, 과거 동료 발터를 눈앞에서 잃었던 오우거 토벌전의 악몽에 사로잡혀 다리가 풀릴 지경이었다.\n\n평균 신장이 2미터를 훌쩍 넘어 저 높고 견고한 크로스로드의 성벽마저 낮아 보이게 만드는 거대한 오우거 무리. 그 압도적인 괴물들의 행렬 한가운데서, 유독 핏빛처럼 붉은 피부를 가진 거대한 아카오니—오우거 족장 바르가스가 묵직한 발걸음을 내딛으며 앞으로 걸어 나왔다.\n\n230cm에 달하는 암석 같은 근육질 거구를 자랑하는 바르가스는, 성벽 위에서 벌벌 떨고 있는 인간들을 보며 사나운 송곳니를 드러내고 비웃었다. 그리고는 발치에 박혀 있던, 성인 남성 수십 명도 들지 못할 터무니없이 거대한 바위를 마치 조약돌이라도 줍듯 한 손으로 가볍게 집어 들었다.\n\n\"크하하하핫—!!\"\n\n바르가스가 근육을 부풀리며 팔을 휘두르자, 거대한 바위가 포탄처럼 허공을 갈랐다.\n\n쿠구구구궁—! 콰아아앙!!\n\n바위는 크로스로드의 정면 성벽에 그대로 처박히며 끔찍한 파열음을 냈다. 돌조각과 파편이 비처럼 쏟아져 내리고 성벽 전체가 지진이 난 듯 흔들리자, 성벽 위의 경비병들은 비명을 지르며 바닥에 나뒹굴었다.\n\n[img|E005.EVENT.2.png]\n\n자욱하게 피어오르던 흙먼지가 바람에 조금씩 가라앉자, 바르가스는 거대한 가슴팍을 부풀려 잠시 숨을 고르더니 도시 전체가 떠나갈 듯한 우렁찬 목소리로 선전포고를 내질렀다.\n\n\"너희들의 도시를 내놓아라! 마음만 먹으면 너희를 모두 죽이고 차지할 수 있으나, 우리는 싸움을 매우 좋아한다. 도전자가 있다면 얼마든지 받아주마!\"\n\n고막을 찢는 듯한 괴물의 포효에 경비대장 한스는 창을 짚은 채 넋이 나가 입만 뻐끔거렸다. 공포에 질려 아무도 대답하지 못하는 인간들을 향해, 바르가스는 거대한 못 박힌 몽둥이를 어깨에 걸치며 계속해서 외쳤다.\n\n\"이기지 못해도 상관없다! 나는 강한 이를 매우 좋아하거든! 잠재력을 보이는 강인한 자 모두 부족으로 받아주마!\"\n\n[img|E005.EVENT.3.png]\n\n바로 그때, 바르가스의 뒤편에서 인간 마법사의 찢어진 로브를 걸치고 작은 지팡이를 쥔 오우거 메이지—부관 코르그가 다가와 바르가스의 귓가에 무언가를 나지막이 속삭였다. 코르그의 조언을 들은 바르가스는 금빛 눈동자를 번뜩이며 고개를 끄덕이더니, 다시 한번 성벽을 향해 쩌렁쩌렁하게 외쳤다.\n\n\"아아, 잊을뻔 했군! 도전자가 없다면 3일마다 재물을 바쳐라! 그렇지 않다면 너희들의 도시를 순식간에 묵사발로 만들어줄 것이다!\"\n\n외곽 평원을 지배한 붉은 뿔 부족의 족장 바르가스의 선전포고와 함께, 거대한 상업 도시 크로스로드에 피와 폭력의 전운이 무겁게 드리워지고 있었다."},
};
// imgFirst(EV 책): [이미지] 다음 글이 한 장 · 기본(이야기책): 글 다음 [이미지]가 한 장
function bookPages(text,imgFirst){
 text=winPack(String(text||''));
 const pages=[];let paras=[],cur='';
 const flush=img=>{if(paras.length||img)pages.push({img:img||'',paras});paras=[]};
 for(const block of text.split(/\n\s*\n/)){
  const t=block.trim();if(!t)continue;
  const m=t.match(/^\[img\|([^\]]+)\]$/);
  if(m&&imgFirst){if(paras.length||cur)flush(cur);cur=m[1].trim();continue}
  if(imgFirst&&/^\*{3,}$/.test(t)){flush(cur);cur='';continue}
  if(m){flush(m[1].trim());continue}
  if(/^\*{3,}$/.test(t)){flush('');continue}
  paras.push(t);
 }
 flush(imgFirst?cur:'');
 let last='';for(const p of pages){if(p.img)last=p.img;else if(last){p.img=last;p.prev=true}}
 return pages;
}
const ghEvent=n=>GH_BASE&&n?ghv(GH_BASE+'event/'+encodeURIComponent(n.replace(/\.[a-z0-9]+$/i,''))+'.'+IMG_EXT):'';
async function eventImg(n){
 const g=ghEvent(n);if(g&&await decodeImg(g))return g;
 const a=await assetURL(n).catch(()=>'');if(a&&await decodeImg(a))return a;
 return '';
}
function inlHTML(t){return esc(t).replace(/`([^`]+)`/g,'<b>$1</b>').replace(/\*\*([^*]+)\*\*/g,'<b>$1</b>').replace(/\*([^*]+)\*/g,'<i>$1</i>').replace(/\n/g,'<br>')}
/* 책 안 [타락|인물|라이벌] 버튼 — 지금 열린 책의 정보 (cbkPlay가 채움) */
let BKCTX=null;
const BKACT={E003:{k:'vamp',ko:'뱀파이어 타락',c:'a050ff'},E005:{k:'ogre',ko:'아카오니 타락',c:'e8402a'},E006:{k:'blight',ko:'블라이트 타락',c:'4fbe72'}};
function actHTML(c,e){
 if(!BKCTX)return '';
 const a=(BKCTX.acts||[]).find(x=>x.c===c&&x.e===e);if(!a||BKCTX.done.has(c+'|'+e))return '';
 const m=BKACT[e]||{ko:e+' 타락'};
 return `<div class="bk-act"><button class="bk-actb" data-a="act" data-v="${esc(c+'|'+e)}"><b>타락시킨다</b><small>${esc(a.n||c)} · ${esc(m.ko)}</small></button></div>`;
}
function paraHTML(t,i){
 if(/^\[WINDOW:/.test(t.trim()))return winHTML(t.trim());
 const am=t.trim().match(/^\[타락\|\s*([CS]\d+[A-Z]?)\s*\|\s*(E-?\d+)\s*\]$/);if(am)return actHTML(am[1],am[2]);
 const raw=t.replace(/[*`]/g,'').trim(),e=inlHTML(t),wholeI=/^\*[^*][\s\S]*\*$/.test(t)&&!/^\*\*/.test(t);
 if(/^`[^`]+`$/.test(t))return `<p class="sys">${esc(raw)}</p>`;                       // `[CONGRATULATIONS!]` → 시스템 창
 if(/^["“].*["”]$/s.test(raw))return `<p class="q">${e}</p>`;                          // 대사
 if(wholeI&&/^[‘'"]/.test(raw))return `<p class="th">${esc(raw)}</p>`;                 // *‘속마음’*
 if(raw.length<30&&(wholeI||(/[—!]$/.test(raw)&&!/[.?]/.test(raw))))return `<p class="sfx">${esc(raw)}</p>`; // *쾅—!*
 return `<p${i===0?' class="first"':''}>${e}</p>`;
}
/* ---------- 책장 로어북 (책장1, 책장2 …): Lua가 채팅 변수 cbk_이름 에 {t:제목, b:본문}을 넣어 둠 → 핑크 책으로 ----------
   한 줄 = 한 문단 · [img|이름] = 그림 (줄 중간에 있어도 따로 뺌) · 문단 사이에 단독으로 있는 "대사"는 대사 문단으로 */
const WIN_RE=/\[WINDOW(?:[:：]([^\]\n]*))?\]([\s\S]*?)\[\/WINDOW\]/g;
function winPack(t){return t.replace(WIN_RE,(_,ti,b)=>'\n\n[WINDOW:'+(ti||'').trim()+']'+b.trim().replace(/\r/g,'').replace(/\n+/g,'\u001e')+'[/WINDOW]\n\n')}
// 채팅 알림창(Lua WIN_IC · winKind)과 같은 표
const WIN_IC={'식량':'food','목재':'wood','나무':'wood','철':'iron','고철':'iron','철광석':'iron','마력':'mana','마나':'mana','체력':'hp','HP':'hp','경험치':'xp','EXP':'xp','병력':'army','고블린':'army'};
function winHTML(t){
 const m=t.match(/^\[WINDOW:([^\]]*)\]([\s\S]*)\[\/WINDOW\]$/);if(!m)return '';
 const rows=m[2].split('\u001e').map(l=>l.replace(/：/g,':').trim()).filter(Boolean).map(l=>{const kv=l.match(/^([^:]{1,40}):\s*(.+)$/);
  if(!kv)return `<div class="bk-win-p">${esc(l)}</div>`;const v=kv[2],c=/^\+/.test(v)?' class="up"':(/^[-−]/.test(v)?' class="dn"':'');
  const wi=WIN_IC[kv[1].trim()];return `<div class="bk-win-r">${wi?`<i style="background-image:var(--i-${wi})"></i>`:''}<span>${esc(kv[1].trim())}</span><b${c}>${esc(v)}</b></div>`}).join('');
 const wt=m[1].trim(),wk=/획득|보상|약탈|전리품/.test(wt)?' bk-win-get':/전투|습격|침공|교전/.test(wt)?' bk-win-war':'';
 return `<div class="bk-win${wk}"><div class="bk-win-h"><b>${esc(wt||'상태창')}</b></div>${rows}</div>`;
}
function cbkText(b){
 let t=String(b||'').replace(/\r/g,'');
 const W=[];t=t.replace(WIN_RE,m=>'\n\u0002'+(W.push(m)-1)+'\u0003\n');
 t=t.replace(/[ \t]*(\[img\|[^\]]+\])[ \t]*/g,'\n$1\n');
 t=t.replace(/[ \t]*(\[타락\|[^\]]+\])[ \t]*/g,'\n$1\n');
 t=t.replace(/(^|[ \t])(["“][^"”\n]+["”])(?=[ \t]|$)/gm,'\n$2\n');
 return winPack(t.split('\n').map(x=>x.trim()).filter(Boolean).join('\n\n').replace(/\u0002(\d+)\u0003/g,(_,i)=>W[+i]));
}
/* ---------- 책장에서 연 책: 도트 표지가 나와 옆으로 펼쳐진 뒤 책 화면으로 ---------- */
let autoOpen=false;
const SBI_EN={main:'CHRONICLES',hero:'THE HERO',back:'HIDDEN PAGES'};
async function shelfIntro(cat,title){
 if(!SBI_EN[cat])return;
 ensureHead();
 document.body.innerHTML=`<div class="sbi sbi-${cat}"><div class="sbi-dim"></div><div class="sbi-p"><div class="sbi-b"><div class="sbi-pg"><em>${SBI_EN[cat]}</em><b>${esc(title||'')}</b><i></i></div><div class="sbi-sp"></div><div class="sbi-fl"><div class="sbi-fr"></div><div class="sbi-bk"></div></div></div></div></div>`;
 await host.showContainer('fullscreen');
 await new Promise(r=>setTimeout(r,1650));
 const el=document.querySelector('.sbi');if(el)el.classList.add('out');
 await new Promise(r=>setTimeout(r,380));
}
async function cbkData(key){
 const name=key.slice(3);
 const ci=await host.getCurrentCharacterIndex(),ch=await host.getCurrentChatIndex();
 const chat=await host.getChatFromIndex(ci,ch);
 const raw=chat&&chat.scriptstate&&chat.scriptstate['$cbk_'+name];
 let d=null;try{d=JSON.parse(raw)}catch{}
 return d&&d.b?{title:String(d.t||name),text:d.b,acts:Array.isArray(d.acts)?d.acts:[]}:null;
}
// 책 안 버튼 → 채팅 변수 dm_bkact 에 남김 (Lua가 다음 실행 때 적용). 운명 선택과 같은 저장 방식
let actBusy=false;
async function actClick(btn){
 if(actBusy||!BKCTX)return false;actBusy=true;
 const [c,e]=String(btn.dataset.v||'').split('|');
 try{
  const ci=await host.getCurrentCharacterIndex(),ch=await host.getCurrentChatIndex();
  const chat=await host.getChatFromIndex(ci,ch);if(!chat)throw Error('채팅을 찾지 못했어요');
  if(chat.isStreaming)throw Error('AI 답변이 끝난 뒤 눌러 주세요');
  const next=JSON.parse(JSON.stringify(chat));next.scriptstate=next.scriptstate||{};
  const v=JSON.stringify({k:BKCTX.key,c,e,t:Date.now()});
  next.scriptstate['$dm_bkact']=v;
  await host.setChatToIndex(ci,ch,next);
  const chk=await host.getChatFromIndex(ci,ch);
  if(!chk||!chk.scriptstate||chk.scriptstate['$dm_bkact']!==v)throw Error('저장 권한이 거부됐어요. 새로고침 뒤 다시 누르고 확인 창에서 YES를 눌러 주세요');
  BKCTX.done.add(c+'|'+e);
  const a=(BKCTX.acts||[]).find(x=>x.c===c&&x.e===e)||{};
  BKCTX.fx={kind:(BKACT[e]||{}).k,name:a.n||c,ko:(BKACT[e]||{}).ko||'타락',col:(BKACT[e]||{}).c||'c490e8'};
  return true;
 }catch(er){err('bkact',er);const sm=btn.querySelector('small');if(sm)sm.textContent=String(er.message||er);return false}
 finally{actBusy=false}
}
// 이미 타락했거나(상태 G) 반영 대기 중이면 버튼을 그리지 않음
async function actDoneSet(acts){
 const done=new Set();
 try{
  const ci=await host.getCurrentCharacterIndex(),ch=await host.getCurrentChatIndex();
  const chat=await host.getChatFromIndex(ci,ch);const ss=(chat&&chat.scriptstate)||{};
  let G=null;try{G=JSON.parse(ss['$G']||'null')}catch{}
  let P=null;try{P=JSON.parse(ss['$dm_bkact']||'null')}catch{}
  const cor=(G&&G.cor)||{};
  for(const a of acts||[]){
   const base=a.c.replace(/[A-Z]$/,'');
   if(Object.keys(cor).some(k=>(k===a.c||k===base||k.replace(/[A-Z]$/,'')===base)&&/^E-?\d+$/.test(String(cor[k]||''))))done.add(a.c+'|'+a.e);
   if(P&&P.c===a.c&&P.e===a.e)done.add(a.c+'|'+a.e);
  }
 }catch(e){err('actdone',e)}
 return done;
}
async function cbkPlay(key,cat){
 const d=await cbkData(key);
 if(!d)return;
 STORIES[key]={title:d.title,kind:'back',theme:'rose',text:cbkText(d.text),imgFirst:true};
 BKCTX={key,acts:d.acts||[],done:await actDoneSet(d.acts||[]),fx:null};
 if(cat){await shelfIntro(cat,d.title);autoOpen=true}
 const vid=BK_VID[key];BK_KEEP=!!vid;
 try{await bookPlay(key)}finally{autoOpen=false;BK_KEEP=false}
 if(vid&&BK_END){BKCTX=null;await vidPlay(vid,true);return}   // 끝까지 읽으면 영상
 const fx=BKCTX&&BKCTX.fx;BKCTX=null;
 // 연출이 남아 있으면 닫은 뒤 재생 (보통은 책 안에서 이미 재생됨)
 if(fx&&fx.kind&&FX[fx.kind])await play(fx.kind,fx.name,fx.ko,fx.col);
}
// 책을 마지막 장까지 읽고 닫으면 재생할 영상 (GH_BASE 기준)
const BK_VID={'lb:EV_S004-2':'video/fairy_intro.mp4'};
let BK_END=false,BK_KEEP=false;
async function vidPlay(path,shown){
 if(playing||!GH_BASE)return;playing=true;diag.played++;
 try{
  ensureHead();
  document.body.innerHTML=`<div id="vw" style="position:fixed;inset:0;background:#000;z-index:9999;opacity:0;transition:opacity .8s">
<video id="vv" playsinline muted preload="auto" style="position:absolute;inset:0;width:100%;height:100%;object-fit:contain;background:#000"></video>
<button id="vs" style="position:absolute;right:14px;bottom:14px;font:600 14px system-ui;padding:8px 16px;border-radius:8px;border:1px solid rgba(255,255,255,.35);background:rgba(0,0,0,.45);color:#fff;cursor:pointer;opacity:.75">건너뛰기 ›</button></div>`;
  if(!shown)await host.showContainer('fullscreen');
  const w=document.getElementById('vw'),v=document.getElementById('vv');
  setTimeout(()=>{w.style.opacity=1},30);
  await new Promise(res=>{
   let ok=false;const fin=()=>{if(ok)return;ok=true;res()};
   v.onended=fin;v.onerror=()=>{err('vid',new Error('load '+path));fin()};
   document.getElementById('vs').onclick=fin;
   setTimeout(()=>{if(v.currentTime===0)fin()},12000);   // 못 불러오면 닫음
   v.src=ghv(GH_BASE+path);v.play().catch(e=>{err('vid',e);fin()});
  });
  w.style.opacity=0;await new Promise(r=>setTimeout(r,800));
 }catch(e){err('vid',e)}
 document.body.innerHTML='';try{await host.hideContainer()}catch(e){err('close',e)}
 playing=false;
}
async function bookPlay(id){
 const st=STORIES[id];if(!st||playing)return;BK_END=false;
 const back=st.kind==='back',bc=st.theme==='rose'?' bk-rose':(back?' bk-purple':'');
 playing=true;diag.played++;
 try{
  ensureHead();
  const pages=bookPages(st.text,st.imgFirst);
  document.body.innerHTML='<div class="bk'+bc+'"><div class="bk-load">LOADING</div></div>';
  await host.showContainer('fullscreen');
  const urls={};await Promise.all([...new Set(pages.map(p=>p.img).filter(Boolean))].map(async n=>{urls[n]=await eventImg(n)}));
  const mobile=()=>innerWidth<=760||innerWidth<=innerHeight;
  let pi=0,busy=false,done,opened=false,opening=false;const end=new Promise(r=>done=r);
  if(autoOpen){opened=true;autoOpen=false}
  const lid=`<div class="bk-lid" data-a="open"><div class="bk-lf"><div class="bk-lf-in"><small>${back?'뒷면책장':'SYSTEM NARRATIVE EVENT'}</small><em>✦</em><b>${esc(st.title)}</b><i></i><span>눌러서 펼치기</span></div></div><div class="bk-lb"></div></div>`;
  function openBook(){
   if(opened||opening)return;opening=true;
   const r=document.querySelector('.bk');if(r){r.classList.remove('bk-closed');r.classList.add('bk-opening')}
   setTimeout(()=>{opened=true;opening=false;const l=document.querySelector('.bk-lid');if(l)l.remove();const r2=document.querySelector('.bk');if(r2)r2.classList.remove('bk-opening');winWatch()},1250);
  }
  const total=()=>pages.length,cur=()=>pi;
  const left=p=>p.img&&urls[p.img]?`<div class="bk-img${p.prev?' bk-prev':''}"><img src="${dsEsc(urls[p.img])}" alt=""></div>`
   :`<div class="bk-cover"><small>${back?'뒷면책장':'SYSTEM NARRATIVE EVENT'}</small><b>${esc(st.title)}</b><i></i></div>`;
  const right=p=>`<div class="bk-txt">${p.paras.map(paraHTML).join('')}</div>`;
  function draw(){
   const m=mobile(),p=pages[pi];
   const n=cur(),t=total(),lastPg=n>=t-1;
   // 넓은 화면: 펼친 책(왼쪽 삽화 · 오른쪽 글) / 좁은 화면: 한 장에 삽화(위) + 글(아래)
   const inner=m?`<div class="bk-pg bk-one"><div class="bk-one-sc">${left(p)}${right(p)}</div></div>`
    :`<div class="bk-pg bk-l">${left(p)}</div><div class="bk-pg bk-r">${right(p)}</div>`;
   const shut=!opened&&!opening;
   document.body.innerHTML=`<div class="bk${bc}${shut?' bk-closed':''}"><div class="bk-top"><span>${esc(st.title)}</span><i></i><button class="bk-x" data-a="x">✕</button></div>
    <div class="bk-book${m?' bk-single':''}">${inner}${shut?lid:''}</div>
    <div class="bk-nav"><button class="bk-btn" data-a="prev"${n<=0?' disabled':''}>◀ 이전</button><span>${n+1} / ${t}</span><button class="bk-btn${lastPg?' bk-go':''}" data-a="next">${lastPg?'닫기':'다음 ▶'}</button></div></div>`;
   document.querySelectorAll('.bk-txt,.bk-one-sc').forEach(x=>x.scrollTop=0);
   winWatch();
  }
  // 상태창: 화면에 보인 뒤 1.5초 지나면 열림 (책이 펼쳐진 뒤에만)
  let winIO=null;
  function winWatch(){
   if(winIO){winIO.disconnect();winIO=null}
   const ws=[...document.querySelectorAll('.bk-win:not(.on)')];if(!ws.length||!opened)return;
   winIO=new IntersectionObserver(es=>{for(const e of es){const w=e.target;
    if(e.isIntersecting){if(!w._t)w._t=setTimeout(()=>{w.classList.add('on');winIO&&winIO.unobserve(w)},1500)}
    else{clearTimeout(w._t);w._t=null}}},{threshold:.35});
   ws.forEach(w=>winIO.observe(w));
  }
  function go(d){
   if(!opened){if(d>0)openBook();return}
   if(busy)return;const n=cur(),t=total();
   if(d>0&&n>=t-1){BK_END=true;done();return}
   if(d<0&&n<=0)return;
   busy=true;
   const book=document.querySelector('.bk-book');
   if(book){const leaf=document.createElement('div');leaf.className='bk-leaf'+(d<0?' bk-back':'');book.appendChild(leaf)}
   setTimeout(()=>{pi=Math.max(0,Math.min(pages.length-1,pi+d));draw();busy=false},330);
  }
  draw();
  let fxOn=false;
  const onClick=ev=>{if(fxOn)return;const a=ev.target.closest&&ev.target.closest('[data-a]');if(!a)return;const k=a.dataset.a;if(k==='x')done();else if(k==='open')openBook();else if(k==='next')go(1);else if(k==='prev')go(-1);else if(k==='act')actClick(a).then(async ok=>{if(!ok)return;const fx=BKCTX&&BKCTX.fx;if(BKCTX)BKCTX.fx=null;
   if(fx&&fx.kind&&FX[fx.kind]){fxOn=true;await fxInline(fx.kind,fx.name,fx.ko,fx.col);fxOn=false}
   draw()})};
  const onKey=ev=>{if(fxOn)return;if(ev.key==='ArrowRight'||ev.key===' ')go(1);else if(ev.key==='ArrowLeft')go(-1);else if(ev.key==='Escape')done()};
  let tx0=null;const onTs=ev=>{tx0=ev.touches[0].clientX},onTe=ev=>{if(fxOn||tx0==null)return;const dx=ev.changedTouches[0].clientX-tx0;tx0=null;if(Math.abs(dx)>60)go(dx<0?1:-1)};
  let lastM=mobile();const onResize=()=>{if(!fxOn&&mobile()!==lastM){lastM=mobile();draw()}};
  document.addEventListener('click',onClick);document.addEventListener('keydown',onKey);document.addEventListener('touchstart',onTs,{passive:true});document.addEventListener('touchend',onTe);addEventListener('resize',onResize);
  await end;
  document.removeEventListener('click',onClick);document.removeEventListener('keydown',onKey);document.removeEventListener('touchstart',onTs);document.removeEventListener('touchend',onTe);removeEventListener('resize',onResize);
 }catch(e){err('book',e)}
 if(!(BK_KEEP&&BK_END)){document.body.innerHTML='';try{await host.hideContainer()}catch(e){err('close',e)}}
 playing=false;
}
let boss=null;
async function bossAssets(){
 const a={};
 const l=await doc.querySelectorAll('[class*="dm-fxa-"]');const n=l?await l.length():0;
 for(let i=0;i<n;i++){const el=await l.at(i);try{const cls=await el.getClassName()||'',st=await el.getStyleAttribute()||'';
  const k=(cls.match(/dm-fxa-([a-z]+)/)||[])[1],u=(st.match(/url\((['"]?)(.*?)\1\)/)||[])[2];if(k&&u)a[k]=u}finally{release(el)}}
 return a;
}
async function bossClose(){
 if(!boss)return;const b=boss;boss=null;clearTimeout(b.t);bgmStop().catch(()=>{});
 try{await b.root.remove()}catch{}release(b.root);playing=false;
}
// 성공하면 true (이미지가 없거나 모르는 보스면 false → 기본 연출로)
async function bossPlay(code,name,sub){
 if(!BOSS_T[code]||boss||playing||!doc)return false;
 const a=await bossAssets();if(!a.char||!a.bg)return false;
 playing=true;diag.played++;
 const h=bossHTML(code,name,sub,a);
 try{
  const body=await doc.querySelector('body');
  const root=await doc.createElement('div');await root.setClassName('bfx-root');
  const style=await doc.createElement('style');await style.setTextContent(bossCSS(code,name));await root.appendChild(style);
  const view=await doc.createElement('div');await root.appendChild(view);
  await view.setInnerHTML(h);
  await body.appendChild(root);release(body);
  boss={root,t:setTimeout(bossClose,bossMs(code,true))};
  bgmStart('boss',a.bgm).catch(e=>err('bgm',e));
  const t0=Date.now();
  // 눌러서 건너뛰기 (기존 연출과 같게, 1.2초 뒤부터)
  await root.addEventListener('click',ev=>{if(Date.now()-t0<1200)return;if(!(Number.isFinite(ev?.clientX))||(ev.clientX===0&&ev.clientY===0))return;bossClose()});
 }catch(e){err('boss',e);await bossClose();playing=false;return false}
 return true;
}

/* ---------- 운명 선택 (메인 화면 위에 직접 그림 — 봇 이미지 주소를 그대로 쓰기 위해) ----------
   Lua의 CHOOSE YOUR DESTINY 버튼이 dm-dsreq-<번호>를 올리면 열림.
   고르면 채팅 변수 ds_pick / JOB / J01~J07 만 기록 → 봇 Lua가 다음 행동 때 직업을 확정. */
/* ▼▼▼ 운명선택 이미지 주소 ▼▼▼
   주소는 맨 위 GH_BASE 하나로 정해요 (destiny/ 폴더).
   파일 이름은 아래 IMG_FILES 그대로 맞춰 주세요. */
const IMG_BASE=GH_BASE?GH_BASE+'destiny/':'';
const IMG_FILES={J01:'J01.webp',J02:'J02.webp',J03:'J03.webp',J04:'J04.webp',J05:'J05.webp',J06:'J06.webp',J07:'J07.webp',
 A1:'ANI01.webp',A2:'ANI02.webp',A3:'ANI03.webp',A4:'ANI04.webp',A5:'ANI05.webp',A6:'ANI06.webp',A7:'ANI07.webp',A8:'ANI08.webp',A9:'ANI09.webp',
 CB:'card_back.webp',J08:'J08.webp',J08X:'J08X.webp',CB8:'CB8.webp',CRK:'crack.webp'};
// 주소가 있으면 플러그인이 켜질 때 미리 받아 둠 (처음 열 때도 끊김 없이)
const dsPre=[];if(IMG_BASE)for(const k in IMG_FILES){try{const im=new Image();im.src=ghv(IMG_BASE+IMG_FILES[k]);dsPre.push(im)}catch{}}
const JOBS=[{"n": 1, "name": "전사", "sub": "⚔ Warrior", "growth": "STR ★★★★★ | CON ★★★★★\nDEX ★★☆ | INT ★ | WIS ★ | CHA ★", "color": "#FFD700", "desc": "수많은 고블린은 검을 쥔다. 그러나 검은 누구에게나 주인을 허락하지 않는다.\n\n전사는 싸움을 즐기는 존재가 아니다.\n끝까지 쓰러지지 않는 자. 동료보다 먼저 앞으로 걷는 자.\n\n\"네 피가 대지를 적신다면, 그곳이 곧 부족의 성벽이 되리라.\"", "master": "ALL MASTER → 【IV - The Emperor】", "asset": "J01.png", "id": "warrior", "stats": "S13 D10 C13 I9 W9 Ch8 | HP60", "hidden": [["High Warrior + Guardman", "Juggernaut"], ["Guardman + Swordsman", "Royal Guardian"], ["High Warrior + Swordsman", "Blade Warlord"]], "cols": [["Power", "#e8c65a", ["High Warrior", "Veteran", "Champion", "Dread Champion", "Titan", "Avatar of War"], "【XI - Strength】"], ["Defense", "#6a9fd8", ["Guardman", "Shield Bearer", "Fortress Knight", "Iron Bastion", "Aegis Lord", "Living Fortress"], "【VII - Chariot】"], ["Sword", "#e86a6a", ["Swordsman", "Duelist", "Blade Master", "Sword Saint", "Void Edge", "Fate Breaker"], "【X - Wheel of Fortune】"]], "arcana": "【IV - The Emperor】"}, {"n": 2, "name": "마법사", "sub": "🔮 Mage", "growth": "INT ★★★★★ | WIS ★★★★\nDEX ★★ | CON ★★ | CHA ★★ | STR -", "color": "#E53935", "desc": "모든 고블린이 불을 피울 수는 있다.\n하지만 불이 스스로 피어오르게 만드는 것은 선택받은 자뿐이다.\n\n마법사는 주문을 외우는 존재가 아니다.\n세상이 잊은 언어를 기억하는 존재이다.\n\n\"별은 너에게 말을 걸지 않는다. 그러나 언젠가, 너는 별에게 대답하게 될 것이다.\"", "master": "ALL MASTER → 【XXI - The World】", "asset": "J02.png", "id": "mage", "stats": "S8 D9 C9 I14 W12 Ch10 | HP39", "hidden": [["Elementalist + Warlock", "Chaos Mage"], ["Warlock + Shaman", "Witch Doctor"], ["Elementalist + Shaman", "Spirit Sage"]], "cols": [["Element", "#ff6b35", ["Elementalist", "Flame Sage", "Storm Caller", "Arc Mage", "Grand Magus", "Elemental Lord"], "【I - The Magician】"], ["Curse", "#9c27b0", ["Warlock", "Hex Master", "Soul Binder", "Abyss Caster", "Demon Scholar", "Void Prophet"], "【XVI - The Tower】"], ["Spirit", "#4caf50", ["Shaman", "Spirit Walker", "Totem Master", "Ancestor Speaker", "Great Shaman", "World Shaman"], "【IX - The Hermit】"]], "arcana": "【XXI - The World】"}, {"n": 3, "name": "궁수", "sub": "🏹 Crossbowman", "growth": "DEX ★★★★★ | STR ★★★\nCON ★★ | INT ★★ | WIS ★★ | CHA ★", "color": "#9C27B0", "desc": "궁수는 하늘을 본다.\n석궁수는 적의 눈을 본다.\n\n한 발. 단 한 발이면 충분하다.\n누군가는 그것을 비겁하다 말하지만, 살아남은 자는 언제나 두 번째 화살을 장전한다.\n\n\"가장 먼 곳을 보는 눈이, 가장 가까운 죽음을 만든다.\"", "master": "ALL MASTER → 【XVII - The Star】", "asset": "J03.png", "id": "crossbow", "stats": "S12 D13 C10 I9 W9 Ch9 | HP48", "hidden": [["Sniper + Repeater", "Death Shooter"], ["Repeater + Engineer", "Siege Master"], ["Sniper + Engineer", "Hunter General"]], "cols": [["Sniper", "#ffd54f", ["Marksman", "Deadeye", "Eagle Eye", "Silent Killer", "One Shot"], "【XIX - The Sun】"], ["Repeater", "#ef5350", ["Repeater", "Rapid Shooter", "Bolt Storm", "Suppression Master", "Iron Rain"], "【VIII - Justice】"], ["Engineer", "#78909c", ["Siege Engineer", "Trap Master", "Ballista Master", "Fortress Breaker", "Iron Architect"], "【XVIII - The Moon】"]], "arcana": "【XVII - The Star】"}, {"n": 4, "name": "광대", "sub": "🎭 Jester", "growth": "DEX ★★★★ | CHA ★★★★\nINT ★★★ | WIS ★★ | CON ★ | STR ★", "color": "#1A237E", "desc": "광대는 웃긴다.\n하지만 웃음은 칼보다 깊게 파고든다.\n\n진실은 농담 속에 숨고, 죽음은 박수갈채와 함께 찾아온다.\n\n\"세상이 웃는 동안, 너는 이미 승리했다.\"", "master": "ALL MASTER → 【0 - The Fool】", "asset": "J04.png", "id": "jester", "stats": "S10 D13 C10 I9 W10 Ch10 | HP48", "hidden": [["Actor + Deceiver", "Faceless One"], ["Actor + Entertainer", "Carnival King"], ["Deceiver + Entertainer", "Puppet Master"]], "cols": [["Actor\n(연기자)", "#7e57c2", ["Stage Actor", "Master Actor", "Thousand Faces", "Perfect Impersonator", "Living Mask"], "【XIV - Temperance】"], ["Deceiver\n(기만자)", "#e53935", ["Swindler", "Con Artist", "Master Deceiver", "Lord of Lies", "Prince of Deception"], "【XV - The Devil】"], ["Entertainer\n(흥행사)", "#ffa726", ["Bard", "Ringmaster", "Festival Master", "Idol", "King of Entertainment"], "【VI - The Lovers】"]], "arcana": "【0 - The Fool】"}, {"n": 5, "name": "지휘관", "sub": "👑 Commander", "growth": "CHA ★★★★★ | WIS ★★★★\nSTR ★★★ | CON ★★★ | INT ★★★ | DEX ★★", "color": "#2E7D32", "desc": "깃발은 싸우지 않는다.\n그러나 모두가 깃발을 따라 죽는다.\n\n지휘란 명령이 아니다. 희망을 믿게 만드는 일이다.\n\n\"가장 높은 곳에 선 자는 가장 먼저 화살을 맞는다.\"", "master": "ALL MASTER → 【III - The Empress】", "asset": "J05.png", "id": "commander", "stats": "S11 D9 C11 I10 W10 Ch11 | HP57", "hidden": [["Chief + Commander", "Supreme Chief"], ["Commander + King", "King General"], ["Chief + King", "Great King"]], "cols": [["Tribal Chief", "#8d6e63", ["Goblin Chief", "Great Chief", "Chieftain", "High Chieftain", "Goblin Lord"], "【V - Hierophant】"], ["Military", "#b71c1c", ["Captain", "Commander", "Marshal", "Grand Marshal", "Warlord"], "【King of Swords】"], ["Royal", "#c9a84c", ["Noble Goblin", "Prince", "Crown Prince", "Regent", "Goblin King"], "【King of Pentacles】"]], "arcana": "【III - The Empress】"}, {"n": 6, "name": "평화주의자", "sub": "☮ Pacifist", "growth": "CHA ★ | WIS ★ | INT ★\nDEX ★ | CON ★ | STR -", "color": "#EF6C00", "desc": "그는 싸우지 않는다. 칼도 들지 않는다.\n언제나 웃는다. 언제나 양보한다.\n\n그리고 전쟁이 끝났을 때, 마지막까지 살아남아 있는 것은 언제나 그였다.\n\n\"가장 순한 양이, 가장 오래 늑대를 길들인다.\"", "master": "ALL MASTER → 【XX - Judgement】", "asset": "J06.png", "id": "pacifist", "stats": "S9 D9 C10 I11 W13 Ch10 | HP48", "hidden": [["Agitator + False Saint", "Silver Tongue"], ["False Saint + Cult Leader", "False Savior"], ["Agitator + Cult Leader", "Kingmaker"]], "cols": [["Agitator\n(선동가)", "#e53935", ["Demagogue", "Firebrand", "Voice of Revolt", "Master Agitator", "Harbinger of Chaos"], "【Knight of Swords】"], ["False Saint\n(거짓 성자)", "#e8c65a", ["Blessed One", "Miracle Worker", "Living Saint", "Holy Icon", "Divine Fraud"], "【II - High Priestess】"], ["Cult Leader\n(사이비 교주)", "#7e57c2", ["Apostle", "Prophet", "False Messiah", "Living God", "One True Faith"], "【XII - The Hanged Man】"]], "arcana": "【XX - Judgement】"}, {"n": 7, "name": "영웅", "desc": "영웅은 가장 강한 자가 아니다.\n가장 오래 살아남은 자도 아니다.\n모두가 포기한 길을, 끝까지 걸어간 자이다.\n\n그래서 카드에는 얼굴이 없다. 오직 등을 보일 뿐.\n\n\"운명은 선택받은 자를 만들지 않는다. 선택한 자를 운명이라 부른다.\"", "sub": "⭐ Hero", "growth": "STR ★★★ | DEX ★★★ | CON ★★★\nINT ★★★ | WIS ★★★ | CHA ★★★", "color": "#1565C0", "arcana": "【XIII - Death】→【King of Wands】", "hiddenTitle": "특수 전직 (Hero Hidden)", "master": "King of Heroes → 【King of Wands】", "asset": "J07.png", "id": "hero", "stats": "S13 D13 C13 I12 W12 Ch13 | HP67", "hidden": [["Hero + Warrior", "Brave King"], ["Hero + Mage", "Spellblade"], ["Hero + Commander", "King of Heroes"]], "cols": [["Hero Path", "#1565c0", ["Fake Hero", "Dark Hero", "Demon Hero", "Hero of Ruin", "Hero of the Abyss", "The Hero"], "【XIII - Death】"]], "masterSub": "운명조차 예측하지 못한 존재."}, {"n": 8, "name": "외신의 축복자", "sub": "👁 Outsider", "growth": "WIS ★★★★★ | CHA ★★★★\nCON ★★★ | INT ★★ | DEX ★★ | STR ★", "color": "#8B1E3F", "desc": "별 너머에서 무언가가 그를 보았다.\n그것은 신이 아니다. 신들이 이름 부르기를 두려워하는 무언가다.\n축복은 선물이 아니다. 표식이다.\n\n\"숲의 검은 양이여, 천의 새끼를 거느린 이여—\"", "master": "Mother of a Thousand Young → 【Ten of Pentacles】", "hiddenTitle": "전체 마스터", "asset": "J08.png", "id": "outer", "stats": "S5 D5 C5 I5 W20 Ch20 | HP60", "hidden": [], "cols": [["Black Goat\n(검은 양)", "#8B1E3F", ["Lamb of the Woods", "Herald of the Goat", "Vessel of the Mother", "Black Shepherd", "Avatar of the Black Goat", "Mother of a Thousand Young"], "【Queen of Pentacles】"]], "arcana": "【Queen of Pentacles】", "hide": true}];
const DS_CSS_SRC=`
.P-root{position:fixed;inset:0;z-index:100000;background:#05000c;color:#e8d5ff;font-family:'Noto Sans KR','Malgun Gothic',sans-serif;user-select:none;-webkit-user-select:none;overflow:hidden}
.P-root *{box-sizing:border-box}
.P-x{position:absolute;top:12px;right:12px;z-index:50;width:40px;height:40px;border-radius:8px;border:1px solid rgba(201,168,76,.45);background:rgba(10,0,20,.75);color:#c9a84c;font-size:18px;cursor:pointer}
.P-frame{--F:min(680px,100vw,64vh);position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:var(--F);height:calc(var(--F)*1.5);border:2px solid #c9a84c;overflow:hidden;background:#0a0014 center top/cover no-repeat;box-shadow:0 0 30px rgba(201,168,76,.18)}
.P-f{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0;animation:P-in .1s forwards}
@keyframes P-in{to{opacity:1}}
.P-start{position:absolute;z-index:5;bottom:12%;left:50%;transform:translateX(-50%);padding:16px 44px;background:linear-gradient(rgba(42,26,62,.92),rgba(13,6,24,.95));color:#c9a84c;border:1px solid #c9a84c;border-radius:4px;font-size:15px;font-weight:700;letter-spacing:4px;white-space:nowrap;opacity:0;animation:P-in .3s 2s forwards;cursor:pointer}
.P-dim{position:absolute;inset:0;background:rgba(10,0,20,.35);z-index:1}
.P-stage{position:absolute;inset:0;z-index:3;--w:calc(var(--F)*.46)}
.P-card{position:absolute;left:50%;top:50%;width:var(--w);height:calc(var(--w)*1.5);transform:translate(-50%,-50%);perspective:1000px;z-index:5;cursor:pointer}
.P-inner{position:relative;width:100%;height:100%;transform-style:preserve-3d;transform:rotateY(180deg)}
.P-back,.P-front{position:absolute;inset:0;backface-visibility:hidden;-webkit-backface-visibility:hidden;border-radius:8px;overflow:hidden;border:3px solid var(--cc);box-shadow:0 0 30px var(--cc)}
.P-back{border-color:#6a3d9a;box-shadow:0 0 20px rgba(106,61,154,.6)}
.P-front{transform:rotateY(180deg)}
.P-back img,.P-front img{width:100%;height:100%;object-fit:fill;display:block}
.P-e-reveal .P-inner{animation:P-flip .75s cubic-bezier(.3,.7,.3,1) both}
.P-e-next{animation:P-inR .5s cubic-bezier(.2,.8,.25,1) both}.P-e-prev{animation:P-inL .5s cubic-bezier(.2,.8,.25,1) both}
.P-e-next .P-inner,.P-e-prev .P-inner{animation:P-flip .55s .18s cubic-bezier(.3,.7,.3,1) both}
@keyframes P-flip{from{transform:rotateY(0)}to{transform:rotateY(180deg)}}
@keyframes P-inR{from{transform:translate(-50%,-50%) translateX(95%) rotate(6deg) scale(.6);opacity:.3}to{transform:translate(-50%,-50%)}}
@keyframes P-inL{from{transform:translate(-50%,-50%) translateX(-95%) rotate(-6deg) scale(.6);opacity:.3}to{transform:translate(-50%,-50%)}}
.P-ghost{position:absolute;left:50%;top:50%;width:var(--w);height:calc(var(--w)*1.5);transform:translate(-50%,-50%);z-index:4;pointer-events:none;border-radius:8px;overflow:hidden;border:3px solid var(--pc)}
.P-ghost img{width:100%;height:100%;object-fit:fill;display:block}
.P-g-next{animation:P-outL .45s ease-in forwards}.P-g-prev{animation:P-outR .45s ease-in forwards}
@keyframes P-outL{to{transform:translate(-50%,-50%) translateX(-110%) rotate(-8deg) scale(.6);opacity:0}}
@keyframes P-outR{to{transform:translate(-50%,-50%) translateX(110%) rotate(8deg) scale(.6);opacity:0}}
.P-deck{position:absolute;top:50%;width:calc(var(--w)*.46);height:calc(var(--w)*.69);transform:translateY(-50%);z-index:3;border:0;padding:0;background:none;cursor:pointer;filter:brightness(.55);transition:filter .2s}
.P-deck:hover{filter:brightness(.8)}
.P-deck img{position:absolute;inset:0;width:100%;height:100%;object-fit:fill;border-radius:6px;box-shadow:0 4px 14px rgba(0,0,0,.6)}
.P-deck img:nth-child(1){transform:translate(-6px,4px) rotate(-4deg)}.P-deck img:nth-child(2){transform:translate(-3px,2px) rotate(-2deg)}
.P-dr img:nth-child(1){transform:translate(6px,4px) rotate(4deg)}.P-dr img:nth-child(2){transform:translate(3px,2px) rotate(2deg)}
.P-dl{left:3%}.P-dr{right:3%}
.P-bottom{position:absolute;bottom:3%;left:0;right:0;z-index:4;text-align:center}
.P-count{color:#c9a84c;font-size:12px;letter-spacing:3px;font-weight:700;margin-bottom:8px}
.P-dots{display:flex;justify-content:center;gap:8px}
.P-dots span{width:6px;height:6px;border-radius:50%;background:rgba(201,168,76,.2);border:1px solid rgba(201,168,76,.4)}
.P-dots .P-on{background:#c9a84c;transform:scale(1.4);box-shadow:0 0 8px rgba(201,168,76,.6)}
.P-hint{color:rgba(201,168,76,.55);font-size:11px;letter-spacing:2px;margin-top:8px}
.P-ov{position:absolute;inset:0;z-index:20;display:flex;align-items:center;justify-content:center;padding:14px;background:rgba(5,0,10,.93)}
.P-modal{position:relative;display:flex;gap:20px;width:700px;max-width:100%;max-height:92vh;overflow-y:auto;padding:24px;border-radius:4px;background:linear-gradient(135deg,#1a0033,#0d001a);border:1px solid var(--cc)}
.P-ml{flex:0 0 42%}.P-ml img{width:100%;aspect-ratio:2/3;object-fit:fill;display:block;border-radius:6px;border:2px solid var(--cc)}
.P-mr{flex:1;display:flex;flex-direction:column;gap:10px;font-size:14px;line-height:1.5}
.P-name{font-size:24px;font-weight:700;letter-spacing:2px;text-shadow:0 0 15px currentColor}
.P-sub{color:#9a7bc7;font-style:italic}.P-arc{font-size:11px;color:#c9a84c;letter-spacing:2px}
.P-sep{height:1px;background:linear-gradient(90deg,transparent,rgba(201,168,76,.35),transparent)}
.P-desc{font-size:13px;line-height:1.75;color:#c5b0e0;white-space:pre-line}
.P-sec{font-size:10px;color:#c9a84c;letter-spacing:3px}
.P-stats{font-size:12px;color:#b388ff;padding:9px;border-radius:4px;background:rgba(201,168,76,.05);border:1px solid rgba(201,168,76,.15);white-space:pre-line}
.P-btn{padding:11px;border-radius:4px;background:transparent;color:rgba(201,168,76,.8);border:1px solid rgba(201,168,76,.3);font-size:12px;letter-spacing:3px;cursor:pointer}
.P-sel{padding:14px;border-radius:4px;background:linear-gradient(#2a1a3e,#0d0618);color:#c9a84c;border:1px solid #c9a84c;font-size:14px;font-weight:700;letter-spacing:3px;cursor:pointer}
.P-path{position:relative;width:520px;max-width:100%;max-height:92vh;display:flex;flex-direction:column;border-radius:4px;background:linear-gradient(135deg,#1a0033,#0d001a);border:1px solid var(--cc)}
.P-ph{display:flex;align-items:center;justify-content:space-between;padding:14px 18px;border-bottom:1px solid rgba(201,168,76,.18)}
.P-ph b{font-size:16px;letter-spacing:2px}
.P-pb{padding:16px;overflow-y:auto}
.P-cols{display:flex;gap:8px;margin-bottom:14px}
.P-col{flex:1;display:flex;flex-direction:column;align-items:center}
.P-cn{width:100%;text-align:center;font-size:12px;font-weight:700;color:var(--bc);padding:6px 2px;border-bottom:2px solid var(--bc);margin-bottom:6px;white-space:pre-line}
.P-node{width:100%;text-align:center;padding:5px 3px;font-size:10.5px;color:#d4c0f0;background:rgba(201,168,76,.06);border:1px solid rgba(201,168,76,.12);border-radius:3px}
.P-ar{font-size:10px;color:rgba(201,168,76,.4);padding:2px 0}
.P-fin{width:100%;text-align:center;padding:6px 3px;font-size:10.5px;font-weight:700;color:#c9a84c;background:rgba(201,168,76,.1);border:1px solid rgba(201,168,76,.3);border-radius:3px}
.P-hid{padding:12px;border-radius:6px;background:rgba(106,61,154,.08);border-left:3px solid #7b2fff;font-size:12px;line-height:1.9;color:#c5b0e0}
.P-hid b{color:#c9a84c}.P-ht{font-weight:700;color:#b388ff}
.P-mas{margin-top:10px;text-align:center;padding:8px;border:1px solid rgba(201,168,76,.3);border-radius:4px;color:#c9a84c;font-weight:700}
.P-mas small{display:block;font-weight:400;color:#9a7bc7;font-size:11px;margin-top:4px}
.P-say{position:absolute;left:50%;top:5%;z-index:40;width:max-content;max-width:calc(var(--F)*.92);text-align:center;font:500 clamp(14px,calc(var(--F)*.03),20px)/1.75 'Noto Serif KR',serif;letter-spacing:.03em;color:#dcbcff;text-shadow:0 0 10px rgba(160,90,255,.9),0 0 28px rgba(110,40,200,.65),0 2px 4px #000;pointer-events:none;word-break:keep-all;animation:Psay 6s ease forwards}
@keyframes Psay{0%{opacity:0;transform:translate(-50%,10px);filter:blur(5px)}14%{opacity:1;transform:translate(-50%,0);filter:blur(0)}76%{opacity:1;transform:translate(-50%,0);filter:blur(0)}100%{opacity:0;transform:translate(-50%,-8px);filter:blur(4px)}}
.P-tapz{position:absolute;top:50%;right:3%;width:calc(var(--w)*.46);height:calc(var(--w)*.69);transform:translateY(-50%);z-index:6;border:0;padding:0;background:transparent;cursor:default;-webkit-tap-highlight-color:transparent}
.P-say.P-say-t{animation:Ptsay .35s ease forwards}.P-say.P-say-r{color:#ff4646;font-weight:700;text-shadow:0 0 10px rgba(255,0,0,.9),0 0 26px rgba(160,0,0,.8),0 2px 4px #000;animation:Ptsay .35s ease forwards,Pshk .3s ease}
@keyframes Ptsay{0%{opacity:0;transform:translate(-50%,6px);filter:blur(3px)}100%{opacity:1;transform:translate(-50%,0);filter:blur(0)}}
.P-shk{animation:Pfshk .28s ease}
@keyframes Pfshk{0%,100%{translate:0 0}25%{translate:calc(var(--k)*1px) calc(var(--k)*-.6px)}50%{translate:calc(var(--k)*-1px) calc(var(--k)*.5px)}75%{translate:calc(var(--k)*.6px) calc(var(--k)*.4px)}}
@keyframes Pshk{0%,100%{margin-left:0}30%{margin-left:-5px}60%{margin-left:5px}}
.P-crk{position:absolute;inset:0;z-index:30;pointer-events:none;overflow:hidden}
.P-crk img{position:absolute;max-width:none;transform:translate(-50%,-50%)}
.P-crk .P-crkd{position:absolute;inset:0;background:radial-gradient(ellipse at 50% 50%,transparent 30%,rgba(40,0,8,.65))}
.P-shd{position:absolute;inset:0;z-index:0;pointer-events:none}
.P-sh{position:absolute;inset:0;background:#0a0014 center top/cover no-repeat}
.P-fall .P-sh{animation:Pfall 1.7s cubic-bezier(.5,0,.9,.6) forwards}
@keyframes Pfall{to{transform:translate(var(--dx),calc(var(--F)*1.7)) rotate(var(--r));opacity:.1}}
.P-fall .P-stage,.P-fall .P-dim,.P-fall .P-bottom{transition:opacity .5s;opacity:0}
.P-fall .P-crk{transition:opacity .6s;opacity:0}
.P-dark{background:radial-gradient(ellipse at 50% 45%,#2a0612 0%,#0b0206 55%,#000 100%)!important}
.P-bleat{position:absolute;left:0;right:0;top:44%;z-index:40;text-align:center;color:#c33;font:500 clamp(18px,calc(var(--F)*.05),28px) 'Noto Serif KR',serif;letter-spacing:.2em;text-shadow:0 0 14px #800;opacity:0;animation:Pbl 2.2s ease 1.7s forwards}
@keyframes Pbl{20%{opacity:1}80%{opacity:1}100%{opacity:0}}
.P-say.P-say-m{color:#ff9aa6;text-shadow:0 0 10px rgba(200,20,50,.9),0 0 28px rgba(120,0,20,.75),0 2px 4px #000;animation:Psay 10s ease forwards;opacity:0}
.P-say.P-say-late{animation-delay:2.6s}
.P-say-m em{display:block;margin-top:6px;font-size:.8em;font-style:italic;color:#b7a6b0;text-shadow:0 2px 4px #000}
.P-say-m small{display:block;font-size:.72em;letter-spacing:.35em;color:#c9707c;margin-bottom:4px}
.P-alt{position:absolute;inset:0;opacity:0;transition:opacity .45s}
.P-card:hover .P-alt,.P-card:active .P-alt{opacity:1}
.P-front{position:absolute}
.P-e-hid{animation:Phidin 3.2s cubic-bezier(.2,.7,.25,1) both}
.P-e-hid .P-inner{animation:Phidsp 3.2s cubic-bezier(.2,.7,.25,1) both}
@keyframes Phidin{0%{transform:translate(-50%,-50%) scale(.15);opacity:0;filter:drop-shadow(0 0 0 #f00)}12%{opacity:1}100%{transform:translate(-50%,-50%) scale(1);opacity:1;filter:drop-shadow(0 0 22px rgba(200,20,40,.7))}}
@keyframes Phidsp{0%{transform:rotateY(0)}100%{transform:rotateY(1980deg)}}
.P-msg{position:absolute;left:50%;bottom:24px;transform:translateX(-50%);z-index:60;width:max-content;max-width:92vw;text-align:center;line-height:1.6;padding:10px 18px;border-radius:8px;background:#2a0d0d;border:1px solid #c44;color:#fbb;font-size:13px}
@media(max-width:600px){.P-modal{flex-direction:column;padding:14px}.P-ml{flex:none;text-align:center}.P-ml img{height:34vh;width:auto;margin:0 auto}}
`;
// 카드가 앞으로 올 때 그녀가 하는 한마디 (보라색 글자, 떠올랐다 사라짐)
const DS_SAY_MOM="여덟 번째 카드, 외신의 축복. 숲의 검은 양이 고른 아이만 이 길을 걷는단다. 몸은 약하지만, 정신은 별 너머에 닿지...",DS_SAY_MOM2="(두 사람의 목소리가 들리는 것 같다)";
const DS_SAY={"warrior": "검을 쥐려고? 끝까지 쓰러지지 않는 자… 네 피가 곧 성벽이 되는 길이야.", "mage": "세상이 잊은 언어를 기억하는 길이네. 언젠가 별에게 대답하게 될지도 몰라.", "crossbow": "한 발이면 충분하대. 비겁하다고? 살아남은 쪽이 이기는 거야.", "jester": "후후, 광대라니. 웃음 뒤에 칼을 숨기는 길이야. 세상이 웃는 동안 넌 이미 이긴 거고.", "commander": "깃발이구나. 모두가 널 따라 죽게 될 거야. 가장 높은 곳엔 화살이 먼저 날아오고.", "pacifist": "싸우지 않는 길? 재밌네. 웃으면서 양보하는 애가… 마지막엔 꼭 살아남더라.", "hero": "어머, 얼굴 없는 카드를 집었네. 모두가 포기한 길을 끝까지 걷겠다고?"};
const DS_PX=`
.P-root{--fr:url("data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAMAAACdt4HsAAAAYFBMVEUHBAUAAADNvZV8aEYAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAATo45nAAAAIHRSTlP/AP//AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAANafpBwAAABOSURBVHja7dcxDgAgCARB0P//2ZgIrRK7Y7c0YSoLMD9ZsZwTAfbDKBaIAhDDs1ggasDrJ1IH/BIAAAAAAABAP6D7jtR1V+Zmkjl9f4AFeUYTAQ9H0W8AAAAASUVORK5CYII=");--fr-v:url("data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAMAAACdt4HsAAAAYFBMVEUHBAUAAAC0ithcNoYAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADVVUk/AAAAIHRSTlP/AP//AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAANafpBwAAABOSURBVHja7dcxDgAgCARB0P//2ZgIrRK7Y7c0YSoLMD9ZsZwTAfbDKBaIAhDDs1ggasDrJ1IH/BIAAAAAAABAP6D7jtR1V+Zmkjl9f4AFeUYTAQ9H0W8AAAAASUVORK5CYII=");--plate:url("data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAALgAAABICAMAAAByf8/sAAAAYFBMVEV8FRIAAABFCgqwKiAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAC3anPbAAAAIHRSTlP/AP//AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAANafpBwAAADwSURBVHja7dnbDsIgEEVRaP//n41J+9IAc+FIMdnnUSksG8fJ2FIfKcIcVzzrnq9VIwU48AT8vHJffDay8j3gwFVwRRGWBQEOPAtv4dWY2f26vyrAgRvw3uazB3n2ipzxXQsceAa+qgEpix048Ahc3WBawFGhRgsUOPAofNdBonUj/mICAr4lfMUgMYMf/pMFHLgB/+VAPGpKmWIHDvxtuKo5WdcABx6BZ7/wbzSo7lM34MCd8GPjDJ8sAwfuhO/yAaojwIHPwHuDaZ1MZA9rLXDgari3aFRw6zzgwJVwBToKlzQg4MCdcFVUNwA48EA+KNYiETDtiMAAAAAASUVORK5CYII=");--plate-v:url("data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAALgAAABICAMAAAByf8/sAAAAYFBMVEVLI3AAAAAqED96RqgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADvlsK/AAAAIHRSTlP/AP//AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAANafpBwAAADwSURBVHja7dnbDsIgEEVRaP//n41J+9IAc+FIMdnnUSksG8fJ2FIfKcIcVzzrnq9VIwU48AT8vHJffDay8j3gwFVwRRGWBQEOPAtv4dWY2f26vyrAgRvw3uazB3n2ipzxXQsceAa+qgEpix048Ahc3WBawFGhRgsUOPAofNdBonUj/mICAr4lfMUgMYMf/pMFHLgB/+VAPGpKmWIHDvxtuKo5WdcABx6BZ7/wbzSo7lM34MCd8GPjDJ8sAwfuhO/yAaojwIHPwHuDaZ1MZA9rLXDgari3aFRw6zzgwJVwBToKlzQg4MCdcFVUNwA48EA+KNYiETDtiMAAAAAASUVORK5CYII=");--wood:url("data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAALQAAACWBAMAAACFh788AAAAGFBMVEUTDg4iGRcdFBMAAAAAAAAAAAAAAAAAAAATN/L7AAAACHRSTlP///8AAAAAAOdetbsAAAEySURBVHja7VpREoIgFFztAMkNjPufyfEGegLtwzQrRBCYicfuTxNNaI9l37IGEB+olGGsAYB5DJy6TnfXCaeuXj+/aoZ1aPj/u05akLUaGuj8v6+OC5hxQYImONxfeRaEIAiCSNtl9DwqYwuuWwCYevk+xHZp5yLUbVeSD9HLy9Rr4QwhDAzR2zvn1SdDSu4yp6e2cx2e+nxFVcWecQBUzl1GxQtAvghGDZGjIbu4zFco2GWK6zJLAhYjXCVDZPuQa5kzGVICQ95WbR5DXAoZIllDllwIQICSFPigar+5uGUIgqIawcPvUvpSAiLnv9NQVEXgpu+Ha235yGERH2SISFH1PbyoH9XdRiQ7VYfAkKJanA+xPtl38S3ytoz97MbTrpdNpYYQBEEQ5i5zyZdKabtPKw48LpZKI7YAAAAASUVORK5CYII=");background:radial-gradient(ellipse at 50% 50%,rgba(70,24,110,.4),rgba(5,3,6,.85) 70%),var(--wood) 0 0/360px 300px #070405;font-family:'Galmuri11','Noto Sans KR',sans-serif;color:#eee2c6}
.P-x{width:44px;height:44px;border:3px solid #050304;border-radius:0;background:#33261f;box-shadow:inset 3px 3px 0 #624c3b,inset -3px -3px 0 #1a110d;color:#eee2c6;text-shadow:1px 1px 0 #050304;font-size:18px}
.P-frame{border:12px solid transparent;border-image:var(--fr) 28/21px stretch;background-clip:padding-box;box-shadow:none}
.P-start{padding:15px 44px 31px 46px;border:0;border-radius:0;background:var(--plate-v) 0 0/100% 100% no-repeat;image-rendering:pixelated;color:#f4e9cc;font:700 19px/1.2 'Galmuri11','Noto Sans KR',sans-serif;letter-spacing:.02em;text-shadow:2px 2px 0 #1a0a28}
.P-back,.P-front,.P-ghost{border-radius:0;border-width:4px;box-shadow:0 0 0 4px #050304,0 0 34px var(--cc)}.P-back{border-color:#7a46a8;box-shadow:0 0 0 4px #050304}
.P-deck img{border-radius:0;box-shadow:0 0 0 3px #050304}
.P-count{color:#f4e9cc;font-size:17px;letter-spacing:.04em;text-shadow:2px 2px 0 #050304}.P-hint{color:#cbbb98;font-size:13px;letter-spacing:0;text-shadow:1px 1px 0 #050304}
.P-dots span{width:9px;height:9px;border-radius:0;border:2px solid #050304;background:#4d3a2e}.P-dots .P-on{background:#f0d488;box-shadow:none}
.P-modal,.P-path{border:12px solid transparent;border-image:var(--fr) 28/21px stretch;background:var(--wood) padding-box;image-rendering:pixelated;border-radius:0;box-shadow:none}.P-ml img{border-radius:0;border:4px solid var(--cc);box-shadow:0 0 0 3px #050304}
.P-name{font-size:27px;letter-spacing:0;text-shadow:3px 3px 0 #050304}.P-sub{color:#a8977a;font-style:normal;font-size:15px}.P-arc{font-size:14px;letter-spacing:0;color:#e6c983}
.P-sep{height:0;border-top:3px dotted #4a3a2c;background:none}.P-desc{font-family:'Galmuri14','Galmuri11','Noto Sans KR',sans-serif;font-size:16px;line-height:1.6;color:#ddd2b8}
.P-sec{font-size:14px;letter-spacing:.04em;color:#c5382c;font-weight:700}.P-stats{border:0;border-radius:0;background:#070405;box-shadow:inset 0 0 0 3px #3b2d24;padding:11px 14px;font-size:14px;line-height:1.6;color:#eee2c6}
.P-btn{border:3px solid #050304;border-radius:0;background:#33261f;box-shadow:inset 3px 3px 0 #624c3b,inset -3px -3px 0 #1a110d;color:#eee2c6;text-shadow:1px 1px 0 #050304;padding:11px;font:700 14px/1.2 'Galmuri11','Noto Sans KR',sans-serif;letter-spacing:0}.P-sel{border:3px solid #050304;border-radius:0;background:#9c211b;box-shadow:inset 3px 3px 0 #d5503c,inset -3px -3px 0 #450a0a;color:#f9eed2;text-shadow:2px 2px 0 #250505;padding:15px;font:700 18px/1.2 'Galmuri11','Noto Sans KR',sans-serif;letter-spacing:0}
.P-ph{padding:8px 10px 8px 14px;border-bottom:3px dotted #4a3a2c}.P-ph b{font-size:18px;letter-spacing:0;text-shadow:2px 2px 0 #050304}
.P-cn{font-size:14px;border-bottom:3px solid var(--bc)}.P-node{border:0;border-radius:0;background:#211814;box-shadow:inset 0 0 0 2px #3b2d24;padding:7px 3px;font-size:12px;color:#ddd2b8}.P-ar{color:#7c6846;font-size:12px}
.P-fin{border:0;border-radius:0;background:#4b2370;box-shadow:inset 2px 2px 0 #7a46a8,inset -2px -2px 0 #2a103f;color:#f4e9cc;font-size:12px;padding:8px 3px}
.P-hid{border-radius:0;border-left:4px solid #7a46a8;background:#130d14;font-size:14px;color:#cbbb98}.P-hid b,.P-mas{color:#e6c983}.P-ht{color:#b98ddb}.P-mas{border:3px solid #4a3a2c;border-radius:0}.P-mas small{color:#a8977a;font-size:12.5px}
.P-say{font-family:'Galmuri14','Galmuri11','Noto Sans KR',sans-serif;font-weight:400;letter-spacing:0;text-shadow:2px 2px 0 #12061c,0 0 16px rgba(120,50,200,.9)}.P-say.P-say-r{text-shadow:2px 2px 0 #200,0 0 18px rgba(200,0,0,.8)}
.P-msg{border-radius:0;border:3px solid #050304;background:#7c1512;box-shadow:inset 3px 3px 0 #b83a2c,inset -3px -3px 0 #450a0a;color:#f9eed2;font-size:15px}
`;
const DS_CSS=(DS_CSS_SRC+DS_PX).replace(/\.P-/g,'.dsx-')+(DS_CSS_SRC+DS_PX).replace(/\.P-/g,'.x-risu-dsx-').replace(/@keyframes [\s\S]*?\}\}/g,'');
const dsEsc=s=>String(s||'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
let ds=null; // {root,view,assets,mode,idx,detail,path,anim}
const A=k=>IMG_BASE?ghv(IMG_BASE+(IMG_FILES[k]||'')):(ds&&ds.assets[k]?ds.assets[k]:'');
function dsImg(k,cls){return `<img class="${cls||''}" src="${dsEsc(A(k))}" alt="">`}

const dsList=()=>JOBS.filter(j=>!j.hide||(ds&&ds.outer));
const DS_TAP={5:'…응? 거긴 아무것도 없어.',6:'카드는 일곱 장뿐이야. 세어 봐.',7:'탁자가 좀 낡았지? 그냥 흠집이야.',8:'그만 만지고 고르기나 해.',9:'후후, 꽤 끈질기네. 그래도 없는 건 없는 거야.',
 10:'그만두라고 했잖아.',11:'거기서 손 떼.',12:'너는 그게 뭔지 몰라.',13:'듣고 있어? 그만해!',14:'그건 카드가 아니야. 문이야.',15:'열면… 다시는 닫을 수 없어!',
 16:'제발… 부탁이야. 다른 걸 골라.',17:'나도 그걸 본 적 있어. 그래서 이렇게 된 거야.',18:'왜 하필 너는…!',19:'……',20:'…좋아. 마음대로 해. 대신 나는 경고했어.'};
const DS_TAP_RED=[10,11,12,13,14,15,18];
// 금: 누를 때마다 새 충격점, 먼저 생긴 금은 점점 커짐. 19번부터 화면 전체가 조각으로 갈라짐
const DS_CRK=[[82,50,0],[62,28,40],[28,64,-30],[72,80,75],[20,22,120],[46,48,200],[90,14,-80],[12,88,160],[55,10,15],[36,94,-120],[50,36,260]];
function dsCrack(t){
 if(t<10)return '';
 const k=Math.min(11,t-9);let h='<div class="dsx-crk">';
 for(let j=0;j<k;j++){const [x,y,r]=DS_CRK[j],age=k-j;let w=(j===0?70:45)+age*(j===0?14:10);if(t>=19)w*=1.35;if(t>=20)w*=1.15;
  h+=`<img src="${dsEsc(A('CRK'))}" style="left:${x}%;top:${y}%;width:${Math.round(w)}%;rotate:${r}deg;opacity:${Math.min(1,.55+age*.1).toFixed(2)}" alt="">`}
 if(t>=16)h+=`<div class="dsx-crkd" style="opacity:${t>=19?1:t>=18?.7:.4}"></div>`;
 return h+'</div>';
}
function dsShards(lv){
 // 바탕 그림을 삼각형 조각으로 잘라 살짝 어긋나게 (lv 1=19번 · 2=20번 · 3=떨어짐)
 let seed=77;const R=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
 const cols=5,rows=8,pt=[];let h=`<div class="dsx-shd">`;
 for(let y=0;y<=rows;y++){pt.push([]);for(let x=0;x<=cols;x++){const jx=(x>0&&x<cols)?(R()-.5)*.7:0,jy=(y>0&&y<rows)?(R()-.5)*.7:0;pt[y].push([(x+jx)/cols*100,(y+jy)/rows*100])}}
 const bgi=`background-image:url('${dsEsc(A('A9'))}')`,m=lv===1?.6:1.8;
 for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){const a=pt[y][x],b=pt[y][x+1],c=pt[y+1][x+1],d=pt[y+1][x];
  for(const t of(R()<.5?[[a,b,c],[a,c,d]]:[[a,b,d],[b,c,d]])){const dx=R()-.5,dy=R()-.5,rr=R()-.5,br=R(),dl=R();
   h+=`<div class="dsx-sh" style="${bgi};clip-path:polygon(${t.map(p=>p[0].toFixed(1)+'% '+p[1].toFixed(1)+'%').join(',')});transform:translate(${(dx*m).toFixed(2)}%,${(dy*m*.6).toFixed(2)}%)${lv>=2?` rotate(${(rr*3).toFixed(1)}deg)`:''};filter:brightness(${(lv>=2?.5+br*.6:.75+br*.4).toFixed(2)});animation-delay:${(dl*.5+y/rows*.4).toFixed(2)}s;--r:${(rr*140).toFixed(0)}deg;--dx:${(dx*120).toFixed(0)}px"></div>`}}
 return h+'</div>';
}
function dsOuterKey(k){return 'dsx-outer:'+(k||'')}
function dsHTML(){
 const s=ds;let h='<button class="dsx-x dsx-act-close">✕</button>';
 if(s.mode==='intro'){
  h+='<div class="dsx-frame">';for(let i=1;i<=9;i++)h+=`<img class="dsx-f" style="animation-delay:${(i-1)*.2}s" src="${dsEsc(A('A'+i))}" alt="">`;
  return h+'<button class="dsx-start dsx-act-reveal">REVEAL THE CARDS</button></div>';
 }
 const j=dsList()[s.idx-1],deck=`${dsImg('CB')}${dsImg('CB')}${dsImg('CB')}`;
 const dark=j.id==='outer'||s.fall,shk=s.taps>=10&&s.enter==='tap';
 h+=`<div class="dsx-frame${dark?' dsx-dark':''}${shk?' dsx-shk':''}${s.fall?' dsx-fall':''}" style="${dark?'':`background-image:url('${dsEsc(A('A9'))}');`}--k:${s.taps>=10?3+s.taps/3:1.5}">`;
 if(s.taps>=19&&j.id==='hero')h+=dsShards(s.fall?3:s.taps>=20?2:1);
 h+=`<div class="dsx-dim"></div><div class="dsx-stage">`;
 if(s.idx>1)h+=`<button class="dsx-deck dsx-dl dsx-act-prev">${deck}</button>`;
 if(s.idx<dsList().length)h+=`<button class="dsx-deck dsx-dr dsx-act-next">${deck}</button>`;
 else if(j.id==='hero'&&!s.outer&&!s.fall&&s.taps<20)h+=`<button class="dsx-tapz dsx-act-tap" aria-label=""></button>`;
 if(s.ghost){const g=dsList()[s.ghost-1];h+=`<div class="dsx-ghost dsx-g-${s.enter}" style="--pc:${g.color}">${dsImg(g.asset.replace('.png',''))}</div>`}
 h+=`<div class="dsx-card dsx-act-detail${s.enter?' dsx-e-'+s.enter:''}" style="--cc:${j.color}"><div class="dsx-inner"><div class="dsx-back">${dsImg(j.id==='outer'?'CB8':'CB')}</div><div class="dsx-front">${dsImg(j.asset.replace('.png',''))}${j.id==='outer'?dsImg('J08X','dsx-alt'):''}</div></div></div>`;
 h+=`</div><div class="dsx-bottom"><div class="dsx-count">${s.idx} / ${dsList().length}</div><div class="dsx-dots">`;
 for(let i=1;i<=dsList().length;i++)h+=`<span class="${i===s.idx?'dsx-on':''}"></span>`;
 h+='</div><div class="dsx-hint">카드를 눌러 자세히 보기 · 양옆 카드 또는 밀어서 넘기기</div></div>';
 if(s.taps>=5&&!s.fall&&j.id==='hero'&&DS_TAP[s.taps])h+=`<div class="dsx-say dsx-say-t${DS_TAP_RED.includes(s.taps)?' dsx-say-r':''}">${dsEsc(DS_TAP[s.taps])}</div>`;
 else if(s.say&&j.id==='outer')h+=`<div class="dsx-say dsx-say-m${s.enter==='hid'?' dsx-say-late':''}"><small>— 어머니 —</small>${dsEsc(DS_SAY_MOM)}<em>${dsEsc(DS_SAY_MOM2)}</em></div>`;
 else if(s.say&&DS_SAY[j.id])h+=`<div class="dsx-say">${dsEsc(DS_SAY[j.id])}</div>`;
 if(j.id==='hero'&&!s.fall)h+=dsCrack(s.taps);
 if(s.fall)h+='<div class="dsx-bleat">— 메에에… —</div>';
 h+='</div>';
 if(s.detail){
  h+=`<div class="dsx-ov"><div class="dsx-modal" style="--cc:${j.color}"><div class="dsx-ml">${dsImg(j.asset.replace('.png',''))}</div><div class="dsx-mr">
   <div class="dsx-name" style="color:${j.color}">${dsEsc(j.name)}</div><div class="dsx-sub">${dsEsc(j.sub)}</div><div class="dsx-arc">${dsEsc(j.arcana)}</div>
   <div class="dsx-sep"></div><div class="dsx-desc">${dsEsc(j.desc)}</div><div class="dsx-sep"></div>
   <div class="dsx-sec">STATS</div><div class="dsx-stats">${dsEsc(j.stats)}</div><div class="dsx-sec">GROWTH</div><div class="dsx-stats">${dsEsc(j.growth)}</div>
   <button class="dsx-btn dsx-act-path">CLASS PATH</button><div class="dsx-sep"></div>
   <button class="dsx-sel dsx-act-select">SELECT THIS FATE</button><button class="dsx-btn dsx-act-back">RETURN</button></div></div></div>`;
 }
 if(s.path){
  h+=`<div class="dsx-ov"><div class="dsx-path" style="--cc:${j.color}"><div class="dsx-ph"><b style="color:${j.color}">${dsEsc(j.name)} — CLASS PATH</b><button class="dsx-btn dsx-act-pathclose">✕</button></div><div class="dsx-pb"><div class="dsx-cols">`;
  for(const c of j.cols){h+=`<div class="dsx-col" style="--bc:${c[1]}"><div class="dsx-cn">${dsEsc(c[0])}</div>`;for(const n of c[2])h+=`<div class="dsx-node">${dsEsc(n)}</div><div class="dsx-ar">↓</div>`;h+=`<div class="dsx-fin">${dsEsc(c[3])}</div></div>`}
  h+='</div>';
  if(j.hidden.length||j.master){h+=`<div class="dsx-hid"><div class="dsx-ht">${dsEsc(j.hiddenTitle||'Hidden')}</div>`;for(const x of j.hidden)h+=`<div>${dsEsc(x[0])} = <b>${dsEsc(x[1])}</b></div>`;
   h+=`<div class="dsx-mas">${dsEsc(j.master)}${j.masterSub?`<small>${dsEsc(j.masterSub)}</small>`:''}</div></div>`}
  h+='</div></div></div>';
 }
 if(s.msg)h+=`<div class="dsx-msg">${dsEsc(s.msg)}</div>`;
 return h;
}
let dsBusy=false,dsLastTap=0;
async function dsRender(){
 if(!ds)return;
 await ds.view.setInnerHTML(dsHTML());
 const list=await ds.view.querySelectorAll('[class*="dsx-act-"]');const n=await list.length();
 for(let i=0;i<n;i++){const el=await list.at(i);const cls=await el.getClassName()||'';const m=cls.match(/dsx-act-([a-z]+)/);if(!m)continue;const act=m[1];
  await el.addEventListener('click',async ev=>{
   try{if(!(Number.isFinite(ev?.clientX))||(ev.clientX===0&&ev.clientY===0))return;
    const r=await el.getBoundingClientRect();if(ev.clientX<r.left||ev.clientX>r.right||ev.clientY<r.top||ev.clientY>r.bottom)return;
    const now=Date.now();if(now-dsLastTap<250)return;dsLastTap=now;await dsAct(act)}catch(e){err('ds click',e)}});
 }
 // 좌우로 밀어 넘기기
 if(ds.mode==='cards'&&!ds.detail&&!ds.path){
  const st=await ds.view.querySelector('[class*="dsx-stage"]');
  if(st){let x0=null;
   await st.addEventListener('pointerdown',ev=>{x0=ev.clientX});
   await st.addEventListener('pointerup',ev=>{if(x0===null)return;const dx=ev.clientX-x0;x0=null;if(Math.abs(dx)>50){dsLastTap=Date.now();dsAct(dx<0?'next':'prev')}});}
 }
}
async function dsAct(a){
 const s=ds;if(!s)return;
 if(s.fall&&a!=='close')return; // 깨지는 중엔 다른 입력 무시
 s.msg='';s.enter='';s.ghost=0;s.say=a==='reveal'||a==='next'||a==='prev';
 if(a!=='tap'&&a!=='close'&&s.taps<20)s.taps=0; // 다른 걸 누르면 처음부터
 if(a==='close')return dsClose();
 if(a==='tap'){
  if(s.outer||dsList()[s.idx-1].id!=='hero'||s.taps>=20)return;
  s.taps++;s.enter='tap';
  if(s.taps===20)dsShatter(s);
  return dsRender();
 }
 if(a==='reveal'){s.mode='cards';s.idx=1;s.enter='reveal'}
 else if(a==='next'&&s.idx<dsList().length){s.ghost=s.idx;s.idx++;s.enter='next'}
 else if(a==='prev'&&s.idx>1){s.ghost=s.idx;s.idx--;s.enter='prev'}
 else if(a==='detail')s.detail=true;
 else if(a==='back'){s.detail=false;s.path=false}
 else if(a==='path')s.path=true;
 else if(a==='pathclose')s.path=false;
 else if(a==='select'){
  if(dsBusy)return;dsBusy=true;
  // 저장 권한 확인 창이 이 화면 뒤에 가려지지 않도록, 저장하는 동안 화면을 잠시 숨김
  try{await s.root.setStyle('display','none')}catch{}
  try{const pj=dsList()[s.idx-1];await dsSave(pj);dsBusy=false;await dsClose(true);introPlay(pj.id).catch(e=>err('intro',e)).finally(()=>bgmStop().catch(()=>{}));return}
  catch(e){s.msg=String(e?.message||e);err('ds save',e)}
  dsBusy=false;if(ds!==s)return;
  try{await s.root.setStyle('display','')}catch{}
 }
 else return;
 await dsRender();
}
// 20번째: 대사 → 화면이 깨져 떨어짐 → 양 울음소리 → 어둠 속에서 8번째 카드가 돌며 나타남
function dsShatter(s){
 const ok=()=>ds===s;
 setTimeout(()=>{if(!ok())return;s.fall=true;s.enter='';bgmStop().catch(()=>{});dsRender()},2600);
 // 다시 그리면 떨어지던 조각이 처음부터 다시 떨어지므로, 울음소리는 소리만 냄 (글자는 CSS 지연으로 나타남)
 setTimeout(()=>{if(!ok())return;
  try{if(GH_BASE){const au=new Audio(ghv(GH_BASE+'sfx/bleat.mp3'));au.volume=.9;au.play().catch(()=>{})}}catch{}},4300);
 setTimeout(()=>{if(!ok())return;s.fall=false;s.outer=true;s.taps=0;s.idx=dsList().length;s.enter='hid';s.say=true;
  try{localStorage.setItem(dsOuterKey(s.key),'1')}catch{}
  dsRender()},6600);
}
async function dsSave(j){
 const ci=await host.getCurrentCharacterIndex(),ch=await host.getCurrentChatIndex();
 const chat=await host.getChatFromIndex(ci,ch);if(!chat)throw Error('채팅을 찾지 못했어요');
 if(chat.isStreaming)throw Error('AI 답변이 끝난 뒤 골라 주세요');
 const next=JSON.parse(JSON.stringify(chat));next.scriptstate=next.scriptstate||{};
 next.scriptstate['$ds_pick']=j.id;next.scriptstate['$JOB']=String(j.n);
 for(let k=1;k<=8;k++)next.scriptstate['$J0'+k]=k===j.n?'1':'';
 await host.setChatToIndex(ci,ch,next);
 const chk=await host.getChatFromIndex(ci,ch);
 if(!chk||!chk.scriptstate||chk.scriptstate['$ds_pick']!==j.id)throw Error('저장 권한이 거부된 상태예요. RisuAI를 새로고침한 뒤 다시 고르고, Confirm 창에서 YES를 눌러 주세요');
}
async function dsClose(keepBgm){
 if(!ds)return;const r=ds.root;ds=null;if(!keepBgm)bgmStop().catch(()=>{});
 try{await r.remove()}catch{}release(r);
}
async function dsOpen(){
 if(ds||!doc)return;
 const assets={};
 const l=await doc.querySelectorAll('[class*="dm-dsa-"]');const n=l?await l.length():0;
 for(let i=0;i<n;i++){const el=await l.at(i);try{const cls=await el.getClassName()||'',st=await el.getStyleAttribute()||'';
  const k=(cls.match(/dm-dsa-([A-Za-z0-9]+)/)||[])[1],u=(st.match(/url\((['"]?)(.*?)\1\)/)||[])[2];if(k&&u)assets[k]=u}finally{release(el)}}
 bgmStart('destiny',assets.BGM).catch(e=>err('bgm',e));
 const body=await doc.querySelector('body');
 const root=await doc.createElement('div');await root.setClassName('dsx-root');
 const style=await doc.createElement('style');await style.setTextContent(DS_CSS);await root.appendChild(style);
 const view=await doc.createElement('div');await root.appendChild(view);
 await body.appendChild(root);release(body);
 const key=await chatKey();let outer=false;try{outer=localStorage.getItem(dsOuterKey(key))==='1'}catch{}
 ds={root,view,assets,mode:'intro',idx:1,detail:false,path:false,enter:'',ghost:0,msg:'',taps:0,key,outer};
 await dsRender();
}
let dsLastReq=null,dsLastChat=null;
async function dsScan(){
 const key=await chatKey();
 if(key!==dsLastChat){dsLastChat=key;dsLastReq=null;if(ds)dsClose()}
 const l=await doc.querySelectorAll('[class*="dm-dsreq-"]');const n=l?await l.length():0;
 if(!n)return;
 const el=await l.at(n-1);let cls='';try{cls=await el.getClassName()||''}finally{release(el)}
 const req=+((cls.match(/dm-dsreq-(\d+)/)||[])[1]||0);
 if(dsLastReq===null){dsLastReq=req;return}
 if(req>dsLastReq){dsLastReq=req;dsOpen().catch(e=>err('ds open',e))}
 else if(req<dsLastReq)dsLastReq=req;
}

let lastN=null,lastChat=null;
async function chatKey(){try{return (await host.getCurrentCharacterIndex())+':'+(await host.getCurrentChatIndex())}catch{return null}}
async function scan(){
 // Lua의 간이 연출은 숨김 (플러그인이 대신 재생)
 try{const l=await doc.querySelectorAll('[class*="dm-fx"]');if(l){const n=await l.length();for(let i=0;i<n;i++){const el=await l.at(i);try{await el.setStyle('display','none')}catch{}release(el)}}}catch(e){err('hide',e)}
 const key=await chatKey();
 if(key!==lastChat){lastChat=key;lastN=null}
 const list=await doc.querySelectorAll('[class*="dfx-q"]');if(!list)return;
 const n=await list.length();diag.seen=n;if(n>diag.maxSeen)diag.maxSeen=n;
 if(!n){if(lastN===null)lastN=0;return}
 const el=await list.at(n-1);let cls='';try{cls=await el.getClassName()||''}catch{}finally{release(el)}
 const g=k=>{const m=cls.match(new RegExp('dfx-'+k+'-([A-Za-z0-9_]+)'));return m?m[1]:''};
 const req=+g('n')||0;
 const rec=t=>{diag.hist.push(new Date().toLocaleTimeString()+' '+t);if(diag.hist.length>8)diag.hist.shift()};
 if(diag.lastReq!==String(req)){diag.lastReq=String(req);rec('표식 #'+req+' ('+g('k')+') 발견 · 기준 '+lastN+(playing?' · 재생 중이라 대기':''))}
 if(lastN===null){lastN=req;rec('첫 검사 → 기준만 잡음 (재생 안 함)');return}
 if(req>lastN){lastN=req;const k=g('k'),b=g('b');
  if(k==='book'){const pa=hexText(g('a')).split('|'),ev=pa[0],un=hexText(g('u'));
   if(pa[1]==='reborn'||pa[1]==='corrupt'){storyPlay(ev,null,un,pa[1],pa[2]).catch(e=>err('story',e));return}
   const bo=b?{code:b,name:hexText(g('t')),sub:hexText(g('fs')),f:{char:hexText(g('fc')),bg:hexText(g('fb')),mbg:hexText(g('fm')),mark:hexText(g('fk')),bgm:hexText(g('fg'))}}:null;
   storyRun=true;storyPlay(ev,bo,un,pa[1]||'spare').catch(e=>err('story',e)).finally(()=>{storyRun=false;if(nefQ){const a=nefQ;nefQ=null;setTimeout(()=>nefRaidPlay(a).catch(e=>err('nefraid',e)),300)}});return}
  if(k==='nefraid'){nefRaidPlay(hexText(g('a'))).catch(e=>err('nefraid',e));return}
  if(k==='battle'){let P=null;try{P=JSON.parse(hexText(g('a')))}catch(e){err('battle json',e)}if(P&&P.m==='scout')scoutPlay(P).catch(e=>err('scout',e));else if(P&&P.m==='adef')advDefPlay(P).catch(e=>err('advdef',e));else if(P)battlePlay(P,hexText(g('u'))).catch(e=>err('battle',e));return}
  if(k==='boss'&&b){const f={char:hexText(g('fc')),bg:hexText(g('fb')),mbg:hexText(g('fm')),mark:hexText(g('fk')),bgm:hexText(g('fg'))};
   if(await bossPlayLocal(b,hexText(g('t')),f,hexText(g('fs'))))return;
   if(await bossPlay(b,hexText(g('t')),hexText(g('fs'))))return}
  const A=hexText(g('a')),Sb=hexText(g('s'));
  if(k==='arcana'&&A.includes('|')){(async()=>{const as=A.split('|'),ss=Sb.split('|');for(let i=0;i<as.length;i++){while(playing)await new Promise(r=>setTimeout(r,200));await play(k,as[i],ss[i]||'',g('c'))}})();return}
  play(k,A,Sb,g('c'))}
 else if(req<lastN)lastN=req;
}
// 답변 아래 "다시보기 / 펼쳐보기" → dm-bkreq-<번호> 가 오르면 그 책을 엶
let bkLastReq=null,bkLastChat=null;
async function bkScan(){
 const key=await chatKey();
 if(key!==bkLastChat){bkLastChat=key;bkLastReq=null}
 const l=await doc.querySelectorAll('[class*="dm-bkreq-"]');const n=l?await l.length():0;
 if(!n)return;
 // 표식이 여러 개(둥지 버튼 줄 + 각 답변 아래 책 버튼)면 가장 큰 번호를 씀 → 일부만 다시 그려져도 놓치지 않음
 let req=-1,id='',un='';
 for(let i=0;i<n;i++){const el=await l.at(i);let cls='';try{cls=await el.getClassName()||''}finally{release(el)}
  const r=+((cls.match(/dm-bkreq-(\d+)/)||[])[1]||0);if(r>req){req=r;id=hexText((cls.match(/dm-bkid-([0-9a-f]+)/)||[])[1]||'');un=hexText((cls.match(/dm-bku-([0-9a-f]+)/)||[])[1]||'')}}
 if(bkLastReq===null){bkLastReq=req;return}
 if(req>bkLastReq){bkLastReq=req;const ip=id.split('|');const sc=(ip[2]||'').startsWith('S:')?ip[2].slice(2):'';if(ip[0].startsWith('lb:'))cbkPlay(ip[0],sc).catch(e=>err('cbk',e));else if(STORIES[ip[0]])shelfStory(ip[0],sc,un,ip[1]||undefined).catch(e=>err('story',e))}
 else if(req<bkLastReq)bkLastReq=req;
}

/* ---------- 새 채팅 옮기기 (베타): 저장 코드 만들기 / 불러오기 ----------
   만들기: 이 채팅의 상태($G)를 코드로 → 복사
   불러오기: 코드를 붙여 넣으면 채팅 변수 dm_import 에 넣음 → 채팅 화면의 [불러오기] 버튼으로 Lua 가 적용 */
const SV_TAG='DMSAVE1';
function svB64(str){const b=new TextEncoder().encode(str);let o='';for(let i=0;i<b.length;i+=0x8000)o+=String.fromCharCode.apply(null,b.subarray(i,i+0x8000));return btoa(o)}
function svUnB64(b64){const bin=atob(b64);const b=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)b[i]=bin.charCodeAt(i);return new TextDecoder().decode(b)}
function svMake(json){const S=JSON.parse(json);delete S.snap;delete S.bk;delete S.hpf;const js=JSON.stringify(S);const b=svB64(js);return SV_TAG+'.'+b.length+'.'+b}
function svRead(code){
 const c=String(code||'').replace(/\s+/g,'');
 const m=c.match(/^DMSAVE1\.(\d+)\.([A-Za-z0-9+/=]+)$/);
 if(!m)throw Error('저장 코드 형식이 아니에요. 처음(DMSAVE1.)부터 끝까지 전부 붙여 넣었는지 확인해 주세요.');
 if(+m[1]!==m[2].length)throw Error('코드가 잘렸어요 (길이 '+m[2].length+' / '+m[1]+'). 복사할 때 끝까지 선택됐는지 확인해 주세요.');
 let S;try{S=JSON.parse(svUnB64(m[2]))}catch{throw Error('코드를 풀지 못했어요. 다시 복사해 주세요.')}
 if(!S||typeof S!=='object'||!S.reg||!Array.isArray(S.codex))throw Error('이 봇의 저장 코드가 아니에요.');
 return S;
}
function svWin(title,inner){
 document.body.innerHTML=`<div class="sv"><div class="sv-box"><div class="sv-h"><b>${esc(title)}</b><small>베타</small><button class="sv-x" data-a="x">✕</button></div>${inner}<div class="sv-msg"></div></div></div>`;
}
async function svOpen(kind){
 if(playing)return;playing=true;
 let onClick=null;
 try{
  ensureHead();
  const ci=await host.getCurrentCharacterIndex(),ch=await host.getCurrentChatIndex();
  if(kind==='d'){
   const chat=await host.getChatFromIndex(ci,ch),ss=(chat&&chat.scriptstate)||{};
   let d={},e=null;try{d=JSON.parse(ss['$N_dbg']||'{}')}catch{}try{e=JSON.parse(ss['$E_sync']||'null')}catch{}
   const code=['[시스템 안내 (OOC)]',d.n||'(없음)','','["악마 / demon"이 들어간 줄] (메시지 '+(d.c||0)+'개)',...((d.h&&d.h.length)?d.h:['(없음)']),'','[마지막 저장 오류]',e?(e.w+' (메시지 '+e.l+'개): '+e.e):'(없음)'].join('\n');
   svWin('마지막 요청 확인',`<p class="sv-p">복사를 눌러서 그대로 붙여 넣어 주세요.</p><textarea class="sv-t" readonly>${esc(code)}</textarea>
     <div class="sv-btns"><button class="sv-b sv-go" data-a="copy">복사</button><button class="sv-b" data-a="x">닫기</button></div>`);
  }else if(kind==='x'){
   const chat=await host.getChatFromIndex(ci,ch);const g=chat&&chat.scriptstate&&chat.scriptstate['$G'];
   let code='',e='';try{if(!g)throw Error('아직 저장된 진행이 없어요.');code=svMake(g)}catch(x){e=String(x.message||x)}
   svWin('저장 코드 만들기',e?`<p class="sv-p">${esc(e)}</p><div class="sv-btns"><button class="sv-b" data-a="x">닫기</button></div>`
    :`<p class="sv-p">지금 진행 상태(도감·포로·둥지·레벨·지역·게이지)를 담은 코드예요. 전부 복사해서 새 채팅의 <b>저장 코드 불러오기</b>에 붙여 넣으세요. 이야기 본문은 옮겨지지 않아요.</p>
     <textarea class="sv-t" readonly>${esc(code)}</textarea><p class="sv-s">${(code.length/1024).toFixed(1)} KB</p>
     <div class="sv-btns"><button class="sv-b sv-go" data-a="copy">복사</button><button class="sv-b" data-a="x">닫기</button></div>`);
  }else{
   svWin('저장 코드 불러오기',`<p class="sv-p">다른 채팅에서 만든 저장 코드를 전부 붙여 넣으세요. 확인 창이 뜨면 YES를 눌러 주세요.</p>
    <textarea class="sv-t" placeholder="DMSAVE1. 으로 시작하는 코드"></textarea>
    <div class="sv-btns"><button class="sv-b sv-go" data-a="load">불러오기</button><button class="sv-b" data-a="x">닫기</button></div>`);
  }
  await host.showContainer('fullscreen');
  const msg=t=>{const m=document.querySelector('.sv-msg');if(m)m.textContent=t};
  let done;const end=new Promise(r=>done=r);let busy=false;
  onClick=async ev=>{
   const a=ev.target.closest&&ev.target.closest('[data-a]');if(!a||busy)return;const k=a.dataset.a;
   if(k==='x')return done();
   const t=document.querySelector('.sv-t');
   if(k==='copy'){
    let ok=false;try{await navigator.clipboard.writeText(t.value);ok=true}catch{}
    if(!ok){try{t.focus();t.select();t.setSelectionRange(0,t.value.length);ok=document.execCommand('copy')}catch{}}
    msg(ok?'복사했어요.':'자동 복사가 막혀 있어요. 위 칸을 길게 눌러 전체 선택 → 복사해 주세요.');
    if(!ok){t.focus();t.select()}
   }
   if(k==='load'){
    busy=true;
    try{
     const S=svRead(t.value);
     msg('저장하는 중… 확인 창이 뜨면 YES');
     const chat=await host.getChatFromIndex(ci,ch);if(!chat)throw Error('채팅을 찾지 못했어요.');
     if(chat.isStreaming)throw Error('AI 답변이 끝난 뒤 해 주세요.');
     const next=JSON.parse(JSON.stringify(chat));next.scriptstate=next.scriptstate||{};
     next.scriptstate['$dm_import']=JSON.stringify(S);
     await host.setChatToIndex(ci,ch,next);
     const chk=await host.getChatFromIndex(ci,ch);
     if(!chk||!chk.scriptstate||!chk.scriptstate['$dm_import'])throw Error('저장 권한이 거부된 상태예요. RisuAI를 새로고침한 뒤 다시 하고, 확인 창에서 YES를 눌러 주세요.');
     msg('받았어요. 채팅 화면에 뜬 [불러오기] 버튼을 눌러 적용해 주세요.');
     setTimeout(done,1600);
    }catch(x){msg(String(x.message||x))}
    busy=false;
   }
  };
  document.addEventListener('click',onClick);
  await end;
 }catch(e){err('save',e)}
 if(onClick)document.removeEventListener('click',onClick);
 document.body.innerHTML='';try{await host.hideContainer()}catch(e){err('close',e)}
 playing=false;
}
let svLast=null,svChat=null,nefQ=null,storyRun=false;
async function svScan(){
 const key=await chatKey();
 if(key!==svChat){svChat=key;svLast=null}
 const l=await doc.querySelectorAll('[class*="dm-xreq-"]');const n=l?await l.length():0;
 if(!n)return;
 let x=0,im=0,dq=0,lq=0,nq=0,na='3,2';
 for(let i=0;i<n;i++){const el=await l.at(i);let c='';try{c=await el.getClassName()||''}finally{release(el)}
  x=Math.max(x,+((c.match(/dm-xreq-(\d+)/)||[])[1]||0));im=Math.max(im,+((c.match(/dm-ireq-(\d+)/)||[])[1]||0));dq=Math.max(dq,+((c.match(/dm-dreq-(\d+)/)||[])[1]||0));lq=Math.max(lq,+((c.match(/dm-lreq-(\d+)/)||[])[1]||0));const nm=c.match(/dm-nreq-(\d+)/);if(nm&&+nm[1]>nq){nq=+nm[1];na=((c.match(/dm-nefa-(\d+x\d+)/)||[])[1]||'3x2').replace('x',',')}}
 if(svLast===null){svLast={x,im,dq,lq,nq};return}
 if(nq>(svLast.nq||0)){svLast.nq=nq;nefQ=na;setTimeout(()=>{if(nefQ&&!storyRun&&!playing){const a=nefQ;nefQ=null;nefRaidPlay(a).catch(e=>err('nefraid',e))}},2500)}   // 룩소르 첫 도착: 이벤트 책이 끝나면 1차 습격 연출 (책이 없으면 바로)
 if(nq<(svLast.nq||0))svLast.nq=nq;
 if(lq>(svLast.lq||0)){svLast.lq=lq;play('lock').catch(e=>err('lock',e));return}   // 이동 막힘
 if(dq>(svLast.dq||0)){svLast.dq=dq;svOpen('d').catch(e=>err('save',e))}
 else if(x>svLast.x){svLast.x=x;svOpen('x').catch(e=>err('save',e))}
 else if(im>svLast.im){svLast.im=im;svOpen('i').catch(e=>err('save',e))}
 if(lq<(svLast.lq||0))svLast.lq=lq;if(x<svLast.x)svLast.x=x;if(im<svLast.im)svLast.im=im;if(dq<(svLast.dq||0))svLast.dq=dq;
}
async function refresh(){
 if(stopped||!doc)return;
 if(running){if(diag.runSince&&Date.now()-diag.runSince>8000){diag.hist.push('검사 멈춤 → 다시 시작');running=false}else{again=true;return}}
 running=true;diag.runSince=Date.now();diag.scans++;diag.lastScan=Date.now();
 try{await scan()}catch(e){err('scan',e)}
 try{await dsScan()}catch(e){err('ds',e)}
 try{await bkScan()}catch(e){err('bk',e)}
 try{await svScan()}catch(e){err('sv',e)}
 try{await winScan()}catch(e){err('win',e)}
 finally{running=false;if(again){again=false;schedule()}}
}
function schedule(){if(stopped)return;clearTimeout(timer);timer=setTimeout(refresh,60)}
// 상태창 [WINDOW]: 화면에 들어온 뒤 1.5초 지나면 한 번 열림 (다시 그려져도 다시 안 열림)
const WIN_DONE=new Set(),WIN_SEEN={};let winT=null,winBusy=false,winVH=0,winVP=null,winSc=false;
// RisuAI는 채팅 속 class 이름 앞에 x-risu- 를 붙임 (CSS도 같이 바뀜) → 찾을 땐 [class*=], 붙일 땐 두 가지 다
const WC=n=>n+' x-risu-'+n,WRM=(c,n)=>c.replace(new RegExp('\\s*(x-risu-)?'+n+'(?=\\s|$)','g'),'');
async function winScan(){
 if(!doc||winBusy)return;winBusy=true;let pend=0;
 try{
  const l=await doc.querySelectorAll('[class*="dm-win-new"]');const n=l?await l.length():0;if(!n)return;
  // 화면 높이: 채팅 화면에 고정된 투명 막대(높이 100vh)를 하나 두고 그 크기로 잼 (플러그인 창의 innerHeight는 채팅 화면이 아님)
  // 플러그인이 켜져 있다는 표시(body.dmfx-on)도 붙임 → 상태창은 플러그인이 열어 줄 때까지 닫혀 있음 (먼저 열려 버리지 않게)
  try{
   if(!winVP){const body=await doc.querySelector('body');const r=await doc.createElement('div');await r.setStyleAttribute('position:fixed;left:0;top:0;width:1px;height:100vh;visibility:hidden;pointer-events:none;z-index:-1');await body.appendChild(r);winVP=r;release(body)}
   const r=await winVP.getBoundingClientRect();if(r&&r.height>100)winVH=r.height;
  }catch(e){winVP=null}
  try{const body=await doc.querySelector('body');const c=await body.getClassName()||'';if(!/\bdmfx-on\b/.test(c))await body.setClassName((c+' '+WC('dmfx-on')).trim());release(body)}catch{}
  if(!winSc){winSc=true;try{await doc.addEventListener('scroll',()=>{clearTimeout(winT);winT=setTimeout(()=>winScan().catch(e=>err('win',e)),120)},{capture:true,passive:true})}catch{}}
  const vh=winVH||800,now=Date.now();
  for(let i=0;i<n;i++){const el=await l.at(i);try{
   const cls=await el.getClassName()||'',k=(cls.match(/dm-wk-([\w-]+)/)||[])[1];if(!k)continue;
   if(WIN_DONE.has(k)){if(!/dm-win-(go|done)/.test(cls))await el.setClassName(WRM(cls,'dm-win-wait')+' '+WC('dm-win-done'));continue}
   if(!/dm-win-wait/.test(cls))await el.setClassName(cls+' '+WC('dm-win-wait'));
   pend++;
   let r=null;try{r=await el.getBoundingClientRect()}catch{r={top:0,bottom:vh,height:1}}   // 위치를 못 재면 그냥 열어 줌 (닫힌 채로 남지 않게)
   const need=Math.min(140,(r&&r.height||0)*.5);   // 창이 절반쯤(최대 140px) 화면에 들어와야 '보임'
   if(!(r&&r.bottom>need&&r.top<vh-need)){delete WIN_SEEN[k];continue}
   if(!WIN_SEEN[k])WIN_SEEN[k]=now;
   if(now-WIN_SEEN[k]>=1500){WIN_DONE.add(k);delete WIN_SEEN[k];pend--;await el.setClassName(WRM(await el.getClassName()||cls,'dm-win-wait')+' '+WC('dm-win-go'))}
  }finally{release(el)}}
 }finally{winBusy=false;clearTimeout(winT);if(pend>0)winT=setTimeout(()=>winScan().catch(e=>err('win',e)),300)}
}

let asked=false;
async function attach(){
 if(doc||stopped)return;
 try{
  if(!asked&&typeof host.requestPluginPermission==='function'){asked=true;try{diag.perm=String(await host.requestPluginPermission('mainDom'))}catch(e){diag.perm='오류'}}
  const d=await host.getRootDocument();
  if(!d){diag.doc='권한 없음';return}
  doc=d;diag.doc='연결됨';
  observer=await host.createMutationObserver(()=>schedule());
  // 화면이 통째로 다시 그려지지 않고 class 만 바뀌는 경우도 잡음
  try{await observer.observe(doc,{childList:true,subtree:true,attributes:true,attributeFilter:['class']})}
  catch{await observer.observe(doc,{childList:true,subtree:true})}
  schedule();
 }catch(e){diag.doc='오류';err('attach',e)}
}
await attach();
const poll=setInterval(()=>{if(!doc)attach();else if(!playing)schedule()},1500);

async function showDiag(){
 ensureHead();
 document.body.innerHTML='<div style="position:fixed;inset:0;overflow:auto;background:#0d0b08;color:#e6dccb;font:13px/1.8 sans-serif;padding:20px;white-space:pre-wrap" id="d"></div>';
 document.getElementById('d').textContent=['둥지 시스템 연출 + 운명선택 진단 v1.55.6','','페이지 접근: '+diag.doc+' (권한 응답: '+diag.perm+')','연출 표식 발견: '+diag.seen+'개 (지금까지 최대 '+diag.maxSeen+'개)','재생 횟수: '+diag.played,'화면 검사: '+diag.scans+'번 · 마지막 '+(diag.lastScan?Math.round((Date.now()-diag.lastScan)/1000)+'초 전':'없음'),'재생 중 표시: '+(playing?'예':'아니오')+' · 검사 중 표시: '+(running?'예':'아니오'),'','최근 기록:',...(diag.hist.length?diag.hist:['(없음)']),'',
  '최근 오류:',...(diag.errors.length?diag.errors:['없음']),'','[미리보기] 아래 화면을 누르면 닫혀요.'].join('\n');
 document.body.addEventListener('click',async()=>{document.body.innerHTML='';try{await host.hideContainer()}catch{}},{once:true});
 await host.showContainer('fullscreen');
}
if(typeof host.registerSetting==='function'){try{await host.registerSetting('둥지 시스템 연출 진단',showDiag,'✦','html','demon-fx-diag')}catch(e){err('setting',e)}}
if(typeof host.onUnload==='function')await host.onUnload(async()=>{stopped=true;try{await dsClose()}catch{}try{await bossClose()}catch{}clearInterval(poll);clearTimeout(timer);try{await observer?.disconnect()}catch{}});
})();
