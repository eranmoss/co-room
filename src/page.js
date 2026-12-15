// The room. Header: goal, people, agent status, session. Left: the conversation. Right: the shared
// working surface the facilitator keeps current (discussing now, structure, diagram, options,
// evidence) and the decisions. People, invites and host tools live in a drawer.
// NOTE: this is a template literal; a backslash here is an escape. Regexes below avoid them.
export function pageHtml() {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='14' fill='%231d4ed8'/%3E%3Cpath d='M12 16h26a6 6 0 0 1 6 6v12a6 6 0 0 1-6 6H24l-8 7v-7h-4a6 6 0 0 1-6-6V22a6 6 0 0 1 6-6z' fill='%23fff'/%3E%3Cpath d='M30 28h22a6 6 0 0 1 6 6v10a6 6 0 0 1-6 6h-2v6l-7-6H30a6 6 0 0 1-6-6V34a6 6 0 0 1 6-6z' fill='%237ea6f5' stroke='%231d4ed8' stroke-width='3'/%3E%3C/svg%3E">
<title>Co-work room</title>
<script src="https://cdnjs.cloudflare.com/ajax/libs/mermaid/11.4.1/mermaid.min.js"></script>
<style>
:root{--bg:#f7f6f3;--fg:#1c1917;--muted:#6b665f;--line:#e2ded7;--card:#fff;--agent:#eef4ff;--agentline:#7ea6f5;--sys:#f1efeb;--excl:#fdf1c7;--info:#1d4ed8;--bad:#b91c1c;--ok:#15803d;--warn:#b45309;--purple:#6d28d9}
@media(prefers-color-scheme:dark){:root{--bg:#1a1917;--fg:#f4f2ee;--muted:#a39d94;--line:#3d3934;--card:#262320;--agent:#1f2a3d;--agentline:#4f7fdb;--sys:#2a2724;--excl:#3d3520}}
*{box-sizing:border-box}[hidden]{display:none!important}html,body{height:100%}
body{margin:0;background:var(--bg);color:var(--fg);font:15px/1.5 system-ui,sans-serif;display:flex;flex-direction:column}
header{background:var(--card);border-bottom:1px solid var(--line);padding:8px 16px;display:flex;flex-wrap:wrap;align-items:center;gap:8px 16px}
header .goal{font-size:17px;font-weight:600;flex:1 1 420px;min-width:0}header .goal .unset{color:var(--muted);font-weight:500}
.repo{display:inline-flex;align-items:center;gap:6px;padding:2px 10px;border-radius:6px;background:var(--agent);border:1px solid var(--agentline);font-size:13px;font-weight:600;white-space:nowrap;margin-right:8px;vertical-align:middle}.repo code{font-weight:400;color:var(--muted)}
.phase{display:flex;gap:0;align-items:center;flex-basis:100%;font-size:12px;color:var(--muted);margin-top:2px}.phase span{padding:2px 10px;border:1px solid var(--line);border-right:0;background:var(--bg)}.phase span:first-child{border-radius:10px 0 0 10px}.phase span:last-child{border-right:1px solid var(--line);border-radius:0 10px 10px 0}.phase span.on{background:var(--info);color:#fff;border-color:var(--info);font-weight:600}.phase span.done{color:var(--ok)}
.pill{display:inline-flex;align-items:center;gap:6px;padding:2px 10px;border-radius:12px;font-size:12px;border:1px solid var(--warn);color:var(--warn);cursor:help}.pill.local{border-color:var(--line);color:var(--muted)}
#proposal{display:flex;align-items:center;gap:8px;padding:6px 16px;border-top:1px solid var(--line);background:var(--excl);font-size:13px}#proposal .t{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
header .right{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.meta{color:var(--muted);font-size:13px}code{font-family:ui-monospace,monospace;font-size:13px}
.av{display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;border-radius:13px;color:#fff;font-size:12px;font-weight:700;margin-left:-6px;border:2px solid var(--card);position:relative}
.av.off{opacity:.45}.avs{display:inline-flex;margin-left:6px}.av.agent{background:var(--info)}
.c0{background:#0e7490}.c1{background:#b45309}.c2{background:#6d28d9}.c3{background:#15803d}.c4{background:#be185d}.c5{background:#4338ca}.c6{background:#a16207}.c7{background:#0f766e}
.bar{padding:6px 16px;font-size:13px;border-bottom:1px solid var(--line)}
#publicBar{background:var(--bad);color:#fff;font-weight:600}#exclBar{background:var(--excl)}
.layout{flex:1;display:grid;grid-template-columns:minmax(380px,5fr) 6px minmax(360px,6fr);min-height:0}
@media(max-width:900px){.layout{grid-template-columns:1fr}.surface,.splitter{display:none}}
.conv{display:flex;flex-direction:column;min-height:0;border-right:1px solid var(--line)}
#log{flex:1;overflow-y:auto;padding:12px 16px;display:flex;flex-direction:column;gap:6px}
.surface{overflow-y:auto;padding:12px 16px;background:var(--bg)}
button{padding:6px 12px;border:1px solid var(--line);border-radius:6px;background:var(--card);color:var(--fg);cursor:pointer;font:inherit;font-size:13px}
button.primary{background:var(--info);color:#fff;border-color:var(--info)}button.danger{background:var(--bad);color:#fff;border-color:var(--bad)}.closedlg label{display:flex;gap:8px;align-items:flex-start;margin:6px 0;font-size:14px}.closedlg label small{display:block;color:var(--muted);font-size:12px}.closedlg label.off{opacity:.5}.closedlg .grp{font-size:11px;text-transform:uppercase;letter-spacing:.05em;color:var(--muted);margin-top:10px}button.sm{padding:3px 8px;font-size:12px}
.badge{display:inline-block;padding:0 7px;border-radius:9px;font-size:11px;border:1px solid var(--line);color:var(--muted);margin-left:4px;vertical-align:middle;white-space:nowrap}
.badge.warn{background:var(--warn);color:#fff;border-color:var(--warn)}.badge.BUILD{background:var(--info);color:#fff;border-color:var(--info)}
.badge .busy{display:inline-block;width:8px;height:8px;border-radius:4px;background:var(--info);animation:blink 1.2s infinite;vertical-align:middle}
.badge.implemented,.badge.simulated{background:var(--ok);color:#fff;border-color:var(--ok)}.badge.authorized{color:var(--ok);border-color:var(--ok);font-weight:600}
.dcard.s-implemented,.dcard.s-simulated{border-left-color:var(--ok)}
.badge.high{color:var(--ok);border-color:var(--ok)}.badge.medium{color:var(--warn);border-color:var(--warn)}.badge.low{color:var(--muted)}
.badge.k-decision{color:var(--ok);border-color:var(--ok)}.badge.k-question,.badge.k-clarify,.badge.k-nudge{color:var(--warn);border-color:var(--warn)}.badge.k-answer,.badge.k-fact{color:var(--info);border-color:var(--info)}.badge.k-suggestion{color:var(--purple);border-color:var(--purple)}
.msg{max-width:860px;padding:6px 10px 6px 12px;border-radius:8px;background:var(--card);border:1px solid var(--line);border-left-width:4px}
.msg .who{font-size:12px;color:var(--muted);margin-bottom:2px;display:flex;align-items:center;gap:6px}.msg .who b{color:var(--fg)}.msg .who .av{margin:0;width:20px;height:20px;font-size:10px;border:0}
.msg .txt{white-space:pre-wrap;word-wrap:break-word}
.msg.agent{background:var(--agent);border-left-color:var(--agentline)}
.msg.k-decision{border-left-color:var(--ok)}.msg.k-question,.msg.k-clarify,.msg.k-nudge{border-left-color:var(--warn)}.msg.k-suggestion{border-left-color:var(--purple)}.msg.k-summary{border-left-color:var(--muted)}
.msg.excluded{background:var(--excl)}
.msg .concl{font-size:15px}.msg .why{margin-top:4px}.msg details{margin-top:6px}.msg summary{cursor:pointer;color:var(--muted);font-size:13px}.msg .detail{white-space:pre-wrap;margin-top:4px;font-size:14px}.msg .src{margin-top:6px}
.src code,.card .links code{background:var(--bg);padding:1px 6px;border-radius:4px;margin:0 6px 4px 0;display:inline-block;cursor:pointer;border:1px solid var(--line)}.src code:hover,.card .links code:hover{border-color:var(--info);color:var(--info)}
.card.now .row{font-size:15px;grid-template-columns:120px 1fr}.card.now .row .k{font-size:12px}.card.now .agreed{font-weight:600}.card.now .agreed.none{color:var(--warn)}
.q1{font-size:15px;font-weight:600;margin:2px 0 4px}
#viewer{position:fixed;inset:5% 5%;background:var(--card);border:1px solid var(--line);border-radius:10px;z-index:30;display:flex;flex-direction:column;box-shadow:0 10px 40px rgba(0,0,0,.3)}#viewer .hd{display:flex;gap:10px;align-items:center;padding:10px 14px;border-bottom:1px solid var(--line)}#viewer pre{flex:1;overflow:auto;margin:0;padding:12px 14px;font-size:12.5px;line-height:1.45}#viewer .hl{background:var(--excl)}
.msg .orig{font-size:12px;color:var(--muted);margin-top:2px}.msg .fix{margin-left:6px}
.activity{font-size:12px;color:var(--muted);padding:2px 12px;border-left:2px dotted var(--line)}
.conv.drop{outline:3px dashed var(--info);outline-offset:-6px}.conv.drop::after{content:'Drop to share with the room';position:absolute;left:0;right:0;top:40%;text-align:center;font-size:18px;color:var(--info)}
.conv{position:relative}.file{display:inline-flex;align-items:center;gap:8px;padding:6px 10px;border:1px solid var(--line);border-radius:6px;background:var(--bg);margin-top:4px}.file img{max-width:360px;max-height:240px;display:block;border-radius:4px}
#clip{padding:6px 10px}#uploads{font-size:12px;color:var(--muted);padding:0 16px 6px;background:var(--card)}
.typing{display:flex;align-items:center;gap:8px;padding:6px 12px;color:var(--muted);font-size:13px;background:var(--agent);border:1px dashed var(--agentline);border-radius:8px;max-width:860px}
.typing.human{background:transparent;border-color:var(--line)}
.media{display:flex;gap:6px;align-items:center;padding:4px 16px 0;background:var(--card);flex-wrap:wrap}.media .sep{width:1px;height:20px;background:var(--line);margin:0 4px}
.hsplit{height:8px;cursor:row-resize;background:var(--card);border-top:1px solid var(--line);position:relative}.hsplit::after{content:'';position:absolute;left:50%;top:2px;width:44px;height:4px;margin-left:-22px;border-radius:2px;background:var(--line)}.hsplit:hover::after,.hsplit.drag::after{background:var(--agentline)}.media button.on{background:var(--ok);color:#fff;border-color:var(--ok)}.media button.rec{background:var(--bad);color:#fff;border-color:var(--bad)}
#interim{font-size:13px;color:var(--muted);font-style:italic;padding:0 16px 4px;background:var(--card);min-height:0}
#screens{display:none;flex-direction:column;gap:6px;margin-bottom:10px}#screens.on{display:flex}#screens video{width:100%;max-height:420px;background:#000;border-radius:8px;border:1px solid var(--line);cursor:zoom-in}#screens .who{font-size:12px;color:var(--muted);display:flex;align-items:center;gap:8px}#screens .who .sp{flex:1}
#screens div:fullscreen{background:#000;display:flex;flex-direction:column}#screens div:fullscreen video{flex:1;max-height:none;border:0;border-radius:0;object-fit:contain;cursor:zoom-out}#screens div:fullscreen .who{color:#ddd;padding:6px 10px}
.badge.k-spoken{color:var(--muted)}
.typing i{display:inline-block;width:6px;height:6px;border-radius:3px;background:var(--agentline);animation:blink 1.2s infinite}.typing i:nth-child(2){animation-delay:.2s}.typing i:nth-child(3){animation-delay:.4s}
@keyframes blink{0%,80%,100%{opacity:.25}40%{opacity:1}}
.av.agent.busy{animation:pulse 1.2s infinite}@keyframes pulse{0%,100%{box-shadow:0 0 0 0 rgba(29,78,216,.5)}50%{box-shadow:0 0 0 6px rgba(29,78,216,0)}}
.actions{display:flex;gap:6px;flex-wrap:wrap;padding:4px 16px 0;background:var(--card)}
form{display:flex;gap:8px;padding:8px 16px 10px;background:var(--card);position:relative}
textarea{flex:1;resize:vertical;height:96px;min-height:56px;max-height:70vh;padding:10px;border:1px solid var(--line);border-radius:6px;background:var(--bg);color:var(--fg);font:inherit;font-size:15px;line-height:1.5}
.splitter{width:6px;cursor:col-resize;background:transparent;margin:0 -3px;z-index:3;position:relative}.splitter:hover,.splitter.drag{background:var(--agentline)}
.mention{position:absolute;bottom:100%;left:16px;margin-bottom:4px;background:var(--card);border:1px solid var(--line);border-radius:6px;box-shadow:0 4px 12px rgba(0,0,0,.12);min-width:220px;max-height:200px;overflow-y:auto;z-index:5}
.mention div{padding:6px 10px;cursor:pointer}.mention div.sel{background:var(--agent)}.mention .k{color:var(--muted);font-size:12px;margin-left:6px}
.card{background:var(--card);border:1px solid var(--line);border-radius:8px;padding:10px 12px;margin-bottom:10px}
.card .hd{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:4px}.card .hd b{font-size:14px}.card .hd .sp{flex:1}
.card .body{font-size:14px;white-space:pre-wrap;word-wrap:break-word}.card .body ul{margin:4px 0 4px 18px;padding:0}
.card.now{border-left:4px solid var(--info)}.card.now .row{display:grid;grid-template-columns:130px 1fr;gap:4px 10px;font-size:14px}.card.now .row .k{color:var(--muted);font-size:12px;text-transform:uppercase;letter-spacing:.04em;padding-top:2px}
.card .links{margin-top:6px;font-size:12px}.card .links code{background:var(--bg);padding:1px 5px;border-radius:4px;margin-right:6px;display:inline-block;margin-bottom:3px}
.card .diagram{overflow-x:auto;background:var(--bg);border-radius:6px;padding:6px}.card .diagram svg{max-width:100%;height:auto}
.sub{font-size:11px;text-transform:uppercase;letter-spacing:.05em;color:var(--muted);margin:14px 0 6px}
.dcard{border:1px solid var(--line);border-left-width:4px;border-radius:6px;padding:6px 10px;margin-bottom:6px;background:var(--card)}.dcard .t{margin:3px 0}.dcard .ev{font-size:12px;color:var(--muted)}
.dcard.s-confirmed,.dcard.s-authorized{border-left-color:var(--ok)}.dcard.s-agreed,.dcard.s-reopened{border-left-color:var(--warn)}.dcard.s-proposed{border-left-color:var(--line)}.dcard.s-parked,.dcard.s-rejected{opacity:.6}.dcard.disputed{border-color:var(--warn)}
.controls button{margin:2px 3px 0 0}
/* graphical cards: icons, status medallions, a progress track, confidence meters */
:root{--ok-t:color-mix(in srgb,var(--ok) 12%,var(--card));--warn-t:color-mix(in srgb,var(--warn) 13%,var(--card));--info-t:color-mix(in srgb,var(--info) 10%,var(--card));--purple-t:color-mix(in srgb,var(--purple) 11%,var(--card));--mute-t:color-mix(in srgb,var(--muted) 13%,var(--card));--lift:0 1px 2px rgba(28,25,23,.05),0 6px 16px -10px rgba(28,25,23,.28)}
.ic{display:inline-flex;align-items:center;justify-content:center;flex:none;line-height:1}.ic svg{width:1em;height:1em;stroke:currentColor;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.tile{width:32px;height:32px;border-radius:10px;font-size:17px;background:var(--mute-t);color:var(--muted)}
.card{border-radius:12px;padding:12px 14px;box-shadow:var(--lift);position:relative}
.card.bk{--ac:var(--muted);--act:var(--mute-t);border-top:3px solid var(--ac)}
.card.bk .tile,.card.wk .tile{background:var(--act);color:var(--ac)}
.card .ttl{display:flex;flex-direction:column;min-width:0;line-height:1.25}.card .ttl .kind{font-size:10px;text-transform:uppercase;letter-spacing:.09em;font-weight:700;color:var(--ac)}.card .ttl b{font-size:15px}
.card.bk .hd,.card.wk .hd,.card.now .hd{gap:10px;margin-bottom:8px;flex-wrap:nowrap}.card .hd .meta{white-space:nowrap}
.bk.k-structure{--ac:var(--info);--act:var(--info-t)}.bk.k-diagram{--ac:var(--purple);--act:var(--purple-t)}.bk.k-options{--ac:var(--warn);--act:var(--warn-t)}.bk.k-evidence{--ac:var(--ok);--act:var(--ok-t)}
.card.now{--ac:var(--info);border:1px solid color-mix(in srgb,var(--info) 32%,var(--line));border-left-width:1px;background:linear-gradient(140deg,var(--info-t),var(--card) 60%)}
.card.now .tile{background:var(--info);color:#fff}
.now .grid{display:flex;flex-wrap:wrap;gap:8px}
.now .sec{flex:1 1 230px;background:var(--card);border:1px solid var(--line);border-radius:10px;padding:8px 10px 9px;min-width:0;font-size:14px}.now .sec.wide{flex-basis:100%}
.now .sec .k{display:flex;align-items:center;gap:6px;font-size:11px;text-transform:uppercase;letter-spacing:.07em;font-weight:700;color:var(--muted);margin-bottom:4px}.now .sec .k .ic{font-size:14px}
.now .sec.discussing .v{font-size:16px;font-weight:600;line-height:1.35}
.now .sec.options .k{color:var(--warn)}.now .sec.options ul{list-style:none;margin:0;padding:0;counter-reset:opt;display:grid;gap:5px}
.now .sec.options li{counter-increment:opt;display:flex;gap:9px;align-items:baseline;background:var(--warn-t);border-radius:8px;padding:5px 9px}
.now .sec.options li::before{content:counter(opt,upper-alpha);font-weight:800;font-size:12px;color:var(--warn)}
.now .sec.evidence .k{color:var(--info)}
.now .sec.agreed{background:var(--ok-t);border-color:color-mix(in srgb,var(--ok) 35%,var(--line));font-weight:600}.now .sec.agreed .k{color:var(--ok)}
.now .sec.agreed.none{background:var(--mute-t);border-color:var(--line);font-weight:400;color:var(--muted)}.now .sec.agreed.none .k{color:var(--muted)}
.card .body ul{list-style:none;margin:4px 0;padding:0}.card.bk .body li{position:relative;padding-left:16px}.card.bk .body li::before{content:'';position:absolute;left:3px;top:.62em;width:6px;height:6px;border-radius:2px;background:var(--ac);opacity:.75}
.ghd{display:flex;align-items:center;gap:7px;margin:12px 0 6px;font-size:12px;color:var(--muted)}.ghd b{color:var(--fg);font-size:13px}.ghd .dot{width:9px;height:9px;border-radius:50%;background:var(--gc,var(--muted))}.ghd .n{background:var(--mute-t);border-radius:9px;padding:0 7px;font-weight:700;font-size:11px;color:var(--fg)}
.dcard{--sc:var(--muted);--st:var(--mute-t);display:grid;grid-template-columns:46px minmax(0,1fr);column-gap:12px;border:1px solid var(--line);border-left-width:1px;border-radius:12px;padding:11px 13px 10px 11px;margin-bottom:8px;background:var(--card);box-shadow:var(--lift);position:relative}
.dcard .side{display:flex;flex-direction:column;align-items:center;gap:3px}
.dcard .medal{width:44px;height:44px;border-radius:50%;background:var(--st);color:var(--sc);font-size:22px;border:2px solid color-mix(in srgb,var(--sc) 40%,transparent)}
.dcard .num{font-size:12px;font-weight:800;letter-spacing:.02em}.dcard .num small{font-weight:500;color:var(--muted);font-size:10px}
.dcard .top{display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-height:20px}.dcard .state{font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:.07em;color:var(--sc)}.dcard .top .sp{flex:1}
.dcard .t{font-size:15px;font-weight:600;line-height:1.35;margin:3px 0 6px}
.dcard.s-agreed,.dcard.s-reopened{--sc:var(--warn);--st:var(--warn-t);border-color:color-mix(in srgb,var(--warn) 45%,var(--line));background:linear-gradient(100deg,var(--warn-t),var(--card) 42%)}
.dcard.s-confirmed{--sc:var(--ok);--st:var(--ok-t)}.dcard.s-authorized{--sc:var(--info);--st:var(--info-t)}
.dcard.s-implemented,.dcard.s-simulated{--sc:var(--ok);--st:var(--ok)}.dcard.s-implemented .medal,.dcard.s-simulated .medal{color:#fff;border-color:var(--ok)}
.dcard.s-parked,.dcard.s-rejected{opacity:.62;box-shadow:none}.dcard.s-proposed{border-left-color:var(--line)}
.dcard.disputed{border-color:var(--bad)}
.kindp{display:inline-flex;align-items:center;gap:4px;font-size:10px;font-weight:800;letter-spacing:.07em;border-radius:6px;padding:2px 7px;background:var(--mute-t);color:var(--muted)}.kindp.BUILD{background:var(--info);color:#fff}.kindp .ic{font-size:12px}
.conf{display:inline-flex;align-items:flex-end;gap:2px;height:13px}.conf i{width:4px;border-radius:1px;background:var(--line)}.conf i:nth-child(1){height:5px}.conf i:nth-child(2){height:9px}.conf i:nth-child(3){height:13px}
.conf.low i:nth-child(1){background:var(--muted)}.conf.medium i:nth-child(-n+2){background:var(--warn)}.conf.high i{background:var(--ok)}.confl{font-size:11px;color:var(--muted);margin-left:-3px}
.track{display:flex;margin:2px 0 8px;max-width:440px}.track .st{flex:1;position:relative;padding-top:15px;font-size:10px;text-align:center;color:var(--muted);letter-spacing:.02em;white-space:nowrap}
.track .st::before{content:'';position:absolute;top:2px;left:50%;width:10px;height:10px;margin-left:-5px;border-radius:50%;background:var(--card);border:2px solid var(--line);box-sizing:border-box;z-index:1}
.track .st::after{content:'';position:absolute;top:6px;left:50%;width:100%;height:2px;background:var(--line)}.track .st:last-child::after{display:none}
.track .st.done::before{background:var(--sc);border-color:var(--sc)}.track .st.done::after{background:var(--sc)}
.track .st.cur{color:var(--fg);font-weight:700}.track .st.cur::before{background:var(--sc);border-color:var(--sc);box-shadow:0 0 0 4px color-mix(in srgb,var(--sc) 24%,transparent)}
.who2{display:flex;align-items:center;gap:5px 12px;flex-wrap:wrap;font-size:12px;color:var(--muted)}.who2 .g{display:inline-flex;align-items:center;gap:5px}.who2 .av{margin-left:0;width:22px;height:22px;font-size:10px;border-width:0}.who2 .av+.av{margin-left:-7px;border:2px solid var(--card);box-sizing:content-box}
.flag{display:inline-flex;align-items:center;gap:4px;font-size:11px;font-weight:700;border-radius:6px;padding:1px 7px;background:color-mix(in srgb,var(--bad) 12%,var(--card));color:var(--bad)}
.dcard .controls{margin-top:7px}.dcard .controls button{border-radius:7px}
.card.wk{--ac:var(--muted);--act:var(--mute-t);overflow:hidden}.wk.w-running{--ac:var(--info);--act:var(--info-t);border-color:color-mix(in srgb,var(--info) 35%,var(--line))}.wk.w-completed,.wk.w-simulated{--ac:var(--ok);--act:var(--ok-t)}.wk.w-failed,.wk.w-cancelled,.wk.w-cancelling{--ac:var(--warn);--act:var(--warn-t)}
.wk.w-running::before{content:'';position:absolute;left:0;top:0;height:3px;width:38%;background:linear-gradient(90deg,transparent,var(--info),transparent);animation:sweep 1.7s linear infinite}
.wk.w-running .tile .ic{animation:spin 3s linear infinite}.dcard.building{border-color:color-mix(in srgb,var(--info) 45%,var(--line));background:linear-gradient(100deg,var(--info-t),var(--card) 42%)}.dcard.building .medal{animation:spin 3s linear infinite}.seework{font-size:12px;color:var(--info)}.snapdlg{position:fixed;inset:0;z-index:50;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;padding:16px}.snapdlg .box{background:var(--card);color:var(--fg);border:1px solid var(--line);border-radius:12px;padding:14px;display:flex;flex-direction:column;gap:8px;width:min(720px,100%);max-height:100%;overflow:auto}.snapdlg img{max-width:100%;max-height:50vh;object-fit:contain;border:1px solid var(--line);border-radius:8px;background:#000}.snapdlg textarea{min-height:64px;font:inherit;padding:8px;border-radius:8px;border:1px solid var(--line);background:var(--bg);color:var(--fg)}.snapdlg .row{display:flex;gap:8px;align-items:center}.dcard .acc{margin:6px 0 2px;font-size:13px}.dcard .acc span{font-size:11px;text-transform:uppercase;letter-spacing:.04em;color:var(--muted)}.dcard .acc ul{margin:2px 0 0;padding-left:18px}.dcard .try{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin:8px 0 2px}.btnlink{display:inline-flex;align-items:center;gap:6px;background:var(--ok);color:#fff;font-weight:600;font-size:13px;padding:6px 12px;border-radius:8px;text-decoration:none}.btnlink:hover{filter:brightness(1.08)}.dcard .trace{display:flex;gap:10px;align-items:center;flex-wrap:wrap;font-size:12px;margin:6px 0 2px}.dcard .trace a{color:var(--info)}.dcard .trace .chk{display:inline-flex;align-items:center;gap:4px;font-weight:600}.dcard .trace .chk.ok{color:var(--ok)}.dcard .trace .chk.bad{color:var(--bad)}
.wk .steps{margin-top:8px;font-family:ui-monospace,monospace;font-size:12px;white-space:pre-wrap;background:var(--bg);border-radius:8px;padding:7px 10px;color:var(--muted)}
.wk .wstate{font-size:10px;text-transform:uppercase;letter-spacing:.09em;font-weight:700;color:var(--ac)}
#questions .qcard{display:flex;gap:10px;align-items:center;background:var(--warn-t);border:1px solid color-mix(in srgb,var(--warn) 30%,var(--line));border-radius:12px;padding:9px 12px;margin:3px 0;color:var(--fg)}#questions .qcard .tile{background:var(--warn);color:#fff}#questions .qcard.rest{background:var(--card);border-color:var(--line)}#questions .qcard.rest .tile{background:var(--mute-t);color:var(--muted)}
@keyframes sweep{0%{transform:translateX(-100%)}100%{transform:translateX(265%)}}@keyframes spin{to{transform:rotate(360deg)}}
@keyframes pop{0%{opacity:0;transform:translateY(10px) scale(.98)}100%{opacity:1;transform:none}}@keyframes halo{0%,100%{box-shadow:var(--lift),0 0 0 0 color-mix(in srgb,var(--warn) 45%,transparent)}55%{box-shadow:var(--lift),0 0 0 7px transparent}}
.pop{animation:pop .42s cubic-bezier(.2,.8,.25,1.15) both}.dcard.s-agreed,.dcard.s-reopened{animation:halo 2.6s ease-out infinite}.dcard.s-agreed.pop,.dcard.s-reopened.pop{animation:pop .42s cubic-bezier(.2,.8,.25,1.15) both,halo 2.6s ease-out .5s infinite}
@media(prefers-color-scheme:dark){.dcard .state,.dcard .medal{color:color-mix(in srgb,var(--sc) 55%,#fff)}.card .ttl .kind,.wk .wstate,.card.bk .tile,.card.wk .tile{color:color-mix(in srgb,var(--ac) 55%,#fff)}.flag{color:color-mix(in srgb,var(--bad) 45%,#fff);background:color-mix(in srgb,var(--bad) 28%,var(--card))}.now .sec.options .k,.now .sec.options li::before{color:color-mix(in srgb,var(--warn) 55%,#fff)}.now .sec.evidence .k{color:color-mix(in srgb,var(--info) 50%,#fff)}.now .sec.agreed .k{color:color-mix(in srgb,var(--ok) 55%,#fff)}.dcard.s-implemented .medal,.dcard.s-simulated .medal{color:#fff}}
@media(prefers-reduced-motion:reduce){.pop,.dcard,.dcard .medal,.wk::before,.wk .tile .ic{animation:none!important}}
#gate{position:fixed;inset:0;background:var(--bg);display:flex;align-items:center;justify-content:center;z-index:20}#gate .card{width:380px}
#gate input{width:100%;padding:8px;margin:8px 0 12px;border:1px solid var(--line);border-radius:6px;background:var(--bg);color:var(--fg);font:inherit}
.err{color:var(--bad)}.ok{color:var(--ok)}
.drawer{position:fixed;top:0;right:0;bottom:0;width:380px;max-width:100%;background:var(--card);border-left:1px solid var(--line);box-shadow:-6px 0 20px rgba(0,0,0,.15);padding:14px 16px;overflow-y:auto;z-index:15;font-size:14px}
.drawer h3{margin:0 0 8px;font-size:15px;display:flex;align-items:center;gap:8px}.drawer .close{margin-left:auto}
.drawer ul{list-style:none;margin:0;padding:0}.drawer ul>li{padding:4px 0;display:flex;align-items:center;gap:8px}
#byoa ol li{display:list-item;padding:2px 0;line-height:1.45}#byoa code{background:var(--bg);padding:0 4px;border-radius:3px}
#me{font-size:13px;color:var(--muted);white-space:nowrap}#me b{color:var(--fg)}
.drawer li.agent{display:block;padding:8px 0;border-top:1px solid var(--line)}.drawer li.agent .top{display:flex;align-items:center;gap:8px}.drawer li.agent .desc{margin:4px 0 0 34px;font-size:13px;color:var(--muted);line-height:1.4}.drawer li.agent .desc code{display:block;margin:2px 0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.drawer li.agent .desc button{margin-top:4px}
.row{display:flex;gap:6px;margin-bottom:6px}.row input{flex:1;padding:7px 8px;border:1px solid var(--line);border-radius:6px;background:var(--bg);color:var(--fg);font:inherit;font-size:13px;min-width:0}
.wait{border:1px solid var(--warn);background:var(--excl);border-radius:6px;padding:8px 10px;margin:6px 0}.wait .who{font-weight:600}.wait .meta{margin:2px 0 6px}.wait button{margin-right:6px}
.dot{display:inline-block;width:8px;height:8px;border-radius:4px;background:var(--line)}.dot.on{background:#16a34a}
.apps{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:0 0 10px;padding:8px 10px;border:1px solid var(--line);border-radius:10px;background:var(--card)}.apps .lbl{font-size:11px;text-transform:uppercase;letter-spacing:.05em;color:var(--muted);margin-right:2px}.btnlink.alt{background:var(--card);color:var(--fg);border:1px solid var(--line)}.asg{display:flex;gap:10px;border:1px solid var(--line);border-left:4px solid var(--purple);border-radius:10px;background:var(--card);padding:8px 10px;margin-bottom:6px}.asg.a-running{background:linear-gradient(100deg,var(--purple-t),var(--card) 42%)}.asg.a-failed{border-left-color:var(--bad)}.asg.a-done{border-left-color:var(--ok)}.asg .main{flex:1;min-width:0}.asg .top{display:flex;gap:8px;align-items:center;flex-wrap:wrap;font-size:12px}.asg .state{font-weight:700;font-size:11px;text-transform:uppercase;letter-spacing:.04em;color:var(--purple)}.asg.a-done .state{color:var(--ok)}.asg.a-failed .state{color:var(--bad)}.asg .t{font-size:13px;margin:2px 0}.asg .res{font-size:13px;margin:4px 0 2px}.asg ul{margin:2px 0 4px;padding-left:18px;font-size:13px}.asg summary{cursor:pointer}.asg .lbl{font-size:11px;text-transform:uppercase;letter-spacing:.04em;color:var(--muted)}.asg a,.dcard .quotes a,.go{color:var(--info);cursor:pointer;text-decoration:none}.dcard .quotes{margin:4px 0 2px;font-size:12px;color:var(--muted);display:flex;flex-direction:column;gap:2px}.dcard .quotes a{color:var(--muted)}.dcard .quotes a:hover{color:var(--fg)}.dcard .quotes b{color:var(--fg);font-weight:600}.msg .who .asgbtn{margin-left:auto;font-size:11px;padding:0 6px;opacity:0;border:1px solid var(--line);border-radius:6px;background:var(--card);color:var(--muted);cursor:pointer}.msg:hover .who .asgbtn,.msg .who .asgbtn:focus{opacity:1}.snapdlg select{font:inherit;padding:7px 8px;border-radius:8px;border:1px solid var(--line);background:var(--bg);color:var(--fg)}.flash{outline:2px solid var(--info);outline-offset:2px}
</style></head><body>
<div id="gate"><div class="card"><div style="font-weight:600;margin-bottom:6px">Join the room</div><div id="gateMsg" class="meta"></div><div id="gateForm"><input id="name" placeholder="your display name" maxlength="40"><button class="primary" id="joinBtn">Ask to enter</button></div><div id="waiting" hidden><div style="margin:10px 0">Waiting for the host to let you in…</div><button id="cancelWait" class="sm">cancel</button></div> <span id="gateErr" class="err"></span></div></div>
<header>
  <div class="goal"><span class="repo" id="repoBadge" title=""></span><span id="goal"></span> <button id="goalBtn" class="sm" hidden>edit</button></div>
  <div class="right">
    <span id="me"></span><span class="avs" id="avatars"></span>
    <button id="peopleBtn" class="sm">People &amp; invites<span id="waitCount" class="badge warn" hidden></span></button>
    <span id="agentStatus" class="meta"></span>
    <span id="access" class="pill local" title="">local only</span><button id="guestsBtn" class="sm" hidden>Open to guests</button>
    <button id="sessionBtn" class="sm">Session</button>
    <button id="closeTop" class="sm danger" hidden title="Close this room for everyone">Close room</button>
  </div>
  <div class="phase" id="phase"></div>
</header>
<div id="exclBar" class="bar" hidden>Messages are excluded from AI context until someone writes <code>include</code>.</div>
<div class="layout">
  <section class="conv">
    <div id="log"></div>
    <div class="hsplit" id="hsplit" title="drag to make the writing area taller"></div>
    <div id="proposal" hidden></div>
    <div class="media" id="media"><button id="speakBtn" class="sm" title="transcribe what you say into the room">&#127908; Speak</button><button id="voiceBtn" class="sm" title="send your microphone to the others, peer to peer">&#128222; Voice</button><button id="screenBtn" class="sm" title="show your screen to the others">&#128421; Share screen</button><span class="sep"></span><span id="mediaNote" class="meta"></span></div>
    <div id="interim"></div>
    <div class="actions" id="actions">
      <button class="sm" data-t="@facilitator explain this: ">Explain this</button>
      <button class="sm" data-t="@facilitator show an example of ">Show an example</button>
      <button class="sm" data-t="@facilitator compare the approaches on the table, with the trade-offs">Compare approaches</button>
      <button class="sm" data-t="@facilitator summarize what we have agreed so far and what is still open">Summarize agreement</button>
      <button class="sm" data-t="@facilitator what do you think we should do, and why?">What do you think</button>
    </div>
    <form id="composer"><div id="mention" class="mention" hidden></div><textarea id="text" placeholder="Write to the room. Enter sends, Shift+Enter for a new line. @ lists people; @facilitator asks the agent. Drop files anywhere here."></textarea><input id="fileInput" type="file" multiple hidden><button id="clip" type="button" title="share a file">&#128206;</button><button class="primary" type="submit">Send</button></form><div id="uploads" hidden></div>
  </section>
  <div class="splitter" id="splitter" title="drag to resize"></div>
  <section class="surface">
    <div id="screens"></div>
    <div id="apps" class="apps" hidden></div>
    <div id="review" class="card" hidden style="border-left:4px solid var(--warn)"></div>
    <div id="work" hidden></div>
    <div id="now" class="card now"></div>
    <div id="board"></div>
    <div class="sub" id="asgHd" hidden>Assignments</div><div id="assignments" hidden></div>
    <div class="sub">Decisions</div><div id="decisions"></div>
    <div class="sub">Still open</div><div id="questions" class="meta"></div>
  </section>
</div>
<div id="viewer" hidden><div class="hd"><code id="viewerPath"></code><span class="sp" style="flex:1"></span><button class="sm" id="viewerAsk">Ask the facilitator about this</button><button class="sm" id="viewerClose">close</button></div><pre id="viewerBody"></pre></div>
<div id="peopleDrawer" class="drawer" hidden>
  <h3>People &amp; invites <button class="sm close" data-close="peopleDrawer">close</button></h3>
  <div id="hostInvite" hidden>
    <div class="row"><input id="inviteEmail" type="email" placeholder="invite by email: name@company.com"><button id="inviteBtn" class="primary">Invite</button></div>
    <div class="row"><input id="joinLink" readonly title="shared join link; anyone who opens it still needs your approval"><button id="copyLink">copy link</button></div>
    <div id="inviteNote" class="meta"></div>
  </div>
  <div id="lobby"></div>
  <div class="sub">In the room</div><ul id="people"></ul>
  <div class="sub">Agents</div><ul id="agents"></ul>
  <div id="agentInvite" hidden style="margin-top:6px">
    <div class="row"><input id="agentName" placeholder="name people will @ (e.g. hub)" maxlength="30"></div>
    <div class="row"><input id="agentCwd" list="repoList" placeholder="repo it speaks for (pick one, or type a path on the host machine)"><datalist id="repoList"></datalist></div>
    <div class="row"><input id="agentRole" placeholder="its role, one line (e.g. answers for the billing API)"></div>
    <div class="row"><select id="agentProvider"><option value="claude">Claude Code</option><option value="codex">Codex</option></select></div>
    <label class="meta" style="display:block;margin:-2px 0 6px"><input type="checkbox" id="agentFull"> give it the whole conversation, not just the last few messages</label>
    <div class="row"><button id="agentBtn" class="primary">Invite agent</button><span id="agentNote" class="meta"></span></div>
  </div>
  <div id="invitedWrap" hidden><div class="sub">Invited, not in yet</div><ul id="invites"></ul></div>
  <div class="sub">Bring your own agent</div>
  <div id="byoa" class="meta" style="line-height:1.5">
    <p style="margin:0 0 6px">Have a repo of your own that this discussion touches? Your Claude Code can sit in this room and answer for it, from your machine. Your code never leaves it; the room only sees the answers.</p>
    <ol style="margin:0 0 8px 18px;padding:0">
      <li>Fill in the three fields below and make your install line.</li>
      <li>On your machine, with <b>Node 18+</b> and your agent (<b>Claude Code</b> or <b>Codex</b>) installed and logged in, paste the line in a terminal. It installs and starts your agent.</li>
      <li>Your agent asks to enter; the host lets it in. From then on, <code>@handle</code> in the room goes to your machine.</li>
      <li>Ctrl-C leaves the room. The installer leaves a <code>run-&lt;handle&gt;.sh</code> under <code>~/.coroom-agent</code> to bring it back later, with its memory.</li>
    </ol>
    <div class="row"><input id="byoaName" placeholder="handle people will @ (e.g. hub)" maxlength="30"></div>
    <div class="row"><input id="byoaRepo" placeholder="folder of your repo on your machine (e.g. ~/work/billing-api)"></div>
    <div class="row"><input id="byoaRole" placeholder="what it is for, one line"></div>
    <div class="row"><select id="byoaProvider"><option value="claude">my agent is Claude Code</option><option value="codex">my agent is Codex</option></select></div>
    <label style="display:block;margin:-2px 0 6px"><input type="checkbox" id="byoaFull"> give it the whole conversation, not just the last few messages</label>
    <div class="row"><button id="getInstall" class="sm primary">Make my install line</button></div>
    <div class="row"><input id="installLine" readonly placeholder="your one-line install appears here"><button id="copyInstall" class="sm" hidden>copy</button></div>
    <div id="installNote"></div>
  </div>
</div>
<div id="sessionDrawer" class="drawer" hidden>
  <h3>Session <button class="sm close" data-close="sessionDrawer">close</button></h3>
  <div id="sessionInfo" class="meta" style="line-height:1.8"></div>
  <div id="hostTools" hidden><div class="sub">Host</div><button id="passBtn" class="sm">Run a facilitator pass now</button> <button id="closeBtn" class="sm">Close session</button></div>
  <div class="sub">Connection</div><div id="conn" class="meta"></div>
</div>
<script>
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const NL = String.fromCharCode(10);
const url = new URL(location.href);
// The room may be mounted under /s/<session> inside the app, or at the root by the single-room CLI.
const BASE = url.pathname.replace(/[/](join|host)$/, '').replace(/[/]$/, '');
const isHostLink = url.pathname.endsWith('/host');
const linkToken = url.searchParams.get('t');
const inviteToken = url.searchParams.get('i');
const KEY = 'coroom:' + location.host + BASE + ':token';
const WAITKEY = 'coroom:' + location.host + BASE + ':wait';
const COLORS = ['#0e7490', '#b45309', '#6d28d9', '#15803d', '#be185d', '#4338ca', '#a16207', '#0f766e'];
let token = null, waitToken = null, me = null, participants = [], online = new Set(), lastSeq = 0, ws = null, closed = false, decisions = [], questions = [], board = [], session = null, fstats = null, phase = 'exploring', agents = [], agentBusy = new Set(), showAllQuestions = false, mediaState = {}, work = null, openWork = new Set(), resumeInfo = null, assignments = [];
try { token = localStorage.getItem(KEY); waitToken = localStorage.getItem(WAITKEY); } catch {}

// ---------- gate ----------
$('#gateMsg').textContent = isHostLink ? 'You are joining as host.' : ((linkToken || inviteToken) ? 'Pick a display name. The host lets you in.' : 'You need a link from the host.');
if (isHostLink) $('#joinBtn').textContent = 'Join';
if (!linkToken && !inviteToken && !token && !waitToken) $('#joinBtn').disabled = true;
if (token) { $('#gate').hidden = true; connect(); } else if (waitToken) startWaiting();
$('#joinBtn').onclick = async () => {
  $('#gateErr').textContent = '';
  try {
    if (isHostLink) {
      const r = await fetch(BASE + '/api/join', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: $('#name').value, hostToken: linkToken }) });
      const j = await r.json();
      if (!r.ok) { $('#gateErr').textContent = j.error; return; }
      token = j.token; try { localStorage.setItem(KEY, token); } catch {}
      $('#gate').hidden = true; connect(); return;
    }
    const r = await fetch(BASE + '/api/request', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: $('#name').value, joinToken: linkToken, inviteToken }) });
    const j = await r.json();
    if (!r.ok) { $('#gateErr').textContent = j.error; return; }
    waitToken = j.waitToken; try { localStorage.setItem(WAITKEY, waitToken); } catch {}
    startWaiting();
  } catch (e) { $('#gateErr').textContent = 'could not reach the room: ' + e.message; }
};
$('#name').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('#joinBtn').click(); });
$('#cancelWait').onclick = () => { try { localStorage.removeItem(WAITKEY); } catch {} waitToken = null; $('#waiting').hidden = true; $('#gateForm').hidden = false; };
function startWaiting() {
  $('#gateForm').hidden = true; $('#waiting').hidden = false;
  const tick = async () => {
    if (!waitToken) return;
    try {
      const r = await fetch(BASE + '/api/wait?w=' + encodeURIComponent(waitToken), { cache: 'no-store' });
      const s = await r.json();
      const reset = () => { try { localStorage.removeItem(WAITKEY); } catch {} waitToken = null; $('#waiting').hidden = true; $('#gateForm').hidden = false; };
      if (!r.ok) { $('#gateErr').textContent = s.error; reset(); return; }
      if (s.status === 'approved') { token = s.token; try { localStorage.setItem(KEY, token); localStorage.removeItem(WAITKEY); } catch {} waitToken = null; $('#gate').hidden = true; connect(); return; }
      if (s.status === 'denied') { $('#gateErr').textContent = 'The host did not let you in.'; reset(); return; }
    } catch {}
    setTimeout(tick, 2000);
  };
  tick();
}

// ---------- connection ----------
function connect() {
  const proto = location.protocol === 'https:' ? 'wss' : 'ws';
  ws = new WebSocket(proto + '://' + location.host + BASE + '/ws?token=' + encodeURIComponent(token) + '&since=' + lastSeq);
  $('#conn').textContent = 'connecting…';
  ws.onmessage = (ev) => handle(JSON.parse(ev.data));
  ws.onclose = () => { $('#conn').textContent = closed ? 'session closed' : 'disconnected, retrying…'; if (!closed) setTimeout(connect, 1500); };
}
function handle(m) {
  if (m.type === 'error') { $('#conn').textContent = m.error; if (m.error.indexOf('unknown participant') >= 0) { try { localStorage.removeItem(KEY); } catch {} token = null; $('#gate').hidden = false; } return; }
  if (m.type === 'hello') {
    me = m.you; participants = m.participants; closed = !!m.session.closedAt; session = m.session;
    decisions = m.decisions || []; questions = m.questions || []; board = m.board || []; fstats = m.facilitator; work = m.work || null; resumeInfo = m.resume || null; renderWork();
    renderSession(m.session); renderPeople(); renderDecisions(); renderBoard(); renderAgent();
    $('#hostTools').hidden = !me.isHost; $('#closeTop').hidden = !me.isHost || closed; $('#hostInvite').hidden = !me.isHost; $('#agentInvite').hidden = !me.isHost;
    $('#me').innerHTML = 'you: <b>' + esc(me.name) + '</b>' + (me.isHost ? ' (host)' : '');
    fetch(BASE + '/api/repos?token=' + encodeURIComponent(token)).then((r) => r.json()).then((j) => { $('#repoList').innerHTML = (j.repos || []).map((r) => '<option value="' + esc(r.path) + '">' + esc(r.name) + (r.path === j.current ? ' (the repo of this session)' : '') + '</option>').join(''); }).catch(() => {});
    agents = m.agents || []; assignments = m.assignments || []; renderAssignments(); renderDecisions();
    if (m.links) renderInvite(m.links);
    if (m.lobby) { renderLobby(m.lobby.pending); renderInvites(m.lobby.invites); }
    phase = m.phase || 'exploring'; renderPhase();
    const acc = $('#access');
    if (m.public) { acc.className = 'pill'; acc.innerHTML = '&#128274; public · host approves entry'; acc.title = 'Reachable from the internet at ' + m.public + '. Only people the host lets in can enter.'; }
    else { acc.className = 'pill local'; acc.textContent = 'local only'; acc.title = 'Reachable on this machine only. Open to guests to get a public address.'; }
    const gb = $('#guestsBtn'); gb.hidden = !(me.isHost && BASE.indexOf('/s/') === 0); gb.textContent = m.public ? 'Close to guests' : 'Open to guests';
    gb.onclick = async () => { gb.disabled = true; gb.textContent = m.public ? 'closing…' : 'opening… (up to a minute)'; try { const r = await fetch('/api/tunnel', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ open: !m.public }) }); const j = await r.json(); if (!r.ok) { alert(j.error === 'owner only' ? 'Only the person running the app, on that machine, can open it to guests.' : j.error); } else { location.reload(); } } finally { gb.disabled = false; } };
    $('#exclBar').hidden = !m.excluded;
    if (m.ice && m.ice.length) iceServers = m.ice;
    for (const msg of m.messages) addMessage(msg);
    $('#conn').textContent = 'connected as ' + me.name + (me.isHost ? ' (host)' : '') + (m.mail ? ' · email invitations enabled' : ' · email not configured, invitations open your mail client');
    return;
  }
  if (m.type === 'message') { addMessage(m.message); typingSeen.delete(m.message.participantId); renderTyping(); }
  if (m.type === 'edited') { const el = document.getElementById('m-' + m.message.seq); if (el) el.querySelector('.txt').innerHTML = renderBody(m.message); }
  if (m.type === 'typing') { typingSeen.set(m.id, { name: m.name, at: Date.now() }); renderTyping(); }
  if (m.type === 'session') { session = m.session; renderSession(m.session); }
  if (m.type === 'participants') { participants = m.participants; renderPeople(); }
  if (m.type === 'agents') { agents = m.agents || []; renderPeople(); }
  if (m.type === 'agent') { if (m.running) agentBusy.add(m.name); else agentBusy.delete(m.name); renderPeople(); renderAgentTyping(); }
  if (m.type === 'presence') { online = new Set(m.online); mediaState = m.media || {}; renderPeople(); rtcSync(); }
  if (m.type === 'rtc') rtcHandle(m.from, m.data);
  if (m.type === 'excluded') $('#exclBar').hidden = !m.excluded;
  if (m.type === 'decisions') { decisions = m.decisions; questions = m.questions || []; if (m.board) board = m.board; if (m.phase) phase = m.phase; renderDecisions(); renderBoard(); renderPhase(); }
  if (m.type === 'board') { board = m.board || []; if (m.phase) phase = m.phase; renderBoard(); renderPhase(); }
  if (m.type === 'work') { const before = workSig(); work = m; renderWork(); if (workSig() !== before) renderDecisions(); }
  if (m.type === 'assignments') { assignments = m.assignments || []; renderAssignments(); renderDecisions(); }
  if (m.type === 'facilitator') { fstats = m.stats; renderAgent(); }
  if (m.type === 'lobby' && me && me.isHost) renderLobby(m.pending);
  if (m.type === 'notice') addMessage({ seq: 0, participantId: 'facilitator', name: 'room', kind: 'agent', system: true, text: m.text, createdAt: new Date().toISOString() });
  if (m.type === 'closed') { closed = true; $('#closeTop').hidden = true; $('#composer').hidden = true; $('#actions').hidden = true; $('#review').hidden = true; renderSession(session); if (m.record) { const r = m.record; const a = document.createElement('div'); a.className = 'card'; a.innerHTML = '<div class="hd"><b>Session record written</b></div><div class="body"><code>' + esc(r.path) + '</code> on branch <code>' + esc(r.branch) + '</code>' + (r.compareUrl ? '<br><a href="' + esc(r.compareUrl) + '" target="_blank" rel="noopener"><button class="sm primary" style="margin-top:6px">open a pull request</button></a>' : (r.pushed ? ' (pushed)' : ' (local branch)')) + '</div>'; $('#work').before(a); } }
  if (m.type === 'review') renderReview(m.decisions, m.by);
  if (m.type === 'reviewed') { const n = document.getElementById('reviewNote'); if (n) n.textContent = m.by + ' reviewed.'; }
}

// ---------- header ----------
function renderSession(s) {
  if (!s) return;
  const repoName = String(s.repo || '').split('/').filter(Boolean).pop() || s.repo;
  $('#repoBadge').innerHTML = '&#128193; ' + esc(repoName);
  $('#repoBadge').title = 'this session is about ' + s.repo + '; the facilitator is the Claude Code in that folder';
  document.title = (document.title.indexOf('waiting') >= 0 ? document.title.split(') ')[0] + ') ' : '') + repoName + ' · Co-work room';
  $('#goal').innerHTML = s.goal ? esc(s.goal) : '<span class="unset">No goal yet. Tell the facilitator what this session is for.</span>';
  $('#goalBtn').hidden = !(me && (me.isHost || !s.goal));
  $('#goalBtn').onclick = async () => { const g = prompt('Session goal, one line:', s.goal || ''); if (g === null) return; const r = await fetch(BASE + '/api/goal', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token, goal: g }) }); if (!r.ok) alert((await r.json()).error); };
  $('#sessionInfo').innerHTML = 'repo <code>' + esc(s.repo) + '</code><br>policy <b>' + esc(s.policy) + '</b>' + (resumeInfo ? '<br><br>The facilitator is a Claude Code session in that repo. Read it in a terminal (looking is safe; instructing it there bypasses the room):<br><code style="user-select:all">cd ' + esc(resumeInfo.repo) + ' && claude --resume ' + esc(resumeInfo.sessionId) + '</code><br><span class="meta">It is also in the resume picker there, titled "Co-work room on …".</span>' : '') + (s.repoConfig && s.repoConfig.preview ? '<br>preview declared in .coroom.json' : '') + '<br>opened ' + new Date(s.createdAt).toLocaleString() + (closed && s.closedAt ? '<br><b>closed</b> ' + new Date(s.closedAt).toLocaleString() : '') + (fstats ? '<br>facilitator: ' + fstats.passes + ' passes · $' + (fstats.costUsd || 0).toFixed(2) + ' · ' + esc(fstats.style || 'active') + (fstats.driver === 'fake' ? ' · fake driver' : '') : '');
}
const PHASES = [['exploring', 'Exploring'], ['comparing', 'Comparing options'], ['clarifying', 'Clarifying'], ['proposed', 'Proposed'], ['confirmed', 'Confirmed']];
function renderPhase() {
  const i = PHASES.findIndex((p) => p[0] === phase);
  $('#phase').innerHTML = PHASES.map((p, k) => '<span class="' + (k === i ? 'on' : k < i ? 'done' : '') + '" title="discussion state">' + p[1] + '</span>').join('');
}
function renderAgent() {
  if (!fstats) return;
  $('#agentStatus').innerHTML = '<span class="av agent' + (fstats.running ? ' busy' : '') + '" style="margin:0 4px 0 0" title="the facilitator (' + esc(fstats.driver === 'codex' ? 'Codex' : 'Claude Code') + ')">F</span>' + (fstats.running ? '<b>thinking…</b>' : '<span class="meta">listening</span>') + '<span class="meta" title="detection passes so far and their reported cost; details in Session"> · ' + fstats.passes + '</span>';
  const log = $('#log');
  let t = document.getElementById('typing');
  if (fstats.running && !t) {
    const stick = log.scrollTop + log.clientHeight >= log.scrollHeight - 40;
    t = document.createElement('div'); t.id = 'typing'; t.className = 'typing'; t.innerHTML = '<span class="av agent busy" style="margin:0">F</span> facilitator is reading and thinking <i></i><i></i><i></i>';
    log.appendChild(t); if (stick) log.scrollTop = log.scrollHeight;
  } else if (!fstats.running && t) t.remove();
  renderSession(session);
}
$('#peopleBtn').onclick = () => { $('#peopleDrawer').hidden = false; $('#sessionDrawer').hidden = true; };
$('#sessionBtn').onclick = () => { $('#sessionDrawer').hidden = false; $('#peopleDrawer').hidden = true; };
document.querySelectorAll('[data-close]').forEach((b) => b.onclick = () => { $('#' + b.dataset.close).hidden = true; });

// ---------- people ----------
function hue(id) { let h = 0; for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0; return h % 8; }
function initials(name) { const p = String(name || '?').trim().split(' ').filter(Boolean); return ((p[0] || '?')[0] + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase(); }
function avatar(p) { return '<span class="av ' + (p.kind === 'agent' ? 'agent' : 'c' + hue(p.id)) + (online.has(p.id) || p.kind === 'agent' ? '' : ' off') + '" title="' + esc(p.name) + (p.isHost ? ' (host)' : '') + '">' + esc(p.kind === 'agent' ? (p.role === 'facilitator' ? 'F' : String(p.name || '?')[0].toUpperCase()) : initials(p.name)) + '</span>'; }
function renderPeople() {
  const humans = participants.filter((p) => p.kind === 'human');
  $('#avatars').innerHTML = humans.map((p) => avatar(p)).join('');
  const ms = (p) => { const s = mediaState[p.id]; const pr = peers.get(p.id); const st = pr && pr.state && pr.state !== 'connected' && pr.state !== 'new' ? ' <span class="badge" title="peer-to-peer media link">' + esc(pr.state) + '</span>' : ''; return (s ? (s.mic ? ' &#127908;' : '') + (s.voice ? ' &#128222;' : '') + (s.screen ? ' &#128421;' : '') : '') + st; };
  const li = (p) => '<li>' + avatar(p) + '<span class="dot' + (online.has(p.id) ? ' on' : '') + '"></span>' + esc(p.name) + (p.isHost ? '<span class="badge">host</span>' : '') + (p.kind === 'agent' ? '<span class="badge">' + esc(p.role || 'agent') + '</span>' : '') + ms(p) + '</li>';
  $('#people').innerHTML = humans.map(li).join('') || '<li class="meta">nobody yet</li>';
  const ali = (p) => {
    const a = agents.find((x) => x.participantId === p.id);
    const dismissed = a && a.dismissedAt;
    return '<li class="agent"' + (dismissed ? ' style="opacity:.5"' : '') + '><div class="top">' + avatar(p) + '<b>' + esc(p.name) + '</b><span class="badge">' + (p.role === 'facilitator' ? 'facilitator' : (dismissed ? 'dismissed' : (a && a.remote ? (a.connected ? 'remote · connected' : 'remote · offline') : 'ready · @' + esc(p.name)))) + '</span>' + (a && a.provider === 'codex' ? '<span class="badge" title="OpenAI Codex CLI">Codex</span>' : (a ? '<span class="badge" title="Claude Code">Claude</span>' : '')) + (agentBusy.has(p.name) ? '<span class="badge k-answer">thinking…</span>' : '') + '</div>' + (a ? '<div class="desc">' + esc(a.role) + '<code title="' + esc(a.cwd) + '">' + (a.remote ? esc((a.owner ? a.owner + ' · ' : '') + a.cwd.replace(/^remote:/, '') + ' (on their machine)') : esc(a.cwd)) + '</code>' + (a.context === 'full' ? 'sees the whole conversation' : 'sees recent messages') + (a.stats && a.stats.runs ? ' · ' + a.stats.runs + ' replies · $' + a.stats.costUsd.toFixed(2) : ' · answers when someone writes @' + esc(p.name)) + (!dismissed ? '<br><button class="sm" data-dismiss="' + esc(a.participantId) + '">dismiss</button>' : '') + '</div>' : '<div class="desc">reads everything, proposes decisions, answers @facilitator</div>') + '</li>';
  };
  $('#agents').innerHTML = participants.filter((p) => p.kind === 'agent').map(ali).join('');
  document.querySelectorAll('[data-dismiss]').forEach((b) => b.onclick = async () => { if (!confirm('Dismiss this agent? It stops answering; its messages stay.')) return; const r = await fetch(BASE + '/api/agent', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token, action: 'dismiss', id: b.dataset.dismiss }) }); if (!r.ok) alert((await r.json()).error); });
}
$('#agentBtn').onclick = async () => {
  $('#agentNote').textContent = ''; $('#agentNote').className = 'err';
  if (!$('#agentName').value.trim()) { $('#agentNote').textContent = 'Give the agent a name first (what people will type after @).'; $('#agentName').focus(); return; }
  if (!$('#agentCwd').value.trim()) { $('#agentNote').textContent = 'Pick the repo it speaks for.'; $('#agentCwd').focus(); return; }
  if (!$('#agentRole').value.trim()) { $('#agentNote').textContent = 'Say in one line what it is for.'; $('#agentRole').focus(); return; }
  const r = await fetch(BASE + '/api/agent', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token, name: $('#agentName').value, cwd: $('#agentCwd').value, role: $('#agentRole').value, context: $('#agentFull').checked ? 'full' : 'recent', provider: $('#agentProvider').value }) });
  const j = await r.json();
  if (!r.ok) { $('#agentNote').textContent = j.error; return; }
  $('#agentName').value = ''; $('#agentCwd').value = ''; $('#agentRole').value = ''; $('#agentFull').checked = false;
  $('#agentNote').className = 'ok'; $('#agentNote').textContent = 'invited; address it with @' + (j.agents[j.agents.length - 1] || {}).name;
};
function renderAgentTyping() {
  const log = $('#log');
  let el = document.getElementById('atyping');
  const names = [...agentBusy];
  if (!names.length) { if (el) el.remove(); return; }
  const stick = log.scrollTop + log.clientHeight >= log.scrollHeight - 40;
  if (!el) { el = document.createElement('div'); el.id = 'atyping'; el.className = 'typing'; log.appendChild(el); }
  el.innerHTML = '<span class="av agent busy" style="margin:0">' + esc(names[0][0].toUpperCase()) + '</span> ' + esc(names.join(', ')) + ' ' + (names.length > 1 ? 'are' : 'is') + ' reading and thinking <i></i><i></i><i></i>';
  if (stick) log.scrollTop = log.scrollHeight;
}

// ---------- messages ----------
function msgKind(msg) {
  if (msg.kind === 'human') return msg.ref && msg.ref.spoken ? { cls: 'spoken', label: 'spoken' } : null;
  if (msg.kind !== 'agent') return null;
  const r = msg.ref || {};
  if (r.authorizeAsk) return { cls: 'question', label: 'needs authorization' };
  if (r.assignment) return { cls: 'answer', label: r.agent ? 'review result' : 'assignment' };
  if (r.work || r.workStop || r.workResume) return { cls: 'answer', label: 'work' };
  if (r.notice || r.decision) return { cls: 'decision', label: 'decision' };
  if (r.ask) return { cls: 'question', label: 'needs your answer' };
  if (r.answerTo) return { cls: 'answer', label: r.fallback ? 'no answer' : 'answer' };
  if (r.contribution) return { cls: r.contribution, label: ({ opening: 'opening', welcome: 'welcome', clarify: 'question', fact: 'fact from the repo', summary: 'summary', nudge: 'nudge', suggestion: 'suggestion' })[r.contribution] || r.contribution };
  return null;
}
function addMessage(msg) {
  if (msg.seq && msg.seq <= lastSeq) return;
  if (msg.seq) lastSeq = msg.seq;
  const log = $('#log'); const stick = log.scrollTop + log.clientHeight >= log.scrollHeight - 40;
  if (msg.system) {
    // Join, invite, admission and goal events collapse into one activity block per run of events.
    const last = log.lastElementChild;
    const line = new Date(msg.createdAt).toLocaleTimeString() + ' ' + esc(msg.text);
    if (last && last.classList.contains('activity')) last.innerHTML += '<br>' + line;
    else { const a = document.createElement('div'); a.className = 'activity'; a.innerHTML = line; log.appendChild(a); }
  } else {
    const k = msgKind(msg);
    const p = participants.find((x) => x.id === msg.participantId) || { id: msg.participantId, name: msg.name, kind: msg.kind };
  if (msg.kind === 'agent' && msg.ref && msg.ref.agent) { /* invited agent reply: styled as agent, tagged with its name */ }
    const d = document.createElement('div');
    d.className = 'msg ' + msg.kind + (msg.excluded ? ' excluded' : '') + (k ? ' k-' + k.cls : '');
    d.id = 'm-' + msg.seq;
    d.innerHTML = '<div class="who">' + avatar(p) + '<b>' + esc(msg.name) + '</b>' + (k && k.label ? '<span class="badge k-' + k.cls + '">' + k.label + '</span>' : '') + (msg.excluded ? '<span class="badge">excluded from AI</span>' : '') + '<span>' + new Date(msg.createdAt).toLocaleTimeString() + '</span>' + (msg.kind === 'human' && msg.seq && !msg.excluded && !closed ? '<button class="asgbtn" type="button" title="ask an agent to review this message">assign to agent</button>' : '') + '</div><div class="txt">' + renderBody(msg) + '</div>';
    if (msg.kind === 'human') d.style.borderLeftColor = COLORS[hue(msg.participantId)];
    const ab = d.querySelector('.asgbtn'); if (ab) ab.onclick = () => openAssign({ seq: msg.seq, label: 'About the message from ' + msg.name, task: 'Review this suggestion: is it sound, what could go wrong, and how would we test it?' });
    const fr = msg.ref && msg.ref.file ? msg.ref : null;
    if (fr) {
      const href = BASE + '/files/' + encodeURIComponent(fr.file) + '?token=' + encodeURIComponent(token);
      const isImg = String(fr.mime || '').indexOf('image/') === 0;
      d.querySelector('.txt').innerHTML = '<a class="file" href="' + href + '" target="_blank" rel="noopener">' + (isImg ? '<img src="' + href + '" alt="' + esc(fr.name) + '">' : '&#128196; ' + esc(fr.name)) + '</a>' + (isImg ? '<div class="meta">' + esc(fr.name) + '</div>' : '') + ' <a class="meta" href="' + href + '&dl=1">download</a>' + ((fr.derived || []).length ? '<div class="meta">readable by the agents as: ' + fr.derived.map((x) => '<a href="' + BASE + '/files/' + encodeURIComponent(x.file) + '?token=' + encodeURIComponent(token) + '" target="_blank">' + esc(x.name) + '</a>').join(', ') + '</div>' : '');
    }
    const t = document.getElementById('typing') || document.getElementById('htyping');
    if (t) log.insertBefore(d, t); else log.appendChild(d);
  }
  if (stick) log.scrollTop = log.scrollHeight;
}

// A message body: structured facilitator answers read plain-language first; spoken messages show
// their correction with the original kept; source paths open the evidence viewer.
function renderBody(msg) {
  const r = msg.ref || {};
  if (r.structured) {
    const s = r.structured;
    return '<div class="concl">' + esc(s.conclusion) + '</div>' + (s.why ? '<div class="why">' + esc(s.why) + '</div>' : '') + (s.detail ? '<details><summary>technical detail</summary><div class="detail">' + esc(s.detail) + '</div></details>' : '') + (s.sources && s.sources.length ? '<div class="src">' + s.sources.map((p) => '<code data-path="' + esc(p) + '">' + esc(p) + '</code>').join('') + '</div>' : '');
  }
  if (r.spoken) {
    const mine = me && msg.participantId === me.id;
    return esc(r.corrected || msg.text) + (r.corrected ? '<div class="orig">original wording: ' + esc(msg.text) + '</div>' : '') + (mine ? '<button class="sm fix" data-fix="' + msg.seq + '">correct</button>' : '');
  }
  return esc(msg.text);
}
document.addEventListener('click', async (e) => {
  const code = e.target.closest('code[data-path]');
  if (code) { openViewer(code.dataset.path); return; }
  const fix = e.target.closest('button[data-fix]');
  if (fix) {
    const seq = Number(fix.dataset.fix); const el = document.getElementById('m-' + seq);
    const current = el ? el.querySelector('.txt').textContent.replace(/original wording:.*$/, '').replace(/correct$/, '').trim() : '';
    const t = prompt('Correct what was heard (the original wording is kept):', current);
    if (t === null) return;
    const r = await fetch(BASE + '/api/correct', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token, seq, text: t }) });
    if (!r.ok) alert((await r.json()).error);
  }
});
async function openViewer(p) {
  const path = p.split(':')[0]; const line = Number((p.split(':')[1] || '').split('-')[0]) || 0;
  $('#viewerPath').textContent = p; $('#viewerBody').textContent = 'loading…'; $('#viewer').hidden = false;
  $('#viewerAsk').onclick = () => { $('#viewer').hidden = true; insertText('@facilitator about ' + p + ': '); };
  const r = await fetch(BASE + '/api/repofile?token=' + encodeURIComponent(token) + '&path=' + encodeURIComponent(path));
  if (!r.ok) { $('#viewerBody').textContent = (await r.json()).error; return; }
  const lines = (await r.text()).split(NL);
  $('#viewerBody').innerHTML = lines.map((l, i) => '<span class="' + (line && i + 1 === line ? 'hl' : '') + '" id="L' + (i + 1) + '">' + String(i + 1).padStart(4, ' ') + '  ' + esc(l) + '</span>').join(NL);
  if (line) { const el = document.getElementById('L' + line); if (el) el.scrollIntoView({ block: 'center' }); }
}
$('#viewerClose').onclick = () => { $('#viewer').hidden = true; };
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') $('#viewer').hidden = true; });

// ---------- icons (inline, drawn in the current colour) ----------
const ICONS = {
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>', checks: '<path d="M2 12.5l4 4L15 7.5M11 16l.5.5L22 7.5"/>', bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3z"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', pause: '<path d="M9 6v12M15 6v12"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', key: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M16 7l3 3"/>',
  hammer: '<path d="M4 20l8-8M13 5l6 6-3 3-6-6z"/>', layers: '<path d="M12 3l9 5-9 5-9-5 9-5zM3 13l9 5 9-5"/>', nodes: '<rect x="3" y="3" width="6" height="6" rx="1"/><rect x="15" y="15" width="6" height="6" rx="1"/><path d="M9 6h6a3 3 0 0 1 3 3v6"/>',
  split: '<path d="M4 12h5l4-6h7M9 12l4 6h7"/>', search: '<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/>', note: '<path d="M5 4h14v12l-5 4H5zM14 20v-4h5"/>', compass: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',
  chat: '<path d="M4 5h16v11H9l-5 4z"/>', gear: '<circle cx="12" cy="12" r="3.2"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1"/>',
  question: '<path d="M9 9a3 3 0 1 1 4.5 2.6c-1 .6-1.5 1.2-1.5 2.4M12 18h.01"/>', flag: '<path d="M5 21V4h11l-2 4 2 4H5"/>', bookmark: '<path d="M7 4h10v16l-5-4-5 4z"/>', rotate: '<path d="M4 12a8 8 0 1 0 3-6.2M4 4v5h5"/>',
};
const icon = (n, cls) => '<span class="ic' + (cls ? ' ' + cls : '') + '"><svg viewBox="0 0 24 24">' + (ICONS[n] || ICONS.note) + '</svg></span>';
// A card pops in the first time it is seen (or when its state changes), not on every repaint.
const seenCards = new Set();
const fresh = (key) => { if (seenCards.has(key)) return ''; seenCards.add(key); return ' pop'; };
// ---------- working surface ----------
function renderBoard() {
  const now = board.find((c) => c.key === 'now');
  if (now) {
    const labels = { discussing: ['Discussing now', 'chat'], options: ['Options', 'split'], evidence: ['Evidence needed', 'search'], agreed: ['Agreed', 'checks'] };
    const rows = ['discussing', 'options', 'evidence', 'agreed'].map((k) => { const v = now.sections && now.sections[k] ? now.sections[k] : (k === 'agreed' ? 'nothing yet' : '—'); const none = k === 'agreed' && /^nothing/i.test(v.trim()); return '<div class="sec ' + k + (k === 'discussing' || k === 'agreed' ? ' wide' : '') + (none ? ' none' : '') + '"><div class="k">' + icon(labels[k][1]) + labels[k][0] + '</div><div class="v">' + fmt(v) + (none ? ' <span class="meta">(a decision exists only when a person confirms a card)</span>' : '') + '</div></div>'; }).join('');
    $('#now').innerHTML = '<div class="hd">' + icon('compass', 'tile') + '<div class="ttl"><span class="kind">live</span><b>Where we are</b></div><span class="sp"></span><span class="meta">' + new Date(now.updatedAt).toLocaleTimeString() + '</span><button class="sm" data-ask="where we are">Ask about this</button></div><div class="grid">' + rows + '</div>';
  } else {
    $('#now').innerHTML = '<div class="hd">' + icon('compass', 'tile') + '<div class="ttl"><span class="kind">live</span><b>Where we are</b></div></div><div class="meta">The facilitator keeps this current as the discussion moves: what is being discussed, the options on the table, the evidence needed, what is agreed.</div>';
  }
  const cards = board.filter((c) => c.key !== 'now');
  const kindIcon = { structure: 'layers', diagram: 'nodes', options: 'split', evidence: 'search', note: 'note' };
  $('#board').innerHTML = cards.map((c) => '<div class="card bk k-' + esc(c.kind) + fresh('b' + c.key) + '" id="card-' + esc(c.key) + '"><div class="hd">' + icon(kindIcon[c.kind] || 'note', 'tile') + '<div class="ttl"><span class="kind">' + esc(c.kind) + '</span><b>' + esc(c.title) + '</b></div><span class="sp"></span><span class="meta">' + new Date(c.updatedAt).toLocaleTimeString() + '</span><button class="sm" data-ask="' + esc(c.title) + '">Ask about this</button></div>' + (c.kind === 'diagram' ? '<div class="diagram" data-src="' + esc(c.body) + '"><pre>' + esc(c.body) + '</pre></div>' : '<div class="body">' + fmt(c.body) + '</div>') + ((c.links || []).length ? '<div class="links">' + c.links.map((l) => '<code title="' + esc(l.label || '') + '">' + esc(l.path) + '</code>').join('') + '</div>' : '') + '</div>').join('');
  document.querySelectorAll('[data-ask]').forEach((b) => b.onclick = () => insertText('@facilitator about "' + b.dataset.ask + '": '));
  document.querySelectorAll('.card .links code').forEach((c) => { c.dataset.path = c.textContent; });
  renderDiagrams();
}
// Plain text with "- " bullets and code in backticks. No regex backslashes: this file is a template literal.
function fmt(text) {
  const tick = String.fromCharCode(96);
  const lines = String(text || '').split(NL);
  let out = '', inList = false;
  for (const raw of lines) {
    const parts = esc(raw).split(tick);
    let line = '';
    for (let i = 0; i < parts.length; i++) line += (i % 2 === 1 && i < parts.length - 1) ? '<code>' + parts[i] + '</code>' : parts[i].replace(/[*][*]([^*]+)[*][*]/g, '<b>$1</b>');
    const t = raw.trim();
    const isItem = t.indexOf('- ') === 0 || t.indexOf('* ') === 0;
    if (isItem && !inList) { out += '<ul>'; inList = true; }
    if (!isItem && inList) { out += '</ul>'; inList = false; }
    if (isItem) out += '<li>' + line.slice(line.indexOf(t.charAt(0)) + 2) + '</li>';
    else out += line + (t ? '<br>' : '');
  }
  if (inList) out += '</ul>';
  return out.endsWith('<br>') ? out.slice(0, -4) : out;
}
let diagramN = 0;
async function renderDiagrams() {
  if (!window.mermaid) return;
  const dark = matchMedia('(prefers-color-scheme: dark)').matches;
  try { mermaid.initialize({ startOnLoad: false, theme: dark ? 'dark' : 'neutral', securityLevel: 'strict' }); } catch {}
  for (const el of document.querySelectorAll('.diagram[data-src]')) {
    try { const { svg } = await mermaid.render('mmd' + (++diagramN), el.dataset.src); el.innerHTML = svg; } catch (e) { el.innerHTML = '<pre>' + esc(el.dataset.src) + '</pre><div class="meta">diagram source could not be rendered</div>'; }
  }
}
function insertText(t) { const ta = $('#text'); ta.value = (ta.value ? ta.value + ' ' : '') + t; ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); }
document.querySelectorAll('#actions button').forEach((b) => b.onclick = () => insertText(b.dataset.t));

// ---------- close review (7.1): was each decision really decided? ----------
function renderReview(list, by) {
  const el = $('#review'); el.hidden = false;
  el.innerHTML = '<div class="hd"><b>' + esc(by) + ' is closing the session</b><span class="sp"></span><span id="reviewNote" class="meta"></span></div><div class="meta" style="margin-bottom:6px">For each decision: was this really decided? Your answers go into the record and tune the facilitator.</div>' + list.map((d) => '<div class="dcard s-' + d.status + '"><div><b>#' + d.id + '</b> <span class="badge ' + d.status + '">' + esc(d.status) + '</span> ' + esc(d.text) + '</div><div class="controls">' + ['yes', 'no', 'unsure'].map((v) => '<label style="margin-right:10px"><input type="radio" name="rv-' + d.id + '" value="' + v + '"> ' + v + '</label>').join('') + '</div></div>').join('') + '<div style="margin-top:8px"><button class="sm primary" id="sendReview">Send my review</button> ' + (me && me.isHost ? '<button class="sm" id="finishClose">Finish: write the record and close</button>' : '<span class="meta">the host finishes when everyone has voted</span>') + '</div>';
  $('#sendReview').onclick = async () => { const votes = {}; for (const d of list) { const c = el.querySelector('input[name=rv-' + d.id + ']:checked'); if (c) votes[d.id] = c.value; } const r = await fetch(BASE + '/api/review', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token, votes }) }); $('#sendReview').textContent = r.ok ? 'sent' : 'failed'; };
  const f = document.getElementById('finishClose'); if (f) f.onclick = async () => { f.disabled = true; f.textContent = 'writing the record…'; const r = await fetch(BASE + '/api/close', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token, reviewed: true }) }); const j = await r.json(); if (!r.ok) { alert(j.error); f.disabled = false; f.textContent = 'Finish: write the record and close'; } };
}

// ---------- work: what is being implemented, live ----------
// Which decisions are queued or building. The decision cards show it too, so nobody has to be looking at the work panel.
const activeWork = (d) => (work && work.items ? work.items.find((w) => w.decisionId === d.id && w.version === d.version && (w.status === 'running' || w.status === 'queued')) : null) || null;
const lastWork = (d) => (work && work.items ? work.items.filter((w) => w.decisionId === d.id && w.version === d.version).pop() : null) || null;
const workSig = () => (work && work.items ? work.items.map((w) => w.id + w.status + (w.preview ? w.preview.status : '')).join(',') : '');
function renderWork() {
  renderApps();
  const el = $('#work');
  if (!work || !work.items || !work.items.length) { el.hidden = true; return; }
  el.hidden = false;
  const dtext = (id) => { const d = decisions.find((x) => x.id === id); return d ? esc(d.text) : '#' + id; };
  const item = (w) => {
    const a = w.artifacts || {};
    const lines = (w.progress || []);
    const open = openWork.has(w.id) || w.status === 'running';
    const shown = open ? lines : lines.slice(-3);
    const links = [a.compareUrl ? '<a href="' + esc(a.compareUrl) + '" target="_blank" rel="noopener"><button class="sm primary">open a pull request</button></a>' : '', a.branch ? '<code>' + esc(a.branch) + '</code>' + (a.pushed ? ' pushed' : (a.committed ? ' local only' : '')) : '', a.committed && !a.pushed && a.hasRemote && me && me.isHost ? '<button class="sm" data-work="push" data-id="' + w.id + '" title="Nothing leaves this machine until you push">Push branch</button>' : ''].filter(Boolean).join(' ');
    return '<div class="card wk w-' + esc(w.status) + fresh('w' + w.id + w.status) + '"><div class="hd">' + icon(w.status === 'running' ? 'gear' : w.status === 'completed' || w.status === 'simulated' ? 'checks' : w.status === 'queued' ? 'clock' : 'x', 'tile') + '<div class="ttl"><span class="wstate">' + esc(w.status === 'running' ? (((w.progress || []).slice(-1)[0] || {}).text || '').indexOf('check:') === 0 ? 'running checks' : (((w.progress || []).slice(-1)[0] || {}).text || '').indexOf('setup:') === 0 ? 'setting up' : 'implementing change' : a.outcome === 'empty' ? 'ran, no change' : a.outcome === 'check_failed' ? 'check failed' : a.outcome === 'commit_failed' ? 'commit failed' : w.status) + '</span><b>#' + w.decisionId + ' v' + w.version + '</b></div><span class="sp"></span>' + (w.costUsd != null ? '<span class="meta">$' + Number(w.costUsd).toFixed(2) + '</span>' : '') + (w.status === 'running' ? '<button class="sm" data-work="stop">Stop</button>' : '') + (w.status === 'failed' && me && decisions.find((x) => x.id === w.decisionId && x.authorityId === me.id) ? '<button class="sm" data-work="retry" data-id="' + w.decisionId + '">retry</button>' : '') + '</div><div class="body">' + dtext(w.decisionId) + '</div>' + (shown.length ? '<div class="steps">' + shown.map((p) => esc(p.text)).join(String.fromCharCode(10)) + '</div>' : '') + (lines.length > 3 && w.status !== 'running' ? '<button class="sm" data-toggle="' + w.id + '">' + (open ? 'less' : 'all ' + lines.length + ' steps') + '</button>' : '') + (w.summary && w.status !== 'running' ? '<details><summary class="meta">full report</summary><div class="body">' + fmt(w.summary) + '</div></details>' : '') + (a.check ? '<div class="meta" style="margin-top:6px">check <code>' + esc(a.check.command) + '</code> ' + (a.check.ok ? 'passed' : 'failed (' + esc(a.check.reason || '') + ')') + (a.sha ? ' · commit <code>' + esc(a.sha) + '</code>' : '') + '</div>' : '') + (links ? '<div style="margin-top:6px">' + links + '</div>' : '') + '</div>';
  };
  const items = [...work.items].reverse();
  el.innerHTML = '<div class="sub">Work' + (work.frozen ? ' <span class="badge warn">stopped</span> <button class="sm" data-work="resume">resume</button>' : '') + (work.executor === 'stub' ? ' <span class="badge">stub executor</span>' : '') + '</div>' + items.map(item).join('');
  el.querySelectorAll('[data-work]').forEach((b) => b.onclick = async () => { const r = await fetch(BASE + '/api/work', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token, action: b.dataset.work, id: b.dataset.id ? Number(b.dataset.id) : undefined }) }); if (!r.ok) alert((await r.json()).error); });
  el.querySelectorAll('[data-toggle]').forEach((b) => b.onclick = () => { const id = Number(b.dataset.toggle); if (openWork.has(id)) openWork.delete(id); else openWork.add(id); renderWork(); });
}


// ---------- the app under discussion: the original, and the latest checked change ----------
const pvHref = (pv) => BASE + '/preview/' + encodeURIComponent(pv.slug) + '/';
function renderApps() {
  const el = $('#apps'); if (!el) return;
  const base = work && work.base;
  const cand = work && work.items ? [...work.items].reverse().find((w) => w.preview && w.preview.status === 'ready') : null;
  if (!base && !cand) { el.hidden = true; return; }
  el.hidden = false;
  el.innerHTML = '<span class="lbl">App</span>' + (base ? (base.status === 'ready' ? '<a class="btnlink alt" href="' + pvHref(base) + '" target="_blank" rel="noopener">' + icon('bookmark') + 'Original app</a>' : base.status === 'starting' ? '<span class="meta">Starting the original app…</span>' : '<span class="flag">' + icon('x') + 'Original app is not running' + (base.reason ? ': ' + esc(base.reason) : '') + '</span>') : '') + (cand ? '<a class="btnlink" href="' + pvHref(cand.preview) + '" target="_blank" rel="noopener">' + icon('checks') + 'Updated app · #' + cand.decisionId + '</a>' : '') + (base && base.sha ? '<span class="meta">original is commit <code>' + esc(base.sha) + '</code></span>' : '');
}

// ---------- assignments: work a person gave an agent, with where it came from and what came back ----------
function goTo(id) { const el = document.getElementById(id); if (!el) return; el.scrollIntoView({ block: 'center', behavior: 'smooth' }); el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 1600); }
function wireGo(root) { root.querySelectorAll('[data-go]').forEach((a) => a.onclick = (e) => { e.preventDefault(); goTo(a.dataset.go); }); }
function renderAssignments() {
  const el = $('#assignments'); if (!el) return;
  $('#asgHd').hidden = el.hidden = !assignments.length;
  const LABEL = { queued: 'Queued', running: 'Reviewing…', done: 'Done', failed: 'Failed' };
  const list = (title, xs) => (xs && xs.length ? '<details' + (title === 'Findings' ? ' open' : '') + '><summary class="lbl">' + xs.length + ' ' + title.toLowerCase() + '</summary><ul>' + xs.map((x) => '<li>' + fmt(x) + '</li>').join('') + '</ul></details>' : '');
  el.innerHTML = [...assignments].reverse().map((a) => '<div class="asg a-' + esc(a.status) + fresh('a' + a.id + a.status) + '" id="asg-' + a.id + '">' + icon(a.status === 'done' ? 'checks' : a.status === 'failed' ? 'x' : a.status === 'running' ? 'gear' : 'clock', 'tile') + '<div class="main"><div class="top"><span class="state">' + LABEL[a.status] + '</span><b>@' + esc(a.assigneeName) + '</b>' + (a.decisionId ? '<a data-go="d-' + a.decisionId + '">about #' + a.decisionId + ' v' + a.decisionVersion + '</a>' : '<a data-go="m-' + a.sourceSeq + '">about a message</a>') + (a.stale ? '<span class="flag">' + icon('flag') + 'the decision changed since</span>' : '') + '<span class="meta">asked by ' + esc(a.createdByName) + '</span></div><div class="t">' + esc(a.task) + '</div>' + (a.status === 'failed' ? '<div class="res err">' + esc(a.result || '') + '</div>' : a.status === 'done' ? '<div class="res">' + fmt(a.result || '') + '</div>' + list('Findings', a.findings) + (a.dropped ? '<div class="meta">' + a.dropped + (a.dropped === 1 ? ' finding' : ' findings') + ' dropped: not confirmed on a second read</div>' : '') + list('Tests to add', a.tests) : '') + '</div></div>').join('');
  wireGo(el);
}
function openAssign(src) {
  const active = agents.filter((a) => !a.dismissedAt);
  const opts = active.map((a) => '<option value="' + esc(a.participantId) + '">@' + esc(a.name) + (a.remote ? ' (' + esc(a.owner || 'remote') + (a.connected ? '' : ', offline') + ')' : '') + '</option>').join('') + (active.some((a) => a.name === 'reviewer') ? '' : '<option value="reviewer">@reviewer (built in: reads this repo, never edits)</option>');
  const ov = document.createElement('div'); ov.className = 'snapdlg';
  ov.innerHTML = '<div class="box"><b>Assign to an agent</b><span class="meta">' + esc(src.label) + '. The agent reviews and reports back here; it does not change code. Building goes through confirm and authorize.</span><select></select><textarea></textarea><div class="row"><span class="err" data-err></span><span class="sp" style="flex:1"></span><button class="sm" data-x>cancel</button><button class="sm primary" data-ok>assign</button></div></div>';
  ov.querySelector('select').innerHTML = opts;
  const ta = ov.querySelector('textarea'); ta.value = src.task; document.body.appendChild(ov); ta.focus();
  ov.querySelector('[data-x]').onclick = () => ov.remove();
  ov.querySelector('[data-ok]').onclick = async () => {
    const r = await fetch(BASE + '/api/assign', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token, assignee: ov.querySelector('select').value, task: ta.value, seq: src.seq, decisionId: src.decisionId }) });
    if (!r.ok) { ov.querySelector('[data-err]').textContent = (await r.json()).error; return; }
    ov.remove();
  };
}

// ---------- decisions ----------
function renderDecisions() {
  const actionsFor = (d) => {
    const b = (a, label) => '<button class="sm" data-id="' + d.id + '" data-a="' + a + '">' + label + '</button>';
    if (d.status === 'proposed' || d.status === 'agreed' || d.status === 'reopened') return '<button class="sm' + (d.status === 'proposed' ? '' : ' primary') + '" data-id="' + d.id + '" data-a="confirm">confirm</button>' + b('object', d.objectionBy === (me && me.id) ? 'withdraw objection' : 'object') + b('park', 'park') + b('reject', 'reject');
    if (d.status === 'confirmed') return (d.type === 'BUILD' && me && d.authorityId === me.id ? '<button class="sm primary" data-id="' + d.id + '" data-a="authorize">authorize implementation</button>' : (d.type === 'RECORD' ? b('build', 'make it BUILD') : '')) + b('reopen', 'reopen');
    if (d.status === 'authorized') return b('reopen', 'reopen');
    if (d.status === 'implemented' || d.status === 'simulated') return b('reopen', 'reopen');
    if (d.status === 'parked') return b('unpark', 'unpark');
    return '';
  };
  const person = (pid, name) => { const p = participants.find((x) => x.id === pid); return p ? avatar(p) : ''; };
  const STATE = { proposed: ['Thought', 'bulb'], agreed: ['Needs a yes', 'clock'], reopened: ['Reopened', 'rotate'], confirmed: ['Decided', 'check'], authorized: ['Authorized', 'key'], implemented: ['Built', 'checks'], simulated: ['Built (stub)', 'checks'], parked: ['Parked', 'pause'], rejected: ['Dropped', 'x'] };
  const STEP = { proposed: 0, agreed: 1, reopened: 1, confirmed: 2, authorized: 3, implemented: 4, simulated: 4 };
  const track = (d) => { if (STEP[d.status] == null) return ''; const steps = d.type === 'BUILD' ? ['said', 'agreement seen', 'confirmed', 'authorized', 'built'] : ['said', 'agreement seen', 'confirmed']; const at = STEP[d.status]; return '<div class="track">' + steps.map((s, k) => '<span class="st' + (k < at ? ' done' : k === at ? ' cur' : '') + '">' + s + '</span>').join('') + '</div>'; };
  const quotes = (d) => (d.quotes && d.quotes.length ? '<div class="quotes">' + d.quotes.map((q) => '<a data-go="m-' + q.seq + '" title="show this message"><b>' + esc(q.name) + '</b> “' + esc(q.text) + '”</a>').join('') + '</div>' : '');
  const reviews = (d) => { const as = assignments.filter((a) => a.decisionId === d.id && a.decisionVersion === d.version); return as.length ? '<div class="trace">' + as.map((a) => '<a data-go="asg-' + a.id + '">' + icon(a.status === 'done' ? 'checks' : 'clock') + '@' + esc(a.assigneeName) + ': ' + (a.status === 'done' ? ((a.findings || []).length ? (a.findings.length + (a.findings.length === 1 ? ' finding' : ' findings')) : 'reviewed') : a.status === 'failed' ? 'review failed' : 'reviewing…') + '</a>').join('') + '</div>' : ''; };
  const card = (d) => { const aw = activeWork(d); const lw = lastWork(d); const la = (lw && lw.artifacts) || {};
    const held = !aw && d.status === 'authorized' && lw && (lw.status === 'completed' || lw.status === 'simulated');
    const st = aw ? (aw.status === 'running' ? ['Building now', 'gear'] : ['Queued to build', 'clock']) : held ? ['Built, held: objection', 'flag'] : (STATE[d.status] || [d.status, 'note']);
    const acc = (d.evidence && d.evidence.acceptance) || [];
    const trace = lw && !aw && (la.sha || la.compareUrl || lw.summary) ? '<div class="trace">' + (la.check ? '<span class="chk ' + (la.check.ok ? 'ok' : 'bad') + '">' + icon(la.check.ok ? 'check' : 'x') + 'check ' + (la.check.ok ? 'passed' : 'failed') + (la.check.summary ? ' · ' + esc(la.check.summary) : '') + (la.check.fixes ? ' · fixed after ' + la.check.fixes + (la.check.fixes === 1 ? ' retry' : ' retries') : '') + '</span>' : '') + (la.sha ? '<code title="the commit this was built as">' + esc(la.sha) + '</code>' : '') + (la.compareUrl ? '<a href="' + esc(la.compareUrl) + '" target="_blank" rel="noopener">diff</a>' : '') + '<a href="#work">report</a></div>' : '';
    const pv = lw && lw.preview;
    const tryIt = !pv || aw ? '' : pv.status === 'ready' ? '<div class="try"><a class="btnlink" href="' + pvHref(pv) + '" target="_blank" rel="noopener">' + icon('checks') + 'Try updated app</a>' + (pv.sha ? '<span class="meta">running commit <code>' + esc(pv.sha) + '</code></span>' : '') + '</div>' : pv.status === 'starting' ? '<div class="try"><span class="meta">Starting preview…</span></div>' : pv.status === 'failed' ? '<div class="try"><span class="flag">' + icon('x') + 'Preview did not start: ' + esc(pv.reason || '') + '</span></div>' : ''; const sup = d.supporters || []; const open = d.status === 'agreed' || d.status === 'proposed';
    return '<div class="dcard s-' + d.status + (d.evidence && d.evidence.disputed ? ' disputed' : '') + (aw && aw.status === 'running' ? ' building' : '') + fresh('d' + d.id + d.status + d.version + (aw ? aw.status : '')) + '" id="d-' + d.id + '"><div class="side">' + icon(st[1], 'medal') + '<span class="num">#' + d.id + ' <small>v' + d.version + '</small></span></div><div class="main"><div class="top"><span class="state">' + st[0] + '</span>' + (aw ? '<a class="seework" href="#work">see progress</a>' : '') + '<span class="kindp ' + d.type + '">' + icon(d.type === 'BUILD' ? 'hammer' : 'bookmark') + d.type + '</span>' + (open ? '<span class="conf ' + d.confidence + '" title="how sure the facilitator is that people agreed"><i></i><i></i><i></i></span><span class="confl">' + esc(d.confidence) + '</span>' : '') + (d.objectionByName ? '<span class="flag">' + icon('flag') + esc(d.objectionByName) + ' objects</span>' : '') + (d.evidence && d.evidence.disputed ? '<span class="flag">' + icon('flag') + 'disputed later</span>' : '') + '</div><div class="t">' + esc(d.text) + '</div>' + (acc.length ? '<div class="acc"><span>done when</span><ul>' + acc.map((x) => '<li>' + esc(x) + '</li>').join('') + '</ul></div>' : '') + quotes(d) + track(d) + trace + tryIt + reviews(d) + '<div class="who2"><span class="g">' + person(d.proposerId) + esc(d.proposerName || '?') + ' proposed</span>' + (sup.length ? '<span class="g">' + sup.map((s) => person(s.participantId)).join('') + sup.map((s) => esc(s.name)).join(', ') + ' agreed</span>' : '') + '</div><div class="controls">' + actionsFor(d) + (['rejected', 'parked'].includes(d.status) || closed ? '' : '<button class="sm" data-assign="' + d.id + '">assign to agent</button>') + '</div></div></div>'; };
  const groups = [
    ['Implemented', ['implemented', 'simulated'], 'on a branch; a person merges', 'ok'],
    ['Decided', ['confirmed', 'authorized'], 'confirmed by people', 'ok'],
    ['Waiting for a human to confirm', ['agreed', 'reopened'], 'the facilitator saw agreement; someone other than the proposer confirms', 'warn'],
    ['Thoughts and proposals', ['proposed'], 'said by one person, not picked up yet', 'muted'],
    ['Parked or dropped', ['parked', 'rejected'], '', 'line'],
  ];
  $('#decisions').innerHTML = decisions.length ? groups.map(([title, statuses, hint, gc]) => { const items = decisions.filter((d) => statuses.includes(d.status)); return items.length ? '<div class="ghd" style="--gc:var(--' + gc + ')"><span class="dot"></span><b>' + title + '</b><span class="n">' + items.length + '</span>' + (hint ? '<span>' + hint + '</span>' : '') + '</div>' + items.map(card).join('') : ''; }).join('') : '<div class="meta">none yet. A decision exists only when a person confirms it on its card.</div>';
  const qs = questions.slice(0, showAllQuestions ? questions.length : 1);
  $('#questions').innerHTML = questions.length ? '<div class="meta" style="font-size:11px;text-transform:uppercase;letter-spacing:.04em">active question</div>' + qs.map((q, i) => '<div class="qcard' + (i === 0 ? '' : ' rest') + '">' + icon('question', 'tile') + '<span class="' + (i === 0 ? 'q1' : '') + '" style="flex:1">' + esc(q.text) + '</span><button class="sm" data-q="' + q.id + '" title="mark resolved">resolve</button></div>').join('') + (questions.length > 1 ? '<button class="sm" id="moreQ">' + (showAllQuestions ? 'show only the active one' : '+' + (questions.length - 1) + ' more waiting') + '</button>' : '') : 'nothing';
  document.querySelectorAll('[data-q]').forEach((b) => b.onclick = async () => { const r = await fetch(BASE + '/api/question', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token, id: Number(b.dataset.q) }) }); if (!r.ok) alert((await r.json()).error); });
  const mq = document.getElementById('moreQ'); if (mq) mq.onclick = () => { showAllQuestions = !showAllQuestions; renderDecisions(); };
  document.querySelectorAll('#decisions button[data-a]').forEach((b) => b.onclick = () => actOn(b.dataset.id, b.dataset.a));
  document.querySelectorAll('#decisions [data-assign]').forEach((b) => b.onclick = () => { const d = decisions.find((x) => x.id === Number(b.dataset.assign)); if (d) openAssign({ decisionId: d.id, label: 'About decision #' + d.id + ' v' + d.version, task: 'Review this decision before it is built: risks, edge cases, and the tests that would prove it.' }); });
  wireGo($('#decisions'));
  // The one thing that most needs a human act right now, above the composer.
  const pending = decisions.filter((d) => ['agreed', 'reopened'].includes(d.status)).concat(decisions.filter((d) => d.status === 'proposed' && d.confidence === 'medium'));
  const pb = $('#proposal');
  if (!pending.length) { pb.hidden = true; }
  else {
    const d = pending[0];
    const solo = participants.filter((p) => p.kind === 'human').length <= 1;
    const mine = me && d.proposerId === me.id && !solo;
    pb.hidden = false;
    pb.innerHTML = '<span class="badge ' + d.status + '">' + (d.status === 'agreed' ? 'needs confirmation' : d.status) + '</span><span class="t"><b>#' + d.id + '</b> ' + esc(d.text) + '</span>' + (mine ? '<span class="meta">yours; someone else confirms</span>' : '<button class="sm primary" data-id="' + d.id + '" data-a="confirm">confirm</button><button class="sm" data-id="' + d.id + '" data-a="object">object</button><button class="sm" data-id="' + d.id + '" data-a="park">park</button>') + (pending.length > 1 ? '<span class="meta">+' + (pending.length - 1) + ' more on the right</span>' : '');
    pb.querySelectorAll('button').forEach((b) => b.onclick = () => actOn(b.dataset.id, b.dataset.a));
  }
}
async function actOn(id, action) {
  const r = await fetch(BASE + '/api/decision', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token, id, action }) });
  if (!r.ok) alert((await r.json()).error);
}

// ---------- invites and waiting room ----------
function renderInvite(links) {
  $('#joinLink').value = links.join;
  const local = /^https?:[/][/](127[.]0[.]0[.]1|localhost)/.test(links.join);
  $('#inviteNote').textContent = local ? 'Local only: this link works on this machine alone. To invite anyone elsewhere, open the console and press Open to guests; links switch to the public address by themselves.' : '';
  $('#inviteNote').className = local ? 'err' : 'meta';
  $('#copyLink').onclick = async () => { try { await navigator.clipboard.writeText(links.join); $('#copyLink').textContent = 'copied'; setTimeout(() => $('#copyLink').textContent = 'copy link', 1500); } catch { $('#joinLink').select(); } };
  $('#inviteBtn').onclick = () => inviteEmail($('#inviteEmail').value.trim());
}
async function inviteEmail(to) {
    $('#inviteBtn').disabled = true;
    try {
      const r = await fetch(BASE + '/api/invite', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token, email: to }) });
      const j = await r.json();
      if (!r.ok) { $('#inviteNote').textContent = j.error; return; }
      renderInvites(j.invites.map((i) => ({ ...i, link: location.origin + BASE + '/join?i=' + i.token })));
      $('#inviteEmail').value = '';
      if (j.sent) { $('#inviteNote').textContent = 'Invitation emailed to ' + to + (j.existing ? ' (same link as before)' : '') + '.'; return; }
      $('#inviteNote').textContent = (j.reason === 'email not configured' ? 'Email is not set up on this machine; opening your mail client instead.' : 'Sending failed (' + j.reason + '); opening your mail client instead.');
      openMail(to, j.link);
    } finally { $('#inviteBtn').disabled = false; }
}
function openMail(to, link) {
  const subject = 'Join the co-work room: ' + ($('#goal').textContent || 'session');
  const body = (me ? me.name : 'The host') + ' invites you to a co-work room.' + NL + NL + 'Goal: ' + ($('#goal').textContent || '(to be set in the room)') + NL + NL + 'This link is yours; open it, pick a display name, and the host will let you in:' + NL + link + NL + NL + 'The facilitator in the room is an agent; it detects what the group agrees on and proposes it back as decision cards. People confirm; the agent never votes.';
  location.href = 'mailto:' + encodeURIComponent(to) + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
}
function renderInvites(list) {
  const open = (list || []).filter((i) => i.status !== 'approved');
  $('#invitedWrap').hidden = !open.length;
  $('#invites').innerHTML = open.map((i) => '<li>' + esc(i.email) + ' <span class="badge">' + esc(i.status) + '</span> <button class="sm" data-email="' + esc(i.email) + '">mail again</button></li>').join('');
  document.querySelectorAll('#invites button').forEach((b) => b.onclick = () => inviteEmail(b.dataset.email));
}
function renderLobby(pending) {
  const n = (pending || []).length;
  $('#waitCount').hidden = !n; $('#waitCount').textContent = n + ' waiting';
  document.title = (n ? '(' + n + ' waiting) ' : '') + ((session && session.repo) ? String(session.repo).split('/').filter(Boolean).pop() + ' · ' : '') + 'Co-work room';
  if (n) $('#peopleDrawer').hidden = false;
  $('#lobby').innerHTML = n ? pending.map((p) => '<div class="wait"><div class="who">' + (p.agent ? 'Agent @' + esc(p.name) + ' is asking to enter' : esc(p.name) + ' is asking to enter') + '</div><div class="meta">' + (p.agent ? esc(p.agent.owner || 'someone') + '&#39;s Claude Code on <code>' + esc(p.agent.repo || 'a remote repo') + '</code> · ' + esc(p.agent.role) : (p.email ? 'invited as ' + esc(p.email) : 'came by the shared link')) + ' · ' + new Date(p.since).toLocaleTimeString() + '</div><button class="primary" data-id="' + p.id + '" data-allow="1">Let in</button><button data-id="' + p.id + '" data-allow="0">Deny</button></div>').join('') : '';
  document.querySelectorAll('#lobby button').forEach((b) => b.onclick = async () => { const r = await fetch(BASE + '/api/decide', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token, id: Number(b.dataset.id), allow: b.dataset.allow === '1' }) }); if (!r.ok) alert((await r.json()).error); });
}

// ---------- bring your own agent: each person gets their own single-use link and install line ----------
$('#getInstall').onclick = async () => {
  const nm = $('#byoaName').value.trim(), rp = $('#byoaRepo').value.trim(), rl = $('#byoaRole').value.trim();
  if (!nm) { $('#installNote').innerHTML = '<span class="err">Give the agent a handle first.</span>'; $('#byoaName').focus(); return; }
  if (!/^[A-Za-z0-9][A-Za-z0-9_-]{0,29}$/.test(nm)) { $('#installNote').innerHTML = '<span class="err">Handle: letters, digits, - or _, no spaces.</span>'; return; }
  if (!rp) { $('#installNote').innerHTML = '<span class="err">Which folder on your machine does it speak for?</span>'; $('#byoaRepo').focus(); return; }
  if (!rl) { $('#installNote').innerHTML = '<span class="err">Say in one line what it is for.</span>'; $('#byoaRole').focus(); return; }
  const r = await fetch(BASE + '/api/agentlink', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token, name: nm, repo: rp, role: rl, context: $('#byoaFull').checked ? 'full' : 'recent', provider: $('#byoaProvider').value }) });
  const j = await r.json();
  if (!r.ok) { $('#installNote').textContent = j.error; return; }
  $('#installLine').value = j.install; $('#copyInstall').hidden = false;
  $('#installNote').innerHTML = j.local ? '<span class="err">This room is local only right now; the line only works on the host&#39;s own machine until the host opens it to guests.</span>' : 'Paste this in a terminal on your machine. It installs, then starts @' + esc(nm) + ' on ' + esc(rp) + ' and asks the host to let it in. The link inside is yours and works once.';
  $('#copyInstall').onclick = async () => { try { await navigator.clipboard.writeText(j.install); $('#copyInstall').textContent = 'copied'; setTimeout(() => $('#copyInstall').textContent = 'copy', 1500); } catch { $('#installLine').select(); } };
};

// ---------- composer and @-mentions ----------
$('#composer').onsubmit = (e) => { e.preventDefault(); sendText(); };
$('#text').addEventListener('keydown', (e) => {
  if (mentionOpen()) {
    if (e.key === 'ArrowDown') { e.preventDefault(); mentionMove(1); return; }
    if (e.key === 'ArrowUp') { e.preventDefault(); mentionMove(-1); return; }
    if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); mentionPick(); return; }
    if (e.key === 'Escape') { e.preventDefault(); mentionClose(); return; }
  }
  if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendText(); }
});
$('#text').addEventListener('input', mentionUpdate);
$('#text').addEventListener('click', mentionUpdate);
$('#text').addEventListener('blur', () => setTimeout(mentionClose, 150));
function sendText() { const t = $('#text').value.trim(); if (!t || !ws || ws.readyState !== 1) return; ws.send(JSON.stringify({ type: 'message', text: t })); $('#text').value = ''; lastTypingSent = 0; }
// "X is typing…": the client says so at most every 2s while keys are pressed; others show it for 4s after the last signal.
let lastTypingSent = 0;
const typingSeen = new Map();
$('#text').addEventListener('input', () => { if (!ws || ws.readyState !== 1 || !$('#text').value) return; const now = Date.now(); if (now - lastTypingSent > 2000) { lastTypingSent = now; ws.send(JSON.stringify({ type: 'typing' })); } });
function renderTyping() {
  const now = Date.now();
  for (const [id, v] of typingSeen) if (now - v.at > 4000) typingSeen.delete(id);
  const log = $('#log');
  let el = document.getElementById('htyping');
  const names = [...typingSeen.values()].map((v) => v.name);
  if (!names.length) { if (el) el.remove(); return; }
  const stick = log.scrollTop + log.clientHeight >= log.scrollHeight - 40;
  if (!el) { el = document.createElement('div'); el.id = 'htyping'; el.className = 'typing human'; log.appendChild(el); }
  const ft = document.getElementById('typing'); if (ft && ft.nextSibling !== el) log.appendChild(el);
  el.innerHTML = esc(names.length === 1 ? names[0] + ' is typing' : names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1] + ' are typing') + ' <i></i><i></i><i></i>';
  if (stick) log.scrollTop = log.scrollHeight;
}
setInterval(renderTyping, 1000);
let mention = { items: [], sel: 0, start: -1 };
function mentionOpen() { return !$('#mention').hidden; }
function mentionClose() { $('#mention').hidden = true; mention = { items: [], sel: 0, start: -1 }; }
function mentionUpdate() {
  const ta = $('#text'); const v = ta.value; const caret = ta.selectionStart;
  const before = v.slice(0, caret);
  const at = before.lastIndexOf('@');
  if (at < 0 || (at > 0 && (' ' + String.fromCharCode(9) + NL).indexOf(before[at - 1]) < 0)) return mentionClose();
  const q = before.slice(at + 1).toLowerCase();
  if (q.indexOf(NL) >= 0) return mentionClose();
  const items = participants.filter((p) => p.name.toLowerCase().startsWith(q) || (q && p.name.toLowerCase().includes(q)));
  if (!items.length) return mentionClose();
  mention = { items, sel: Math.min(mention.sel, items.length - 1), start: at };
  $('#mention').innerHTML = items.map((p, i) => '<div class="' + (i === mention.sel ? 'sel' : '') + '" data-i="' + i + '">' + esc(p.name) + '<span class="k">' + (p.kind === 'agent' ? (p.role || 'agent') : (p.isHost ? 'host' : 'human')) + '</span></div>').join('');
  $('#mention').hidden = false;
  document.querySelectorAll('#mention div').forEach((d) => { d.onmousedown = (e) => { e.preventDefault(); mention.sel = Number(d.dataset.i); mentionPick(); }; });
}
function mentionMove(d) { mention.sel = (mention.sel + d + mention.items.length) % mention.items.length; mentionUpdate(); }
function mentionPick() {
  const p = mention.items[mention.sel]; if (!p) return mentionClose();
  const ta = $('#text'); const caret = ta.selectionStart;
  ta.value = ta.value.slice(0, mention.start) + '@' + p.name + ' ' + ta.value.slice(caret);
  const pos = mention.start + p.name.length + 2; ta.setSelectionRange(pos, pos); ta.focus();
  mentionClose();
}

// ---------- files: drop or pick, upload as raw bytes ----------
const conv = document.querySelector('.conv');
let dragDepth = 0;
conv.addEventListener('dragenter', (e) => { if (e.dataTransfer && e.dataTransfer.types.includes('Files')) { e.preventDefault(); dragDepth++; conv.classList.add('drop'); } });
conv.addEventListener('dragover', (e) => { if (e.dataTransfer && e.dataTransfer.types.includes('Files')) e.preventDefault(); });
conv.addEventListener('dragleave', () => { dragDepth = Math.max(0, dragDepth - 1); if (!dragDepth) conv.classList.remove('drop'); });
conv.addEventListener('drop', (e) => { e.preventDefault(); dragDepth = 0; conv.classList.remove('drop'); if (e.dataTransfer && e.dataTransfer.files.length) uploadFiles(e.dataTransfer.files); });
$('#clip').onclick = () => $('#fileInput').click();
$('#fileInput').onchange = () => { if ($('#fileInput').files.length) uploadFiles($('#fileInput').files); $('#fileInput').value = ''; };
async function uploadFiles(list) {
  const u = $('#uploads');
  for (const f of list) {
    u.hidden = false; u.textContent = 'sharing ' + f.name + ' (' + Math.max(1, Math.round(f.size / 1024)) + ' KB)…';
    try {
      const r = await fetch(BASE + '/api/upload?token=' + encodeURIComponent(token) + '&name=' + encodeURIComponent(f.name), { method: 'POST', headers: { 'content-type': f.type || 'application/octet-stream' }, body: f });
      const j = await r.json();
      if (!r.ok) { u.textContent = 'could not share ' + f.name + ': ' + j.error; await new Promise((res) => setTimeout(res, 2500)); continue; }
    } catch (e) { u.textContent = 'could not share ' + f.name + ': ' + e.message; await new Promise((res) => setTimeout(res, 2500)); continue; }
  }
  u.hidden = true;
}

// ---------- speak: browser speech recognition -> messages; voice and screen: WebRTC mesh ----------
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
let rec = null, speaking = false, voiceOn = false, screenOn = false, micStream = null, screenStream = null;
const peers = new Map(); // participant id -> { pc, polite, screenEl, audioEl, making, state }
let iceServers = [{ urls: 'stun:stun.l.google.com:19302' }];
const secure = location.protocol === 'https:' || location.hostname === '127.0.0.1' || location.hostname === 'localhost';
if (!secure) $('#mediaNote').textContent = 'microphone and screen need https (the tunnel address) or localhost';
if (!SR) $('#speakBtn').title = 'speech recognition is not available in this browser (Chrome or Edge have it)';

function sendMedia() { if (ws && ws.readyState === 1) ws.send(JSON.stringify({ type: 'media', mic: speaking, voice: voiceOn, screen: screenOn })); }
$('#speakBtn').onclick = () => {
  if (!SR) { alert('Speech recognition is not available in this browser. Chrome and Edge have it.'); return; }
  if (speaking) { speaking = false; try { rec.stop(); } catch {} $('#speakBtn').classList.remove('rec'); $('#interim').textContent = ''; sendMedia(); return; }
  rec = new SR(); rec.continuous = true; rec.interimResults = true; rec.lang = navigator.language || 'en-US';
  rec.onresult = (e) => {
    let interim = '';
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const t = e.results[i][0].transcript.trim();
      if (e.results[i].isFinal) { if (t && ws && ws.readyState === 1) ws.send(JSON.stringify({ type: 'message', text: t, spoken: true, lang: rec.lang })); }
      else interim += t + ' ';
    }
    $('#interim').textContent = interim ? 'hearing: ' + interim : '';
  };
  rec.onerror = (e) => { if (e.error === 'not-allowed') { alert('Microphone access was refused.'); speaking = false; $('#speakBtn').classList.remove('rec'); sendMedia(); } };
  rec.onend = () => { if (speaking) { try { rec.start(); } catch {} } };
  try { rec.start(); speaking = true; $('#speakBtn').classList.add('rec'); sendMedia(); } catch (e) { alert('could not start listening: ' + e.message); }
};
$('#voiceBtn').onclick = async () => {
  if (voiceOn) { voiceOn = false; if (micStream) { micStream.getTracks().forEach((t) => t.stop()); micStream = null; } for (const p of peers.values()) replaceTrack(p.pc, 'audio', null); $('#voiceBtn').classList.remove('on'); sendMedia(); return; }
  try { micStream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch (e) { alert('microphone: ' + e.message); return; }
  voiceOn = true; $('#voiceBtn').classList.add('on'); sendMedia();
  for (const p of peers.values()) replaceTrack(p.pc, 'audio', micStream.getAudioTracks()[0]);
};
$('#screenBtn').onclick = async () => {
  if (screenOn) { stopScreen(); return; }
  try { screenStream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false }); } catch (e) { return; }
  screenOn = true; $('#screenBtn').classList.add('on'); sendMedia();
  screenStream.getVideoTracks()[0].onended = stopScreen;
  for (const p of peers.values()) replaceTrack(p.pc, 'video', screenStream.getVideoTracks()[0]);
  showScreen(me.id, screenStream, me.name + ' (you)');
};
function stopScreen() { screenOn = false; if (screenStream) { screenStream.getTracks().forEach((t) => t.stop()); screenStream = null; } for (const p of peers.values()) replaceTrack(p.pc, 'video', null); $('#screenBtn').classList.remove('on'); hideScreen(me && me.id); sendMedia(); }
// Put a track on (or take it off) the transceiver of its kind. A slot created receive-only must be
// turned to sendrecv or nothing is sent; that change renegotiates on its own.
function replaceTrack(pc, kind, track) {
  let tr = pc.getTransceivers().find((t) => (t.sender.track && t.sender.track.kind === kind) || (t.receiver.track && t.receiver.track.kind === kind) || t.__kind === kind);
  if (!tr && track) { tr = pc.addTransceiver(track, { direction: 'sendrecv' }); tr.__kind = kind; return; }
  if (!tr) return;
  tr.sender.replaceTrack(track || null);
  try { tr.direction = track ? 'sendrecv' : 'recvonly'; } catch {}
}
// One frame of a shared screen, previewed, then sent to the room with a question for the facilitator.
// It travels as an ordinary shared file, so everyone sees exactly which picture the answer is about.
function snapshotOf(vid, label) {
  if (!vid.videoWidth) { alert('The shared screen has no picture yet.'); return; }
  if (document.fullscreenElement) document.exitFullscreen();
  const c = document.createElement('canvas');
  const k = Math.min(1, 1600 / vid.videoWidth);
  c.width = Math.round(vid.videoWidth * k); c.height = Math.round(vid.videoHeight * k);
  c.getContext('2d').drawImage(vid, 0, 0, c.width, c.height);
  const ov = document.createElement('div'); ov.className = 'snapdlg';
  ov.innerHTML = '<div class="box"><b>Send this snapshot to the facilitator</b><span class="meta">Everyone in the room will see the picture and your question.</span><img alt="snapshot of the shared screen"><textarea placeholder="Your question about it. For example: what would make this easier to scan?"></textarea><div class="row"><button class="sm" data-x>cancel</button><span class="sp"></span><button class="sm primary" data-ok>send to the room</button></div></div>';
  ov.querySelector('img').src = c.toDataURL('image/png');
  document.body.appendChild(ov);
  const ta = ov.querySelector('textarea'); ta.focus();
  ov.querySelector('[data-x]').onclick = () => ov.remove();
  ov.querySelector('[data-ok]').onclick = () => c.toBlob(async (blob) => {
    const d = new Date(); const two = (n) => String(n).padStart(2, '0');
    const name = 'snapshot-' + two(d.getHours()) + two(d.getMinutes()) + two(d.getSeconds()) + '.png';
    const q = ta.value.trim() || 'What in this snapshot should we improve?';
    ov.remove();
    await uploadFiles([new File([blob], name, { type: 'image/png' })]);
    if (ws && ws.readyState === 1) ws.send(JSON.stringify({ type: 'message', text: '@facilitator ' + q + ' (about ' + name + ', a snapshot of the screen ' + label.replace(' (you)', '') + ' is sharing)' }));
  }, 'image/png');
}
function showScreen(id, stream, label) {
  const box = $('#screens'); box.classList.add('on');
  let wrap = document.getElementById('scr-' + id);
  if (!wrap) { wrap = document.createElement('div'); wrap.id = 'scr-' + id; wrap.innerHTML = '<div class="who"><span class="lbl"></span><span class="sp"></span><button class="sm" data-snap title="send one frame of this screen to the facilitator, with your question">snapshot to facilitator</button><button class="sm" data-fs>full screen</button><button class="sm" data-pip>pop out</button></div><video autoplay playsinline muted></video>'; box.appendChild(wrap); }
  wrap.querySelector('.lbl').textContent = label + ' is sharing a screen';
  const vid = wrap.querySelector('video');
  if (vid.srcObject !== stream) { vid.srcObject = stream; vid.play().catch(() => {}); }
  wrap.querySelector('[data-snap]').onclick = () => snapshotOf(vid, label);
  wrap.querySelector('[data-fs]').onclick = () => { const el = wrap; if (document.fullscreenElement) document.exitFullscreen(); else if (el.requestFullscreen) el.requestFullscreen().catch((e) => alert('full screen: ' + e.message)); };
  vid.onclick = () => { if (document.fullscreenElement) document.exitFullscreen(); else if (wrap.requestFullscreen) wrap.requestFullscreen().catch(() => {}); };
  wrap.querySelector('[data-pip]').onclick = async () => {
    try {
      if (document.pictureInPictureElement) { await document.exitPictureInPicture(); return; }
      if (vid.readyState < 1) await new Promise((r) => { vid.addEventListener('loadedmetadata', r, { once: true }); setTimeout(r, 1500); });
      await vid.requestPictureInPicture();
    } catch (e) { alert('pop out did not work here: ' + e.message); }
  };
  return;
}
function hideScreen(id) { const w = document.getElementById('scr-' + id); if (w) w.remove(); if (!$('#screens').children.length) $('#screens').classList.remove('on'); }

// Mesh: one connection per other online person; the lower id is the polite side (perfect negotiation).
function rtcSync() {
  if (!me || !window.RTCPeerConnection) return;
  const others = participants.filter((p) => p.kind === 'human' && p.id !== me.id && online.has(p.id));
  for (const p of others) if (!peers.has(p.id)) makePeer(p.id);
  for (const [id, p] of peers) if (!others.some((o) => o.id === id)) { p.pc.close(); peers.delete(id); hideScreen(id); if (p.audioEl) p.audioEl.remove(); }
}
function makePeer(id) {
  const pc = new RTCPeerConnection({ iceServers: iceServers });
  const peer = { pc, polite: me.id < id, making: false, ignore: false, audioEl: null };
  peers.set(id, peer);
  pc.onicecandidate = (e) => { if (e.candidate) sig(id, { candidate: e.candidate }); };
  pc.onnegotiationneeded = async () => { try { peer.making = true; await pc.setLocalDescription(); sig(id, { description: pc.localDescription }); } catch (e) { console.warn(e); } finally { peer.making = false; } };
  pc.ontrack = (e) => {
    const name = (participants.find((x) => x.id === id) || {}).name || id;
    if (e.track.kind === 'audio') { if (!peer.audioEl) { peer.audioEl = document.createElement('audio'); peer.audioEl.autoplay = true; document.body.appendChild(peer.audioEl); } peer.audioEl.srcObject = e.streams[0] || new MediaStream([e.track]); }
    else { const s = e.streams[0] || new MediaStream([e.track]); showScreen(id, s, name); e.track.onended = () => hideScreen(id); e.track.onmute = () => { const w = document.getElementById('scr-' + id); if (w) w.style.opacity = '.5'; }; e.track.onunmute = () => { const w = document.getElementById('scr-' + id); if (w) w.style.opacity = '1'; }; }
  };
  if (voiceOn && micStream) { const t = pc.addTransceiver(micStream.getAudioTracks()[0], { direction: 'sendrecv', streams: [micStream] }); t.__kind = 'audio'; }
  if (screenOn && screenStream) { const t = pc.addTransceiver(screenStream.getVideoTracks()[0], { direction: 'sendrecv', streams: [screenStream] }); t.__kind = 'video'; }
  if (!(voiceOn && micStream)) { const t = pc.addTransceiver('audio', { direction: 'recvonly' }); t.__kind = 'audio'; }
  if (!(screenOn && screenStream)) { const t = pc.addTransceiver('video', { direction: 'recvonly' }); t.__kind = 'video'; }
  pc.onconnectionstatechange = () => { peer.state = pc.connectionState; renderPeople(); if (pc.connectionState === 'failed') { try { pc.restartIce(); } catch {} } };
}
function sig(to, data) { if (ws && ws.readyState === 1) ws.send(JSON.stringify({ type: 'rtc', to, data })); }
async function rtcHandle(from, data) {
  if (!peers.has(from)) makePeer(from);
  const peer = peers.get(from); const pc = peer.pc;
  try {
    if (data.description) {
      const collision = data.description.type === 'offer' && (peer.making || pc.signalingState !== 'stable');
      peer.ignore = !peer.polite && collision;
      if (peer.ignore) return;
      await pc.setRemoteDescription(data.description);
      if (data.description.type === 'offer') { await pc.setLocalDescription(); sig(from, { description: pc.localDescription }); }
    } else if (data.candidate) {
      try { await pc.addIceCandidate(data.candidate); } catch (e) { if (!peer.ignore) throw e; }
    }
  } catch (e) { console.warn('rtc', e); }
}

// ---------- sizes people can drag: the composer height and the split between conversation and surface ----------
(function sizes() {
  const ta = $('#text'), layout = document.querySelector('.layout'), sp = $('#splitter');
  const SK = 'coroom:sizes';
  let saved = {}; try { saved = JSON.parse(localStorage.getItem(SK) || '{}'); } catch {}
  if (saved.composer) ta.style.height = saved.composer + 'px';
  if (saved.split) layout.style.gridTemplateColumns = 'minmax(320px,' + saved.split + 'fr) 6px minmax(320px,' + (100 - saved.split) + 'fr)';
  const save = (k, v) => { saved[k] = v; try { localStorage.setItem(SK, JSON.stringify(saved)); } catch {} };
  // composer: grows with content up to its max; a manual drag on the corner is remembered
  let userSet = !!saved.composer;
  ta.addEventListener('input', () => { if (userSet) return; ta.style.height = 'auto'; ta.style.height = Math.min(Math.max(96, ta.scrollHeight + 2), window.innerHeight * 0.6) + 'px'; });
  new ResizeObserver(() => { if (document.activeElement === ta || ta.matches(':hover')) { const h = ta.getBoundingClientRect().height; if (Math.abs(h - (saved.composer || 96)) > 4 && ta.style.height && !ta.dataset.auto) { userSet = true; save('composer', Math.round(h)); } } }).observe(ta);
  ta.addEventListener('dblclick', () => { userSet = false; delete saved.composer; ta.style.height = '96px'; save('composer', undefined); });
  // horizontal drag bar above the composer: sets the writing area's height directly
  const hs = $('#hsplit');
  let hdrag = false, startY = 0, startH = 0;
  hs.addEventListener('mousedown', (e) => { hdrag = true; startY = e.clientY; startH = ta.getBoundingClientRect().height; hs.classList.add('drag'); e.preventDefault(); });
  window.addEventListener('mousemove', (e) => { if (!hdrag) return; const h = Math.min(window.innerHeight * 0.7, Math.max(56, startH + (startY - e.clientY))); ta.style.height = h + 'px'; userSet = true; });
  window.addEventListener('mouseup', () => { if (!hdrag) return; hdrag = false; hs.classList.remove('drag'); save('composer', Math.round(ta.getBoundingClientRect().height)); });
  // splitter
  let dragging = false;
  sp.addEventListener('mousedown', (e) => { dragging = true; sp.classList.add('drag'); e.preventDefault(); });
  window.addEventListener('mousemove', (e) => { if (!dragging) return; const r = layout.getBoundingClientRect(); const pct = Math.min(75, Math.max(25, ((e.clientX - r.left) / r.width) * 100)); layout.style.gridTemplateColumns = 'minmax(320px,' + pct + 'fr) 6px minmax(320px,' + (100 - pct) + 'fr)'; sp.dataset.pct = pct; });
  window.addEventListener('mouseup', () => { if (!dragging) return; dragging = false; sp.classList.remove('drag'); if (sp.dataset.pct) save('split', Math.round(Number(sp.dataset.pct))); });
})();

// ---------- host tools ----------
// ---------- closing: one dialog, two questions. Validate the decisions? Keep the code here, or push it? ----------
async function openClose() {
  let info = { hasRemote: false, reviewable: 0, unpushed: [], running: false, queued: 0 };
  try { const r = await fetch(BASE + '/api/close-info?token=' + encodeURIComponent(token)); if (r.ok) info = await r.json(); } catch (e) { /* the dialog still opens with the safe defaults */ }
  const n = info.unpushed.length;
  const ov = document.createElement('div'); ov.className = 'snapdlg closedlg';
  ov.innerHTML = '<div class="box"><b>Close this room for everyone?</b>'
    + (info.running || info.queued ? '<span class="err">A change is still being built' + (info.queued ? ' or waiting' : '') + '. Closing now leaves it unfinished.</span>' : '')
    + '<div class="grp">Decisions</div>'
    + '<label' + (info.reviewable ? '' : ' class="off"') + '><input type="checkbox" data-validate' + (info.reviewable ? ' checked' : ' disabled') + '><span>Validate before closing<small>' + (info.reviewable ? 'Everyone is asked' + (info.reviewable === 1 ? ' about the one decision' : ', for each of the ' + info.reviewable + ' decisions') + ': was this really decided? You finish when they have answered.' : 'Nothing was decided, so there is nothing to validate.') + '</small></span></label>'
    + '<div class="grp">Code</div>'
    + '<label><input type="radio" name="closepush" value="0" checked><span>Commit only<small>' + (n ? n + (n === 1 ? ' built change stays' : ' built changes stay') + ' on its own branch on this machine.' : 'Nothing was built.') + ' The session record is committed on a branch too. Nothing leaves this machine.</small></span></label>'
    + '<label' + (info.hasRemote ? '' : ' class="off"') + '><input type="radio" name="closepush" value="1"' + (info.hasRemote ? '' : ' disabled') + '><span>Commit and push<small>' + (info.hasRemote ? 'Also pushes ' + (n ? 'the ' + n + (n === 1 ? ' branch' : ' branches') + ' and ' : '') + 'the record branch to the remote, ready for pull requests. This cannot be taken back.' : 'This repository has no remote, so there is nowhere to push.') + '</small></span></label>'
    + '<div class="row"><span class="err" data-err></span><span class="sp" style="flex:1"></span><button class="sm" data-x>cancel</button><button class="sm danger" data-ok>Close room</button></div></div>';
  document.body.appendChild(ov);
  ov.querySelector('[data-x]').onclick = () => ov.remove();
  ov.querySelector('[data-ok]').onclick = async () => {
    const ok = ov.querySelector('[data-ok]'); ok.disabled = true;
    const validate = ov.querySelector('[data-validate]').checked;
    const push = ov.querySelector('input[name=closepush]:checked').value === '1';
    const r = await fetch(BASE + '/api/close', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token, validate, push }) });
    const j = await r.json();
    if (!r.ok) { ov.querySelector('[data-err]').textContent = j.error; ok.disabled = false; return; }
    ov.remove(); $('#sessionDrawer').hidden = true;
  };
}
$('#closeBtn').onclick = openClose;
$('#closeTop').onclick = openClose;
$('#passBtn').onclick = async () => { await fetch(BASE + '/api/pass', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token }) }); };
</script></body></html>`;
}
