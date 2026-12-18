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
.sumbar{display:flex;align-items:center;gap:14px;flex-basis:100%;min-width:0;font-size:13px;margin-top:2px}.sumbar .s{min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.sumbar .s i{font-style:normal;color:var(--muted);margin-right:5px}.sumbar .now{flex:1 1 0;cursor:pointer;color:var(--fg)}.sumbar .next{flex:0 1 auto;max-width:45%;font-weight:600;cursor:pointer}.sumbar .cnt{display:flex;gap:10px;flex:none}.sumbar .cnt a{cursor:pointer;white-space:nowrap;color:var(--fg)}.sumbar .cnt a::before{content:'';display:inline-block;width:8px;height:8px;border-radius:4px;margin-right:5px;background:var(--c)}
.phase:empty{display:none}.phase{display:flex;gap:0;align-items:center;flex:none;font-size:12px;color:var(--muted)}.phase span{padding:2px 10px;border:1px solid var(--line);border-right:0;background:var(--bg)}.phase span{border-radius:10px;border-right:1px solid var(--line)}.phase span.on{background:var(--info);color:#fff;border-color:var(--info);font-weight:600}.phase span.done{color:var(--ok)}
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
.tabs{display:none}@media(max-width:900px){.layout{grid-template-columns:minmax(0,1fr)!important}.surface,.splitter{display:none}.tab-board .surface{display:block}.tab-board .conv{display:none}.tabs{display:flex;gap:4px;padding:6px 16px;background:var(--card);border-bottom:1px solid var(--line)}.tabs button{flex:1}.tabs button.on{background:var(--agent);border-color:var(--agentline);font-weight:600}.sumbar{flex-wrap:wrap;gap:2px 14px}.sumbar .now{display:none}.sumbar .next{max-width:100%!important}}
@media(min-width:901px){#proposal{display:none!important}}
.conv{display:flex;flex-direction:column;min-height:0;border-right:1px solid var(--line)}
#log{flex:1;overflow-y:auto;padding:12px 16px;display:flex;flex-direction:column;gap:6px}
.surface{overflow-y:auto;padding:12px 16px;background:var(--bg)}
button{padding:6px 12px;border:1px solid var(--line);border-radius:6px;background:var(--card);color:var(--fg);cursor:pointer;font:inherit;font-size:13px}
button.primary{background:var(--info);color:#fff;border-color:var(--info)}button.danger{background:var(--bad);color:#fff;border-color:var(--bad)}.closedlg label{display:flex;gap:8px;align-items:flex-start;margin:6px 0;font-size:14px}.closedlg label small{display:block;color:var(--muted);font-size:12px}.closedlg label.off{opacity:.5}.closedlg .grp{font-size:11px;text-transform:uppercase;letter-spacing:.05em;color:var(--muted);margin-top:10px}button.sm{padding:3px 8px;font-size:12px}
.badge{display:inline-block;padding:0 7px;border-radius:9px;font-size:11px;border:1px solid var(--line);color:var(--muted);margin-left:4px;vertical-align:middle;white-space:nowrap}
.badge.warn{background:var(--warn);color:#fff;border-color:var(--warn)}.badge.BUILD{background:var(--info);color:#fff;border-color:var(--info)}
.badge .busy{display:inline-block;width:8px;height:8px;border-radius:4px;background:var(--info);animation:blink 1.2s infinite;vertical-align:middle}
.badge.implemented,.badge.simulated{background:var(--ok);color:#fff;border-color:var(--ok)}.badge.authorized{color:var(--ok);border-color:var(--ok);font-weight:600}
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
#cams:empty{display:none}#cams{display:flex;align-items:flex-start;gap:8px;padding:8px 16px;overflow-x:auto;flex:none;border-bottom:1px solid var(--line);background:var(--card)}.cam{position:relative;flex:none;width:176px;aspect-ratio:16/9;border-radius:8px;overflow:hidden;background:#111;border:1px solid var(--line);cursor:zoom-in}.cam.big{width:min(100%,360px);cursor:zoom-out}.cam:focus-visible{outline:2px solid var(--info);outline-offset:1px}.cam video{display:block;width:100%;height:100%;object-fit:cover}.cam.mine video{transform:scaleX(-1)}.cam .nm{position:absolute;left:6px;bottom:6px;max-width:calc(100% - 12px);padding:1px 7px;border-radius:6px;background:rgba(0,0,0,.65);color:#fff;font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#screens{display:none;flex-direction:column;gap:6px;margin:-12px -16px 10px;padding:8px 16px;position:sticky;top:-12px;z-index:6;background:var(--bg);border-bottom:1px solid var(--line)}#screens .own video{width:auto;max-height:90px}#screens .out video{display:none}#screens.on{display:flex}#screens video{width:100%;max-height:44vh;object-fit:contain;background:#000;border-radius:8px;border:1px solid var(--line);cursor:zoom-in}#screens .who{font-size:12px;color:var(--muted);display:flex;align-items:center;gap:8px}#screens .who .sp{flex:1}
#screens div:fullscreen{background:#000;display:flex;flex-direction:column}#screens div:fullscreen video{flex:1;max-height:none;border:0;border-radius:0;object-fit:contain;cursor:zoom-out}#screens div:fullscreen .who{color:#ddd;padding:6px 10px}
.badge.k-spoken{color:var(--muted)}
.typing i{display:inline-block;width:6px;height:6px;border-radius:3px;background:var(--agentline);animation:blink 1.2s infinite}.typing i:nth-child(2){animation-delay:.2s}.typing i:nth-child(3){animation-delay:.4s}
@keyframes blink{0%,80%,100%{opacity:.25}40%{opacity:1}}
.av.agent.busy{animation:pulse 1.2s infinite}@keyframes pulse{0%,100%{box-shadow:0 0 0 0 rgba(29,78,216,.5)}50%{box-shadow:0 0 0 6px rgba(29,78,216,0)}}
.askmenu{position:relative}.askmenu summary{list-style:none;cursor:pointer;font-size:12px;padding:3px 8px;border:1px solid var(--line);border-radius:6px;line-height:1.5}.askmenu summary::-webkit-details-marker{display:none}.askmenu[open] summary{background:var(--agent);border-color:var(--agentline)}.actions{position:absolute;right:0;bottom:calc(100% + 6px);z-index:7;display:flex;flex-direction:column;gap:2px;min-width:190px;padding:6px;background:var(--card);border:1px solid var(--line);border-radius:8px;box-shadow:0 6px 20px rgba(0,0,0,.16)}.actions button{border:0;text-align:left}.actions button:hover{background:var(--agent)}
button .ic,.repo .ic,.pill .ic,.file>.ic{font-size:14px;margin-right:5px;vertical-align:-2px}#clip .ic{margin:0;font-size:17px}.repo .ic,.pill .ic{margin-right:0}.drawer li>.ic{color:var(--ok)}
form{display:flex;gap:8px;padding:8px 16px 10px;background:var(--card);position:relative}
textarea{flex:1;resize:vertical;height:60px;min-height:44px;max-height:70vh;padding:10px;border:1px solid var(--line);border-radius:6px;background:var(--bg);color:var(--fg);font:inherit;font-size:15px;line-height:1.5}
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
.dcard.s-parked,.dcard.s-rejected{opacity:.6}.dcard.disputed{border-color:var(--warn)}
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
.dcard.failed{--sc:var(--bad);--st:color-mix(in srgb,var(--bad) 10%,var(--card));border-color:color-mix(in srgb,var(--bad) 40%,var(--line))}.ver{margin:8px 0;border:1px solid var(--vc);border-radius:9px;background:color-mix(in srgb,var(--vc) 7%,var(--card));padding:7px 10px;font-size:13px}.ver.v-verified{--vc:var(--ok)}.ver.v-passed{--vc:var(--warn)}.ver.v-failed{--vc:var(--bad)}.ver .vh{display:flex;align-items:center;gap:8px}.ver .vh b{color:var(--vc);font-size:15px}.ver .vh .ic{color:var(--vc)}.ver .vh button{margin-left:auto}.ver ul{list-style:none;margin:5px 0 0;padding:0}.ver li{display:flex;align-items:baseline;gap:6px;flex-wrap:wrap;padding:2px 0}.ver li>span{min-width:0;overflow-wrap:anywhere}.ver li .ic{width:13px;height:13px;flex:none;align-self:center}.ver li.warn{color:var(--warn)}.ver li.bad{color:var(--bad)}.ver em{font-style:normal;font-size:12px;display:inline-flex;align-items:center;gap:3px;border-radius:6px;padding:0 6px}.ver em.was{color:var(--bad);background:color-mix(in srgb,var(--bad) 9%,var(--card))}.ver em.is{color:var(--ok);background:var(--ok-t)}.runhd{color:var(--info)}.runbad{color:var(--bad);font-weight:600}.again{display:flex;gap:6px;margin:0 0 8px}
.dcard.s-implemented,.dcard.s-simulated{--sc:var(--ok);--st:var(--ok)}.dcard.s-implemented .medal,.dcard.s-simulated .medal{color:#fff;border-color:var(--ok)}.dcard.unproved{--sc:var(--warn);--st:var(--warn-t)}.dcard.unproved .medal{color:var(--sc);border-color:color-mix(in srgb,var(--sc) 40%,transparent)}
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
@keyframes pop{0%{opacity:0;transform:translateY(10px) scale(.98)}100%{opacity:1;transform:none}}
.pop{animation:pop .42s cubic-bezier(.2,.8,.25,1.15) both}
@media(prefers-color-scheme:dark){.badge.k-answer,.badge.k-fact,.trace a,.dcard .trace a,.asg a,.live .lh b,.ag.busy{color:#93b4ff}.badge.k-answer,.badge.k-fact{border-color:#5f86dd}.badge.k-decision{color:#6fce92}.badge.k-question,.badge.k-clarify,.badge.k-nudge{color:#eaa56a}.badge.k-suggestion{color:#b9a0f5}.dcard .state,.dcard .medal{color:color-mix(in srgb,var(--sc) 55%,#fff)}.card .ttl .kind,.wk .wstate,.card.bk .tile,.card.wk .tile{color:color-mix(in srgb,var(--ac) 55%,#fff)}.flag{color:color-mix(in srgb,var(--bad) 45%,#fff);background:color-mix(in srgb,var(--bad) 28%,var(--card))}.now .sec.options .k,.now .sec.options li::before{color:color-mix(in srgb,var(--warn) 55%,#fff)}.now .sec.evidence .k{color:color-mix(in srgb,var(--info) 50%,#fff)}.now .sec.agreed .k{color:color-mix(in srgb,var(--ok) 55%,#fff)}.dcard.s-implemented .medal,.dcard.s-simulated .medal{color:#fff}}
@media(prefers-reduced-motion:reduce){.pop,.dcard,.dcard .medal,.wk::before,.wk .tile .ic{animation:none!important}}
.story{background:var(--card);border:1px solid var(--line);border-radius:12px;margin-bottom:10px;box-shadow:var(--lift)}
.flow{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));padding:12px 6px 10px}.fs{position:relative;padding:17px 4px 0;text-align:center;min-width:0}.fs::before{content:'';position:absolute;top:0;left:50%;width:11px;height:11px;margin-left:-6px;border-radius:50%;border:2px solid var(--line);background:var(--card);box-sizing:border-box;z-index:1}.fs::after{content:'';position:absolute;top:5px;left:50%;width:100%;height:2px;background:var(--line)}.fs:last-child::after{display:none}.fs.has::before{background:var(--fg);border-color:var(--fg)}
.fs b{display:block;font-size:14px;line-height:1.3;color:var(--muted);font-weight:600}.fs.has b{color:var(--fg);font-weight:700}.fs>span{display:block;font-size:12px;color:var(--muted);line-height:1.3}.fs .chips{display:flex;gap:4px;justify-content:center;flex-wrap:wrap;margin-top:6px;min-height:23px;align-items:center}
.chip{padding:1px 8px;border-radius:11px;font-size:12px;font-weight:700;background:var(--mute-t);border-color:transparent;line-height:1.6}.chip.ask{background:var(--warn);color:#fff}.chip.ok{background:var(--ok);color:#fff}.chip.bad{background:var(--bad);color:#fff}.chip.run{background:var(--info);color:#fff;animation:pulse 1.6s infinite}.chip:hover{filter:brightness(1.08)}
.crew{display:flex;align-items:center;gap:6px 16px;flex-wrap:wrap;border-top:1px solid var(--line);padding:8px 12px}#agentStatus{display:flex;gap:4px 16px;flex-wrap:wrap;flex:1 1 auto;font-size:13px;color:var(--muted)}.ag{display:inline-flex;align-items:center;gap:5px;white-space:nowrap}.ag b{color:var(--fg);font-weight:600}.ag .av{margin:0;width:20px;height:20px;font-size:10px;border:0;background:var(--mute-t);color:var(--muted)}.ag.busy{color:var(--info)}.ag.busy .av{background:var(--info);color:#fff}
.dcard.min{padding:8px 12px 9px 11px;background:var(--card);border-color:var(--line);align-items:start;grid-template-columns:30px minmax(0,1fr);box-shadow:none}.dcard.min .medal{width:28px;height:28px;font-size:15px}.dcard.min .t{font-size:14px;font-weight:500;margin:1px 0 0;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.dcard{grid-template-columns:34px minmax(0,1fr)}.dcard .medal{width:34px;height:34px;font-size:18px}.dcard.building .medal{animation:none}.dcard .num{font-size:13px}.dcard.min .trace{margin:0}
button.quiet{border-color:transparent;background:transparent;color:var(--muted)}button.quiet:hover{color:var(--fg);border-color:var(--line)}
.dcard .live{margin:6px 0;border:1px solid color-mix(in srgb,var(--info) 35%,var(--line));border-radius:9px;padding:7px 10px;background:var(--card)}.live .lh{display:flex;align-items:center;gap:10px}.live .lh b{color:var(--info)}.live .lh button{margin-left:auto}.live .steps{font-family:ui-monospace,monospace;font-size:12px;color:var(--muted);white-space:pre-wrap;overflow-wrap:anywhere;margin-top:4px}
.dcard .from{font-size:12px;color:var(--muted);margin-top:4px}.dcard .from summary{cursor:pointer}
.drawer.how{width:430px;font-size:13.5px}.how .sub{margin-top:10px}.how p{margin:0 0 10px}.how ol{list-style:none;margin:0;padding:0}.how ol li{position:relative;padding:0 0 7px 22px;display:grid;grid-template-columns:94px 1fr;align-items:baseline;gap:0}.how ol li::before{content:'';position:absolute;left:2px;top:5px;width:10px;height:10px;border-radius:50%;background:var(--fg)}.how ol li:not(:last-child)::after{content:'';position:absolute;left:6px;top:15px;bottom:-5px;width:2px;background:var(--line)}.how ol li span{color:var(--muted);font-size:13px}
.how .rule{margin:8px 0 4px;padding:10px 12px;border-radius:8px;background:var(--agent);font-size:15px;font-weight:600;line-height:1.45}.how ul.plain li{display:list-item;list-style:disc;margin-left:18px;padding:2px 0}
#gate h1{font-size:20px;margin:0 0 4px}#gate p{margin:0 0 10px}#gate p.small{font-size:12px;margin:12px 0 0}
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
#alerts:empty{display:none}#alerts{padding:6px 16px 0}.alert{display:flex;gap:10px;align-items:center;border:1px solid color-mix(in srgb,var(--bad) 40%,var(--line));background:color-mix(in srgb,var(--bad) 8%,var(--card));border-radius:8px;padding:6px 10px;margin-bottom:6px;font-size:13px}.alert.info{border-color:color-mix(in srgb,var(--warn) 45%,var(--line));background:var(--warn-t)}.alert span{flex:1;min-width:0;overflow-wrap:anywhere}
.wkwhy{font-size:13px;color:var(--bad);margin-top:6px;white-space:pre-wrap;overflow-wrap:anywhere}
.dot{display:inline-block;width:8px;height:8px;border-radius:4px;background:var(--line)}.dot.on{background:#16a34a}
.apps{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.apps .btnlink{padding:4px 10px;font-size:12px}.apps .lbl{font-size:11px;text-transform:uppercase;letter-spacing:.05em;color:var(--muted);margin-right:2px}.btnlink.alt{background:var(--card);color:var(--fg);border:1px solid var(--line)}.asg{display:flex;gap:10px;border:1px solid var(--line);border-left:4px solid var(--purple);border-radius:10px;background:var(--card);padding:8px 10px;margin-bottom:6px}.asg.a-running{background:linear-gradient(100deg,var(--purple-t),var(--card) 42%)}.asg.a-failed{border-left-color:var(--bad)}.asg.a-done{border-left-color:var(--ok)}.asg .main{flex:1;min-width:0}.asg .top{display:flex;gap:8px;align-items:center;flex-wrap:wrap;font-size:12px}.asg .state{font-weight:700;font-size:11px;text-transform:uppercase;letter-spacing:.04em;color:var(--purple)}.asg.a-done .state{color:var(--ok)}.asg.a-failed .state{color:var(--bad)}.asg .t{font-size:13px;margin:2px 0}.asg .res{font-size:13px;margin:4px 0 2px}.asg ul{margin:2px 0 4px;padding-left:18px;font-size:13px}.asg summary{cursor:pointer}.asg .lbl{font-size:11px;text-transform:uppercase;letter-spacing:.04em;color:var(--muted)}.asg a,.dcard .quotes a,.go{color:var(--info);cursor:pointer;text-decoration:none}.dcard .quotes{margin:4px 0 2px;font-size:12px;color:var(--muted);display:flex;flex-direction:column;gap:2px}.dcard .quotes a{color:var(--muted)}.dcard .quotes a:hover{color:var(--fg)}.dcard .quotes b{color:var(--fg);font-weight:600}.msg .who .asgbtn{margin-left:auto;font-size:11px;padding:0 6px;opacity:0;border:1px solid var(--line);border-radius:6px;background:var(--card);color:var(--muted);cursor:pointer}.msg:hover .who .asgbtn,.msg .who .asgbtn:focus{opacity:1}.snapdlg select{font:inherit;padding:7px 8px;border-radius:8px;border:1px solid var(--line);background:var(--bg);color:var(--fg)}.flash{outline:2px solid var(--info);outline-offset:2px}
</style></head><body>
<div id="gate"><div class="card"><h1>co-room</h1><p>People agree on a change to an app. An agent builds it, and tests show whether it works.</p><div id="gateMsg" class="meta"></div><div id="gateForm"><input id="name" placeholder="your display name" maxlength="40"><button class="primary" id="joinBtn">Ask to enter</button><p class="meta small">Your name and messages are stored on the host&#39;s computer and read by the AI agents in the room.</p></div><div id="waiting" hidden><div style="margin:10px 0">Waiting for the host to let you in…</div><button id="cancelWait" class="sm">cancel</button></div> <span id="gateErr" class="err"></span></div></div>
<header>
  <div class="goal"><span class="repo" id="repoBadge" title=""></span><span id="goal"></span> <button id="goalBtn" class="sm quiet" hidden>edit</button></div>
  <div class="right">
    <span class="avs" id="avatars"></span><span id="me"></span>
    <button id="peopleBtn" class="sm">People<span id="waitCount" class="badge warn" hidden></span></button>
    <span id="access" class="pill local" title="">local only</span><button id="guestsBtn" class="sm" hidden>Open to guests</button>
    <span id="spend" class="pill local" hidden></span>
    <button id="howBtn" class="sm">How this works</button>
    <button id="sessionBtn" class="sm">Session</button>
    <button id="closeTop" class="sm danger" hidden title="Close this room for everyone">Close room</button>
  </div>
  <div class="sumbar" id="sumbar" role="status"><span class="phase" id="phase"></span><a class="s next" id="sumNext"></a><a class="s now" id="sumNow" title="show the full summary"></a><span class="cnt" id="sumCount"></span></div>
</header>
<div id="alerts" role="status"></div>
<div id="exclBar" class="bar" hidden>Messages are excluded from AI context until someone writes <code>include</code>.</div>
<div class="tabs" id="tabs"><button data-tab="chat" class="on">Chat</button><button data-tab="board">Decisions</button></div>
<div class="layout">
  <section class="conv">
    <div id="cams"></div>
    <div id="log"></div>
    <div class="hsplit" id="hsplit" title="drag to make the writing area taller"></div>
    <div id="proposal" hidden></div>
    <div class="media" id="media"><button id="speakBtn" class="sm" title="transcribe what you say into the room" data-ic="mic">Speak</button><button id="voiceBtn" class="sm" title="send your microphone to the others, peer to peer" data-ic="phone">Voice</button><button id="camBtn" class="sm" title="camera and microphone, straight to the others in the room; nothing is recorded" data-ic="video">Video</button><button id="screenBtn" class="sm" title="show your screen to the others" data-ic="screen">Share screen</button><details class="askmenu" id="askMenu"><summary>Ask the facilitator</summary><div class="actions" id="actions">
      <button class="sm" data-t="@facilitator explain this: ">Explain this</button>
      <button class="sm" data-t="@facilitator show an example of ">Show an example</button>
      <button class="sm" data-t="@facilitator compare the approaches on the table, with the trade-offs">Compare approaches</button>
      <button class="sm" data-t="@facilitator summarize what we have agreed so far and what is still open">Summarize agreement</button>
      <button class="sm" data-t="@facilitator what do you think we should do, and why?">What do you think</button>
    </div></details><span id="mediaNote" class="meta"></span></div>
    <div id="interim"></div>
    <form id="composer"><div id="mention" class="mention" hidden></div><textarea id="text" placeholder="Write to the room. @facilitator asks the agent." title="Enter sends, Shift+Enter starts a new line. @ lists people. Drop files anywhere here."></textarea><input id="fileInput" type="file" multiple hidden><button id="clip" type="button" title="share a file" aria-label="share a file" data-ic="clip"></button><button class="primary" type="submit">Send</button></form><div id="uploads" hidden></div>
  </section>
  <div class="splitter" id="splitter" title="drag to resize"></div>
  <section class="surface">
    <div id="screens"></div>
    <div id="review" class="card" hidden style="border-left:4px solid var(--warn)"></div>
    <div class="story" id="story"><div id="flow" class="flow"></div><div class="crew"><span id="agentStatus"></span><span id="apps" class="apps" hidden></span></div></div>
    <div id="decisions"></div>
    <div class="sub" id="asgHd" hidden>Reviews</div><div id="assignments" hidden></div>
    <div class="sub" id="qHd">Still open</div><div id="questions" class="meta"></div>
    <div id="now" class="card now"></div>
    <div id="board"></div>
    <div id="work" hidden></div>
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
<div id="howDrawer" class="drawer how" hidden>
  <h3>How this works <button class="sm close" data-close="howDrawer">close</button></h3>
  <p>People decide in the chat. Agents write the decisions down, build them and test them.</p>
  <ol id="howSteps"></ol>
  <div class="rule">What can be undone is left to the agent.<br>What cannot is enforced by rules.</div>
  <div class="sub">Left to the agent</div>
  <ul class="plain"><li>How to write the change, in its own copy of the code</li><li>Trying again when a test fails</li></ul>
  <div class="sub">Enforced in code, whatever an agent says</div>
  <ul class="plain"><li>A person confirms: not the proposer, unless nobody else is here</li><li>Only the host starts a build, and never over an objection</li><li>Only the host pushes. The builder&#39;s tools cannot push, go online or open files outside its copy</li><li>No new model call starts at the spend limit</li><li>The host lets each guest in</li><li><b>Verified</b> needs a new test that fails without the change</li></ul>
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
      $('#gateErr').textContent = '';
    } catch { $('#gateErr').textContent = 'Cannot reach the room right now. Still trying.'; }
    setTimeout(tick, 2000);
  };
  tick();
}

// ---------- problems, in one place: what happened, and the button that fixes it ----------
let lostAt = null, lastHeard = 0, spend = null, guests = null, gone = new Map(), notes = [];
async function post(path, body) {
  let r;
  try { r = await fetch(BASE + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(Object.assign({ token }, body)) }); } catch { oops('Could not reach the room. Nothing was sent; try again.'); return null; }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { oops(j.error || 'The room refused that.'); return null; }
  return j;
}
// A problem with a topic replaces the one before it on that topic; an empty text clears it.
function oops(text, topic) { notes = notes.filter((n) => n.text !== text && (!topic || n.topic !== topic)).concat(text ? [{ text, topic, at: Date.now() }] : []).slice(-3); renderAlerts(); }
window.addEventListener('unhandledrejection', (e) => { if (e.reason instanceof TypeError && String(e.reason.message).indexOf('fetch') >= 0) { e.preventDefault(); oops('Could not reach the room. Try again.'); } });
let alertSig = '';
function renderAlerts() {
  const list = [], host = !!(me && me.isHost);
  if (lostAt && !closed) {
    const s = Math.round((Date.now() - lostAt) / 1000);
    list.push({ text: 'Connection to the room lost ' + s + ' s ago. Trying again.' + (s < 30 ? '' : host ? ' Check that the room is still running in the terminal; starting it again brings this page back.' : ' If this goes on, ask the host for a new link.') });
  }
  if (!lostAt && guests && guests.status === 'opening') list.push({ info: true, text: 'Opening a guest link. This can take a minute.' });
  if (!lostAt && guests && guests.status === 'down') list.push({ text: 'The guest link is down: ' + (guests.error || 'it stopped answering') + '. Guests cannot connect.' + (host ? ' A new link has to be sent to them again.' : ''), btn: host ? 'Get a new link' : '', act: () => openGuests(true) });
  if (!lostAt && guests && guests.status === 'closed' && guests.error) list.push({ text: 'Could not open a guest link: ' + guests.error, btn: host ? 'Try again' : '', act: () => openGuests(true) });
  if (!lostAt) for (const [id, g] of gone) { if (Date.now() - g.at >= 4000) list.push({ info: true, text: g.name + ' lost the connection. They come back by themselves when it returns.', btn: 'OK', act: () => { gone.delete(id); renderAlerts(); } }); }
  if (!lostAt && spend && spend.reached && !closed) list.push({ text: 'Spend limit reached: $' + spend.usd.toFixed(2) + ' of $' + spend.capUsd.toFixed(2) + '. No new model calls start until the host raises it.', btn: host ? 'Allow $2 more' : '', act: () => post('/api/budget', { byUsd: 2 }) });
  else if (!lostAt && fstats && fstats.problem) list.push({ info: fstats.problem.retrying, text: 'The facilitator could not answer: ' + fstats.problem.error + '.' + (fstats.problem.retrying ? ' Trying once more.' : ''), btn: fstats.problem.retrying || fstats.running ? '' : 'Try again', act: () => post('/api/pass', {}) });
  if (!lostAt && !closed && work && work.frozen) list.push({ info: true, text: 'Builds are stopped. Nothing is built until someone resumes them.', btn: 'Resume builds', act: () => post('/api/work', { action: 'resume' }) });
  if (!lostAt && soundHeld) list.push({ info: true, text: 'Your browser is holding back the sound of this call.', btn: 'Turn on sound', act: soundOn });
  if (!lostAt && !closed) for (const u of unreachable()) list.push({ text: 'No direct link to ' + u.name + ', so voice, video and screen do not get through. One of the two networks may block it. The rest of the room works; use your usual call app for sound and picture.', btn: 'Try again', act: () => { closePeer(u.id); makePeer(u.id); renderAlerts(); } });
  for (const n of notes) list.push({ text: n.text, btn: 'OK', act: () => { notes = notes.filter((x) => x !== n); renderAlerts(); } });
  const sig = JSON.stringify(list);
  if (sig === alertSig) return;
  alertSig = sig;
  const el = $('#alerts'); el.textContent = '';
  for (const a of list) {
    const d = document.createElement('div'); d.className = 'alert' + (a.info ? ' info' : '');
    const s = document.createElement('span'); s.textContent = a.text; d.appendChild(s);
    if (a.btn) { const b = document.createElement('button'); b.className = 'sm'; b.textContent = a.btn; b.onclick = a.act; d.appendChild(b); }
    el.appendChild(d);
  }
}
function renderSpend() {
  const el = $('#spend'); el.hidden = !spend; if (!spend) return;
  el.textContent = '$' + spend.usd.toFixed(2) + ' of $' + spend.capUsd.toFixed(2);
  el.title = 'What the model calls in this room have cost so far, and the limit the server enforces';
  renderAlerts();
}
async function openGuests(open) { const b = $('#guestsBtn'); b.disabled = true; try { await post0('/api/tunnel', { open }); } finally { b.disabled = false; } }
// The guest link belongs to the server, not to one room, so its address has no room path in front.
async function post0(path, body) {
  const r = await fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(Object.assign({ token }, body)) });
  if (!r.ok) { const j = await r.json(); if (j.error === 'owner only') oops('Only the person running the app, on that machine, can open it to guests.'); else if (!guests || guests.error !== j.error) oops(j.error); }
}
function renderGuests() {
  const acc = $('#access'), st = guests ? guests.status : 'closed';
  acc.className = st === 'open' ? 'pill' : 'pill local';
  acc.innerHTML = st === 'open' ? icon('lock') + 'public · host approves entry' : st === 'down' ? 'guest link down' : st === 'opening' ? 'opening…' : 'local only';
  acc.title = st === 'open' ? 'Reachable from the internet at ' + guests.url + '. Only people the host lets in can enter.' : 'Reachable on this machine only. Open to guests to get a public address.';
  const gb = $('#guestsBtn'); gb.hidden = !(me && me.isHost && guests) || st === 'opening' || closed;
  gb.textContent = st === 'open' || st === 'down' ? 'Close to guests' : 'Open to guests';
  gb.onclick = () => openGuests(!(st === 'open' || st === 'down'));
  renderAlerts();
}
// Who dropped: someone who was here and is not any more. A page reload is back within the few seconds above.
function notePresence(now) {
  for (const id of online) if (!now.has(id)) { const p = participants.find((x) => x.id === id); if (p && p.kind === 'human' && me && id !== me.id) gone.set(id, { name: p.name, at: Date.now() }); }
  for (const id of now) gone.delete(id);
}
const clock = (ms) => { const s = Math.max(0, Math.round(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
setInterval(() => {
  renderAlerts();
  if (ws && ws.readyState === 1 && lastHeard && Date.now() - lastHeard > 25000) lost(ws);   // no beat for two and a half intervals: the connection is dead even if nobody said so
  document.querySelectorAll('[data-since]').forEach((e) => { const quiet = Date.now() - Number(e.dataset.last); e.textContent = clock(Date.now() - Number(e.dataset.since)) + (quiet > 20000 ? ' · last step ' + clock(quiet) + ' ago' : ''); });
}, 1000);

// ---------- connection ----------
function lost(sock) {
  if (sock !== ws) return;
  ws = null; sock.onclose = null; sock.onmessage = null; try { sock.close(); } catch {}
  $('#conn').textContent = closed ? 'session closed' : 'disconnected, retrying…';
  if (closed) return;
  if (!lostAt) lostAt = Date.now();
  renderAlerts(); setTimeout(connect, 1500);
}
function connect() {
  const proto = location.protocol === 'https:' ? 'wss' : 'ws';
  ws = new WebSocket(proto + '://' + location.host + BASE + '/ws?token=' + encodeURIComponent(token) + '&since=' + lastSeq);
  $('#conn').textContent = 'connecting…';
  const sock = ws; lastHeard = Date.now();
  ws.onmessage = (ev) => { lastHeard = Date.now(); handle(JSON.parse(ev.data)); };
  ws.onclose = () => lost(sock);
}
function handle(m) {
  if (m.type === 'error') { $('#conn').textContent = m.error; if (m.error.indexOf('unknown participant') >= 0) { try { localStorage.removeItem(KEY); } catch {} token = null; $('#gate').hidden = false; } return; }
  if (m.type === 'hello') {
    lostAt = null; spend = m.spend || null; guests = m.guests || null; gone.clear();
    me = m.you; participants = m.participants; closed = !!m.session.closedAt; session = m.session;
    decisions = m.decisions || []; questions = m.questions || []; board = m.board || []; fstats = m.facilitator; work = m.work || null; resumeInfo = m.resume || null; renderWork();
    renderSession(m.session); renderPeople(); renderDecisions(); renderBoard(); renderAgent();
    $('#hostTools').hidden = !me.isHost; $('#closeTop').hidden = !me.isHost || closed; $('#hostInvite').hidden = !me.isHost; $('#agentInvite').hidden = !me.isHost;
    fetch(BASE + '/api/repos?token=' + encodeURIComponent(token)).then((r) => r.json()).then((j) => { $('#repoList').innerHTML = (j.repos || []).map((r) => '<option value="' + esc(r.path) + '">' + esc(r.name) + (r.path === j.current ? ' (the repo of this session)' : '') + '</option>').join(''); }).catch(() => {});
    agents = m.agents || []; assignments = m.assignments || []; renderAssignments(); renderDecisions();
    if (m.links) renderInvite(m.links);
    if (m.lobby) { renderLobby(m.lobby.pending); renderInvites(m.lobby.invites); }
    phase = m.phase || 'exploring'; renderPhase();
    renderSpend(); renderGuests();
    $('#exclBar').hidden = !m.excluded;
    if (m.ice && m.ice.length) iceServers = m.ice;
    for (const id of [...peers.keys()]) closePeer(id);
    $('#media').hidden = closed; if (closed) mediaStop(); else if (speaking || voiceOn || camOn || screenOn) sendMedia();
    for (const msg of m.messages) addMessage(msg);
    $('#conn').textContent = 'connected as ' + me.name + (me.isHost ? ' (host)' : '') + (m.mail ? ' · email invitations enabled' : ' · email not configured, invitations open your mail client');
    return;
  }
  if (m.type === 'message') { addMessage(m.message); typingSeen.delete(m.message.participantId); renderTyping(); }
  if (m.type === 'edited') { const el = document.getElementById('m-' + m.message.seq); if (el) el.querySelector('.txt').innerHTML = renderBody(m.message); }
  if (m.type === 'typing') { typingSeen.set(m.id, { name: m.name, at: Date.now() }); renderTyping(); }
  if (m.type === 'session') { session = m.session; renderSession(m.session); }
  if (m.type === 'participants') { participants = m.participants; renderPeople(); }
  if (m.type === 'agents') { agents = m.agents || []; renderPeople(); renderCrew(); }
  if (m.type === 'agent') { if (m.running) agentBusy.add(m.name); else agentBusy.delete(m.name); renderPeople(); renderAgentTyping(); renderCrew(); }
  if (m.type === 'presence') { { const now = new Set(m.online); notePresence(now); online = now; } mediaState = m.media || {}; renderPeople(); rtcSync(); }
  if (m.type === 'rtc') rtcHandle(m.from, m.data);
  if (m.type === 'excluded') $('#exclBar').hidden = !m.excluded;
  if (m.type === 'decisions') { decisions = m.decisions; questions = m.questions || []; if (m.board) board = m.board; if (m.phase) phase = m.phase; renderDecisions(); renderBoard(); renderPhase(); }
  if (m.type === 'board') { board = m.board || []; if (m.phase) phase = m.phase; renderBoard(); renderPhase(); }
  if (m.type === 'work') { const before = workSig(); work = m; renderWork(); if (workSig() !== before) renderDecisions(); }
  if (m.type === 'assignments') { assignments = m.assignments || []; renderAssignments(); renderDecisions(); }
  if (m.type === 'facilitator') { fstats = m.stats; renderAgent(); renderAlerts(); }
  if (m.type === 'spend') { spend = m.spend; renderSpend(); }
  if (m.type === 'guests') { guests = m.guests; renderGuests(); if (m.links) renderInvite(m.links); }
  if (m.type === 'lobby' && me && me.isHost) renderLobby(m.pending);
  if (m.type === 'notice') addMessage({ seq: 0, participantId: 'facilitator', name: 'room', kind: 'agent', system: true, text: m.text, createdAt: new Date().toISOString() });
  if (m.type === 'closed') { mediaStop(); for (const id of [...peers.keys()]) closePeer(id); closed = true; $('#media').hidden = true; $('#closeTop').hidden = true; $('#composer').hidden = true; $('#actions').hidden = true; $('#review').hidden = true; renderSession(session); if (m.record) { const r = m.record; const a = document.createElement('div'); a.className = 'card'; a.innerHTML = '<div class="hd"><b>Session record written</b></div><div class="body"><code>' + esc(r.path) + '</code> on branch <code>' + esc(r.branch) + '</code>' + (r.compareUrl ? '<br><a href="' + esc(r.compareUrl) + '" target="_blank" rel="noopener"><button class="sm primary" style="margin-top:6px">open a pull request</button></a>' : (r.pushed ? ' (pushed)' : ' (local branch)')) + '</div>'; $('#story').before(a); } }
  if (m.type === 'review') renderReview(m.decisions, m.by);
  if (m.type === 'reviewed') { const n = document.getElementById('reviewNote'); if (n) n.textContent = m.by + ' reviewed.'; }
}

// ---------- header ----------
function renderSession(s) {
  if (!s) return;
  const repoName = String(s.repo || '').split('/').filter(Boolean).pop() || s.repo;
  $('#repoBadge').innerHTML = icon('folder') + esc(repoName);
  $('#repoBadge').title = 'this session is about ' + s.repo + '; the facilitator is the Claude Code in that folder';
  document.title = (document.title.indexOf('waiting') >= 0 ? document.title.split(') ')[0] + ') ' : '') + repoName + ' · Co-work room';
  $('#goal').innerHTML = s.goal ? esc(s.goal) : '<span class="unset">No goal yet. Tell the facilitator what this session is for.</span>';
  $('#goalBtn').hidden = !(me && (me.isHost || !s.goal));
  $('#goalBtn').onclick = async () => { const g = prompt('Session goal, one line:', s.goal || ''); if (g === null) return; const r = await fetch(BASE + '/api/goal', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token, goal: g }) }); if (!r.ok) oops((await r.json()).error); };
  $('#sessionInfo').innerHTML = 'repo <code>' + esc(s.repo) + '</code><br>policy <b>' + esc(s.policy) + '</b>' + (resumeInfo ? '<br><br>The facilitator is a Claude Code session in that repo. Read it in a terminal (looking is safe; instructing it there bypasses the room):<br><code style="user-select:all">cd ' + esc(resumeInfo.repo) + ' && claude --resume ' + esc(resumeInfo.sessionId) + '</code><br><span class="meta">It is also in the resume picker there, titled "Co-work room on …".</span>' : '') + (s.repoConfig && s.repoConfig.preview ? '<br>preview declared in .coroom.json' : '') + '<br>opened ' + new Date(s.createdAt).toLocaleString() + (closed && s.closedAt ? '<br><b>closed</b> ' + new Date(s.closedAt).toLocaleString() : '') + (fstats ? '<br>facilitator: ' + fstats.passes + ' passes · $' + (fstats.costUsd || 0).toFixed(2) + ' · ' + esc(fstats.style || 'active') + (fstats.driver === 'fake' ? ' · fake driver' : '') : '');
}
const PHASES = [['exploring', 'Exploring'], ['comparing', 'Comparing options'], ['clarifying', 'Clarifying'], ['proposed', 'Proposed'], ['confirmed', 'Confirmed']];
function renderPhase() {
  const i = PHASES.findIndex((p) => p[0] === phase);
  // Once there are decisions, their own states say more than the stage of the discussion.
  $('#phase').innerHTML = i < 0 || decisions.length ? '' : '<span class="on" title="stage ' + (i + 1) + ' of ' + PHASES.length + ' of the discussion: ' + PHASES.map((p) => p[1].toLowerCase()).join(', ') + '">' + PHASES[i][1] + '</span>';
}
// The three kinds of agent in a room and what each is doing at this moment.
function renderCrew() {
  const one = (letter, name, busy, text, title) => '<span class="ag' + (busy ? ' busy' : '') + '" title="' + esc(title) + '"><span class="av agent' + (busy ? ' busy' : '') + '">' + letter + '</span><b>' + esc(name) + '</b> <span>' + text + '</span></span>';
  const run = work && work.items ? work.items.find((w) => w.status === 'running') : null;
  const about = (name) => { const a = assignments.find((x) => x.status === 'running' && x.assigneeName === name); return a && a.decisionId ? 'reviewing #' + a.decisionId : agentBusy.has(name) || a ? 'thinking…' : ''; };
  const guestsIn = agents.filter((a) => !a.dismissedAt && a.name !== 'reviewer').slice(0, 3);
  $('#agentStatus').innerHTML = one('F', 'facilitator', fstats && fstats.running, fstats && fstats.running ? 'reading the chat…' : 'listening', 'Reads the chat and writes down what people agree on' + (fstats ? '. ' + fstats.passes + ' passes so far' : ''))
    + one('R', 'reviewer', !!about('reviewer'), about('reviewer') || 'ready', 'Looks for problems in a decision when someone asks. It never changes code')
    + one('B', 'builder', !!run, run ? 'building #' + run.decisionId + ' <span data-since="' + Date.parse(run.startedAt) + '" data-last="' + Date.now() + '">' + clock(Date.now() - Date.parse(run.startedAt)) + '</span>' : work && work.frozen ? 'stopped' : 'ready', 'Builds a decision after the host authorizes it, in its own copy of the code')
    + guestsIn.map((a) => one(esc(String(a.name)[0].toUpperCase()), a.name, !!about(a.name), about(a.name) || (a.remote && !a.connected ? 'offline' : 'ready'), a.role || '')).join('');
}
function renderAgent() {
  if (!fstats) return;
  renderCrew();
  const log = $('#log');
  let t = document.getElementById('typing');
  if (fstats.running && !t) {
    const stick = log.scrollTop + log.clientHeight >= log.scrollHeight - 40;
    t = document.createElement('div'); t.id = 'typing'; t.className = 'typing'; t.innerHTML = '<span class="av agent busy" style="margin:0">F</span> facilitator is reading and thinking <i></i><i></i><i></i>';
    log.appendChild(t); if (stick) log.scrollTop = log.scrollHeight;
  } else if (!fstats.running && t) t.remove();
  renderSession(session);
}
const drawer = (id) => { for (const d of ['peopleDrawer', 'sessionDrawer', 'howDrawer']) $('#' + d).hidden = d !== id; };
$('#peopleBtn').onclick = () => drawer('peopleDrawer');
$('#sessionBtn').onclick = () => drawer('sessionDrawer');
$('#howBtn').onclick = () => drawer('howDrawer');
document.querySelectorAll('[data-close]').forEach((b) => b.onclick = () => { $('#' + b.dataset.close).hidden = true; });

// ---------- people ----------
function hue(id) { let h = 0; for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0; return h % 8; }
function initials(name) { const p = String(name || '?').trim().split(' ').filter(Boolean); return ((p[0] || '?')[0] + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase(); }
function avatar(p) { return '<span class="av ' + (p.kind === 'agent' ? 'agent' : 'c' + hue(p.id)) + (online.has(p.id) || p.kind === 'agent' ? '' : ' off') + '" title="' + esc(p.name) + (p.isHost ? ' (host)' : '') + '">' + esc(p.kind === 'agent' ? (p.role === 'facilitator' ? 'F' : String(p.name || '?')[0].toUpperCase()) : initials(p.name)) + '</span>'; }
function renderPeople() {
  const humans = participants.filter((p) => p.kind === 'human');
  $('#avatars').innerHTML = humans.map((p) => avatar(p)).join('');
  const here = humans.filter((p) => online.has(p.id) || (me && p.id === me.id)).sort((a, b) => (me && b.id === me.id) - (me && a.id === me.id));
  $('#me').innerHTML = here.slice(0, 3).map((p) => '<b>' + esc(p.name) + '</b>' + (me && p.id === me.id ? (p.isHost ? ' (you, host)' : ' (you)') : p.isHost ? ' (host)' : '')).join(', ') + (here.length > 3 ? ' +' + (here.length - 3) : '');
  const ms = (p) => { const s = mediaState[p.id]; const pr = peers.get(p.id); const st = pr && pr.state && pr.state !== 'connected' && pr.state !== 'new' ? ' <span class="badge" title="peer-to-peer media link">' + esc(pr.state) + '</span>' : ''; return (s ? (s.mic ? icon('mic') : '') + (s.voice ? icon('phone') : '') + (s.camera ? icon('video') : '') + (s.screen ? icon('screen') : '') : '') + st; };
  const li = (p) => '<li>' + avatar(p) + '<span class="dot' + (online.has(p.id) ? ' on' : '') + '"></span>' + esc(p.name) + (p.isHost ? '<span class="badge">host</span>' : '') + (p.kind === 'agent' ? '<span class="badge">' + esc(p.role || 'agent') + '</span>' : '') + ms(p) + '</li>';
  $('#people').innerHTML = humans.map(li).join('') || '<li class="meta">nobody yet</li>';
  const ali = (p) => {
    const a = agents.find((x) => x.participantId === p.id);
    const dismissed = a && a.dismissedAt;
    return '<li class="agent"' + (dismissed ? ' style="opacity:.5"' : '') + '><div class="top">' + avatar(p) + '<b>' + esc(p.name) + '</b><span class="badge">' + (p.role === 'facilitator' ? 'facilitator' : (dismissed ? 'dismissed' : (a && a.remote ? (a.connected ? 'remote · connected' : 'remote · offline') : 'ready · @' + esc(p.name)))) + '</span>' + (a && a.provider === 'codex' ? '<span class="badge" title="OpenAI Codex CLI">Codex</span>' : (a ? '<span class="badge" title="Claude Code">Claude</span>' : '')) + (agentBusy.has(p.name) ? '<span class="badge k-answer">thinking…</span>' : '') + '</div>' + (a ? '<div class="desc">' + esc(a.role) + '<code title="' + esc(a.cwd) + '">' + (a.remote ? esc((a.owner ? a.owner + ' · ' : '') + a.cwd.replace(/^remote:/, '') + ' (on their machine)') : esc(a.cwd)) + '</code>' + (a.context === 'full' ? 'sees the whole conversation' : 'sees recent messages') + (a.stats && a.stats.runs ? ' · ' + a.stats.runs + ' replies · $' + a.stats.costUsd.toFixed(2) : ' · answers when someone writes @' + esc(p.name)) + (!dismissed ? '<br><button class="sm" data-dismiss="' + esc(a.participantId) + '">dismiss</button>' : '') + '</div>' : '<div class="desc">reads everything, proposes decisions, answers @facilitator</div>') + '</li>';
  };
  $('#agents').innerHTML = participants.filter((p) => p.kind === 'agent').map(ali).join('');
  document.querySelectorAll('[data-dismiss]').forEach((b) => b.onclick = async () => { if (!confirm('Dismiss this agent? It stops answering; its messages stay.')) return; const r = await fetch(BASE + '/api/agent', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token, action: 'dismiss', id: b.dataset.dismiss }) }); if (!r.ok) oops((await r.json()).error); });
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
// Someone reading the newest message keeps seeing it when the space changes: a video opens, the window shrinks.
let atEnd = true;
$('#log').addEventListener('scroll', () => { const l = $('#log'); if (l.clientHeight === seenHeight) atEnd = l.scrollTop + l.clientHeight >= l.scrollHeight - 40; });
let seenHeight = $('#log').clientHeight;
new ResizeObserver(() => { const l = $('#log'); seenHeight = l.clientHeight; if (atEnd) l.scrollTop = l.scrollHeight; }).observe($('#log'));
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
  // The card shows a build being queued and started; in the chat that is one quiet line, not two messages.
  const quiet = msg.kind === 'agent' && (msg.ref || {}).work && ['queued for implementation.', 'implementation started.'].some((x) => String(msg.text).endsWith(x));
  if (msg.system || quiet) {
    // Join, invite, admission and goal events collapse into one activity block per run of events.
    const last = log.lastElementChild;
    const line = hm(msg.createdAt) + ' ' + esc(msg.text);
    if (last && last.classList.contains('activity')) last.innerHTML += '<br>' + line;
    else { const a = document.createElement('div'); a.className = 'activity'; a.innerHTML = line; log.appendChild(a); }
  } else {
    const k = msgKind(msg);
    const p = participants.find((x) => x.id === msg.participantId) || { id: msg.participantId, name: msg.name, kind: msg.kind };
  if (msg.kind === 'agent' && msg.ref && msg.ref.agent) { /* invited agent reply: styled as agent, tagged with its name */ }
    const d = document.createElement('div');
    d.className = 'msg ' + msg.kind + (msg.excluded ? ' excluded' : '') + (k ? ' k-' + k.cls : '');
    d.id = 'm-' + msg.seq;
    d.innerHTML = '<div class="who">' + avatar(p) + '<b>' + esc(msg.name) + '</b>' + (k && k.label ? '<span class="badge k-' + k.cls + '">' + k.label + '</span>' : '') + (msg.excluded ? '<span class="badge">excluded from AI</span>' : '') + '<span>' + hm(msg.createdAt) + '</span>' + (msg.kind === 'human' && msg.seq && !msg.excluded && !closed ? '<button class="asgbtn" type="button" title="ask an agent to review this message">ask for a review</button>' : '') + '</div><div class="txt">' + renderBody(msg) + '</div>';
    if (msg.kind === 'human') d.style.borderLeftColor = COLORS[hue(msg.participantId)];
    const ab = d.querySelector('.asgbtn'); if (ab) ab.onclick = () => openAssign({ seq: msg.seq, label: 'About the message from ' + msg.name, task: 'Review this suggestion: is it sound, what could go wrong, and how would we test it?' });
    const fr = msg.ref && msg.ref.file ? msg.ref : null;
    if (fr) {
      const href = BASE + '/files/' + encodeURIComponent(fr.file) + '?token=' + encodeURIComponent(token);
      const isImg = String(fr.mime || '').indexOf('image/') === 0;
      d.querySelector('.txt').innerHTML = '<a class="file" href="' + href + '" target="_blank" rel="noopener">' + (isImg ? '<img src="' + href + '" alt="' + esc(fr.name) + '">' : icon('note') + esc(fr.name)) + '</a>' + (isImg ? '<div class="meta">' + esc(fr.name) + '</div>' : '') + ' <a class="meta" href="' + href + '&dl=1">download</a>' + ((fr.derived || []).length ? '<div class="meta">readable by the agents as: ' + fr.derived.map((x) => '<a href="' + BASE + '/files/' + encodeURIComponent(x.file) + '?token=' + encodeURIComponent(token) + '" target="_blank">' + esc(x.name) + '</a>').join(', ') + '</div>' : '');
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
    if (!r.ok) oops((await r.json()).error);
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
document.addEventListener('keydown', (e) => { if (e.key !== 'Escape') return; if (!$('#viewer').hidden) $('#viewer').hidden = true; else drawer(''); $('#askMenu').open = false; });

// ---------- icons (inline, drawn in the current colour) ----------
const ICONS = {
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>', checks: '<path d="M2 12.5l4 4L15 7.5M11 16l.5.5L22 7.5"/>', bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3z"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', pause: '<path d="M9 6v12M15 6v12"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', key: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M16 7l3 3"/>',
  hammer: '<path d="M4 20l8-8M13 5l6 6-3 3-6-6z"/>', layers: '<path d="M12 3l9 5-9 5-9-5 9-5zM3 13l9 5 9-5"/>', nodes: '<rect x="3" y="3" width="6" height="6" rx="1"/><rect x="15" y="15" width="6" height="6" rx="1"/><path d="M9 6h6a3 3 0 0 1 3 3v6"/>',
  split: '<path d="M4 12h5l4-6h7M9 12l4 6h7"/>', search: '<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/>', note: '<path d="M5 4h14v12l-5 4H5zM14 20v-4h5"/>', compass: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',
  chat: '<path d="M4 5h16v11H9l-5 4z"/>', gear: '<circle cx="12" cy="12" r="3.2"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>', phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A15 15 0 0 1 4 5a1 1 0 0 1 1-1z"/>', video: '<rect x="3" y="6" width="12" height="12" rx="2"/><path d="M15 11l6-4v10l-6-4"/>', screen: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M9 20h6M12 16v4"/>',
  clip: '<path d="M20 11l-8.5 8.5a5 5 0 0 1-7-7L13 4a3.4 3.4 0 0 1 5 5l-8.500 8.500a1.700 1.700 0 0 1-2.500-2.500L15 7"/>', folder: '<path d="M3 6h6l2 2h10v11H3z"/>', lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  question: '<path d="M9 9a3 3 0 1 1 4.5 2.6c-1 .6-1.5 1.2-1.5 2.4M12 18h.01"/>', flag: '<path d="M5 21V4h11l-2 4 2 4H5"/>', bookmark: '<path d="M7 4h10v16l-5-4-5 4z"/>', rotate: '<path d="M4 12a8 8 0 1 0 3-6.2M4 4v5h5"/>',
};
const icon = (n, cls) => '<span class="ic' + (cls ? ' ' + cls : '') + '"><svg viewBox="0 0 24 24">' + (ICONS[n] || ICONS.note) + '</svg></span>';
document.querySelectorAll('[data-ic]').forEach((b) => b.insertAdjacentHTML('afterbegin', icon(b.dataset.ic)));
const hm = (t) => new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
// A card pops in the first time it is seen (or when its state changes), not on every repaint.
const seenCards = new Set();
const fresh = (key) => { if (seenCards.has(key)) return ''; seenCards.add(key); return ' pop'; };
// ---------- working surface ----------
// The five states of a decision, who moves it to each, and where every decision stands.
const FLOW = [
  ['Proposed', 'said in the chat', 'someone suggests a change'],
  ['Agreed', 'others say yes', 'others say yes, and the facilitator sees it'],
  ['Confirmed', 'a person confirms', 'a person says that is what was meant'],
  ['Authorized', 'the host starts it', 'the host starts the build'],
  ['Built', 'tests must pass', 'tests run on the old code and the new'],
];
const STEP = { proposed: 0, agreed: 1, reopened: 1, confirmed: 2, authorized: 3, implemented: 4, simulated: 4 };
$('#howSteps').innerHTML = FLOW.map((f) => '<li><b>' + f[0] + '</b><span>' + f[2] + '</span></li>').join('');
function renderFlow() {
  const chip = (d) => {
    const aw = activeWork(d), lw = lastWork(d), v = lw && !aw ? verdict((lw.artifacts || {}).check) : '';
    const s = aw ? ['run', aw.status === 'running' ? 'building' : 'queued'] : d.status === 'authorized' && lw && lw.status === 'failed' ? ['bad', 'failed'] : STEP[d.status] === 4 ? (v === 'verified' ? ['ok', 'verified'] : ['', 'built']) : STEP[d.status] === 1 ? ['ask', ''] : ['', ''];
    return '<button class="chip ' + s[0] + '" data-chip="' + d.id + '" title="' + esc(d.text) + '">#' + d.id + (s[1] ? ' ' + s[1] : '') + '</button>';
  };
  $('#flow').innerHTML = FLOW.map((f, k) => {
    const at = decisions.filter((d) => STEP[d.status] === k), shown = at.slice(-4);
    return '<div class="fs' + (at.length ? ' has' : '') + '"><b>' + f[0] + '</b><span>' + f[1] + '</span><div class="chips">' + (at.length > shown.length ? '<span class="meta">+' + (at.length - shown.length) + '</span>' : '') + shown.map(chip).join('') + '</div></div>';
  }).join('');
  $('#flow').querySelectorAll('[data-chip]').forEach((b) => b.onclick = () => openCard(Number(b.dataset.chip)));
}
function openCard(id) { cardOpen.set(id, true); renderDecisions(); goTo('d-' + id); }
const cardOpen = new Map(), fromOpen = new Set();   // what a person opened or closed by hand wins over what the room would open
// One line that never scrolls away: what is being discussed, who has to do what next, and where the decisions stand.
function renderSummary() {
  renderFlow();
  const now = board.find((c) => c.key === 'now'), v = now && now.sections && now.sections.discussing;
  const plain = (x) => String(x).split('*').join('').split(String.fromCharCode(96)).join('').split(NL).join(' ');
  $('#sumNow').innerHTML = '<i>Now</i>' + (v ? esc(plain(v)) : '<span class="meta">the summary of the discussion appears here as people talk</span>');
  $('#sumNow').title = (v ? plain(v) + ' — ' : '') + 'click for the full summary';
  $('#sumNow').onclick = () => goTo('now');
  const name = (id) => { const p = participants.find((x) => x.id === id); return !p ? 'the host' : me && p.id === me.id ? 'you' : p.name; };
  const items = (work && work.items) || [], last = (d) => items.filter((w) => w.decisionId === d.id).sort((x, y) => y.id - x.id)[0];
  const building = decisions.filter((d) => { const w = last(d); return w && (w.status === 'running' || w.status === 'queued'); });
  const rest = decisions.filter((d) => !building.includes(d));
  const failed = rest.filter((d) => d.status === 'authorized' && (last(d) || {}).status === 'failed');
  const ready = rest.filter((d) => d.status === 'confirmed' && d.type === 'BUILD');
  const ask = rest.filter((d) => ['agreed', 'proposed', 'reopened'].includes(d.status));
  const built = rest.filter((d) => d.status === 'implemented' || d.status === 'simulated');
  const sure = built.filter((d) => verdict(((last(d) || {}).artifacts || {}).check) === 'verified');
  const decided = rest.filter((d) => (d.status === 'confirmed' || d.status === 'authorized') && !failed.includes(d));
  const nums = (l) => l.slice(0, 3).map((d) => '#' + d.id).join(', ') + (l.length > 3 ? '…' : '');
  const next = closed ? 'the room is closed' : failed.length ? nums(failed) + ' did not build: try again' : ready.length ? name(ready[0].authorityId) + ' to authorize ' + nums(ready) : ask.length ? 'confirm or object to ' + nums(ask) : building.length ? 'wait for ' + nums(building) + ' to build' : '';
  $('#sumNext').innerHTML = next ? '<i>Next</i>' + esc(next) : ''; $('#sumNext').title = next;
  const first = failed[0] || ready[0] || ask[0] || building[0]; $('#sumNext').onclick = () => { if (first) openCard(first.id); };
  const todo = failed.length + ready.length + ask.length; document.querySelector('[data-tab=board]').textContent = 'Decisions' + (todo ? ' (' + todo + ')' : '');
  const c = (l, label, color) => (l.length ? '<a data-go="d-' + l[0].id + '" style="--c:var(--' + color + ')">' + l.length + ' ' + label + '</a>' : '');
  $('#sumCount').innerHTML = c(failed, 'failed', 'bad') + c(ask, 'to confirm', 'warn') + c(decided, 'confirmed', 'info') + c(building, 'building', 'purple') + c(built.filter((d) => !sure.includes(d)), 'built', 'warn') + c(sure, 'verified', 'ok');
  wireGo($('#sumCount'));
}
function renderBoard() {
  renderSummary();
  const now = board.find((c) => c.key === 'now');
  if (now) {
    const labels = { discussing: ['Discussing now', 'chat'], options: ['Options', 'split'], evidence: ['Evidence needed', 'search'], agreed: ['Agreed', 'checks'] };
    // The agreed part repeats the decision cards, and "none" is not worth a box.
    const empty = (v) => { const s = String(v || '').trim().toLowerCase(); return !s || s === '—' || (s.length < 90 && ['none', 'nothing', 'no alternatives', 'no options', 'no evidence', 'no open'].some((x) => s.indexOf(x) === 0)); };
    const worth = (k) => k === 'discussing' || (k === 'agreed' ? !decisions.some((d) => STEP[d.status] > 0) : !empty(now.sections && now.sections[k]));
    const rows = ['discussing', 'options', 'evidence', 'agreed'].filter(worth).map((k) => { const v = now.sections && now.sections[k] ? now.sections[k] : (k === 'agreed' ? 'nothing yet' : '—'); const none = k === 'agreed' && /^nothing/i.test(v.trim()); return '<div class="sec ' + k + (k === 'discussing' || k === 'agreed' ? ' wide' : '') + (none ? ' none' : '') + '"><div class="k">' + icon(labels[k][1]) + labels[k][0] + '</div><div class="v">' + fmt(v) + (none ? ' <span class="meta">(a decision exists only when a person confirms a card)</span>' : '') + '</div></div>'; }).join('');
    $('#now').innerHTML = '<div class="hd">' + icon('compass', 'tile') + '<div class="ttl"><span class="kind">live</span><b>Where we are</b></div><span class="sp"></span><span class="meta">' + hm(now.updatedAt) + '</span><button class="sm" data-ask="where we are">Ask about this</button></div><div class="grid">' + rows + '</div>';
  } else {
    $('#now').innerHTML = '<div class="hd">' + icon('compass', 'tile') + '<div class="ttl"><span class="kind">live</span><b>Where we are</b></div></div><div class="meta">The facilitator keeps this current as the discussion moves: what is being discussed, the options on the table, the evidence needed, what is agreed.</div>';
  }
  const cards = board.filter((c) => c.key !== 'now');
  const kindIcon = { structure: 'layers', diagram: 'nodes', options: 'split', evidence: 'search', note: 'note' };
  $('#board').innerHTML = cards.map((c) => '<div class="card bk k-' + esc(c.kind) + fresh('b' + c.key) + '" id="card-' + esc(c.key) + '"><div class="hd">' + icon(kindIcon[c.kind] || 'note', 'tile') + '<div class="ttl"><span class="kind">' + esc(c.kind) + '</span><b>' + esc(c.title) + '</b></div><span class="sp"></span><span class="meta">' + hm(c.updatedAt) + '</span><button class="sm" data-ask="' + esc(c.title) + '">Ask about this</button></div>' + (c.kind === 'diagram' ? '<div class="diagram" data-src="' + esc(c.body) + '"><pre>' + esc(c.body) + '</pre></div>' : '<div class="body">' + fmt(c.body) + '</div>') + ((c.links || []).length ? '<div class="links">' + c.links.map((l) => '<code title="' + esc(l.label || '') + '">' + esc(l.path) + '</code>').join('') + '</div>' : '') + '</div>').join('');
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
function insertText(t) { showTab('chat'); $('#askMenu').open = false; const ta = $('#text'); ta.value = (ta.value ? ta.value + ' ' : '') + t; ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); }
document.querySelectorAll('#actions button').forEach((b) => b.onclick = () => insertText(b.dataset.t));
document.addEventListener('click', (e) => { if (!$('#askMenu').contains(e.target)) $('#askMenu').open = false; });
// On a narrow window the two halves take turns.
function showTab(name) { document.body.classList.toggle('tab-board', name === 'board'); document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === name)); }
document.querySelectorAll('#tabs button').forEach((b) => b.onclick = () => showTab(b.dataset.tab));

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
// Only the latest try of a decision can be tried again, and only while the decision still stands as it was.
const redo = (w) => {
  const d = decisions.find((x) => x.id === w.decisionId);
  if (!d || !(me && d.authorityId === me.id && !closed) || lastWork(d) !== w || (w.status !== 'failed' && w.status !== 'cancelled')) return '';
  return (d.status === 'authorized' ? '<button class="sm primary" data-work="retry" data-id="' + d.id + '">Try again</button>' : '') + (d.prepared && (d.status === 'authorized' || d.status === 'confirmed') ? '<button class="sm" data-work="prepared" data-id="' + d.id + '" title="Shows the result of an earlier build of this decision, checked again now">Show prepared result</button>' : '');
};
function wireWork(el) { el.querySelectorAll('[data-work]').forEach((b) => b.onclick = async () => { b.disabled = true; await post('/api/work', { action: b.dataset.work, id: b.dataset.id ? Number(b.dataset.id) : undefined }); b.disabled = false; }); }
function renderWork() {
  renderSummary();
  renderApps(); renderCrew(); renderLive(); renderAlerts();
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
    return '<div class="card wk w-' + esc(w.status) + fresh('w' + w.id + w.status) + '"><div class="hd">' + icon(w.status === 'running' ? 'gear' : w.status === 'completed' || w.status === 'simulated' ? 'checks' : w.status === 'queued' ? 'clock' : 'x', 'tile') + '<div class="ttl"><span class="wstate">' + esc(w.status === 'running' ? (((w.progress || []).slice(-1)[0] || {}).text || '').indexOf('check:') === 0 ? 'running checks' : (((w.progress || []).slice(-1)[0] || {}).text || '').indexOf('setup:') === 0 ? 'setting up' : 'implementing change' : a.outcome === 'empty' ? 'ran, no change' : a.outcome === 'check_failed' ? 'check failed' : a.outcome === 'commit_failed' ? 'commit failed' : a.prepared && w.status === 'completed' ? 'prepared in advance' : w.status) + '</span><b>#' + w.decisionId + ' v' + w.version + '</b></div><span class="sp"></span>' + (w.costUsd != null ? '<span class="meta">$' + Number(w.costUsd).toFixed(2) + '</span>' : '') + (w.status === 'running' ? '<span class="meta" data-since="' + Date.parse(w.startedAt) + '" data-last="' + Date.parse((lines[lines.length - 1] || {}).t || w.startedAt) + '"></span><button class="sm" data-work="stop">Stop</button>' : '') + redo(w) + '</div><div class="body">' + dtext(w.decisionId) + '</div>' + (w.status === 'failed' || w.status === 'cancelled' ? '<div class="wkwhy">' + esc(String(w.summary || '').split(NL)[0]) + '</div>' : '') + (shown.length ? '<div class="steps">' + shown.map((p) => esc(p.text)).join(String.fromCharCode(10)) + '</div>' : '') + (lines.length > 3 && w.status !== 'running' ? '<button class="sm" data-toggle="' + w.id + '">' + (open ? 'less' : 'all ' + lines.length + ' steps') + '</button>' : '') + (w.summary && w.status !== 'running' ? '<details><summary class="meta">full report</summary><div class="body">' + fmt(w.summary) + '</div></details>' : '') + (a.check ? '<div class="meta" style="margin-top:6px">check <code>' + esc(a.check.command) + '</code> ' + (a.check.ok ? 'passed' : 'failed (' + esc(a.check.reason || '') + ')') + (a.sha ? ' · commit <code>' + esc(a.sha) + '</code>' : '') + '</div>' : '') + (links ? '<div style="margin-top:6px">' + links + '</div>' : '') + '</div>';
  };
  const items = [...work.items].reverse();
  el.innerHTML = '<div class="sub">Build log' + (work.frozen ? ' <span class="badge warn">stopped</span> <button class="sm" data-work="resume">resume</button>' : '') + (work.executor === 'stub' ? ' <span class="badge">stub executor</span>' : '') + '</div>' + items.map(item).join('');
  wireWork(el);
  el.querySelectorAll('[data-toggle]').forEach((b) => b.onclick = () => { const id = Number(b.dataset.toggle); if (openWork.has(id)) openWork.delete(id); else openWork.add(id); renderWork(); });
}

// What the builder is doing now, on the card of the decision it is building.
function renderLive() {
  const w = work && work.items ? work.items.find((x) => x.status === 'running') : null, el = w && document.getElementById('live-' + w.decisionId);
  if (!el) return;
  const steps = (w.progress || []).slice(-3), last = Date.parse((steps[steps.length - 1] || {}).t || w.startedAt), from = Date.parse(w.startedAt);
  el.innerHTML = '<div class="lh"><b>Building</b><span class="meta" data-since="' + from + '" data-last="' + last + '">' + clock(Date.now() - from) + '</span><button class="sm" data-work="stop">Stop</button></div><div class="steps">' + (steps.map((p) => esc(p.text)).join(NL) || 'starting…') + '</div>';
  wireWork(el);
}

// ---------- the app under discussion: the original, and the latest checked change ----------
const pvHref = (pv) => BASE + '/preview/' + encodeURIComponent(pv.slug) + '/';
function renderApps() {
  const el = $('#apps'); if (!el) return;
  const base = work && work.base;
  const cand = work && work.items ? [...work.items].reverse().find((w) => w.preview && w.preview.status === 'ready') : null;
  if (!base && !cand) { el.hidden = true; return; }
  el.hidden = false;
  el.innerHTML = (base ? (base.status === 'ready' ? '<a class="btnlink alt" href="' + pvHref(base) + '" target="_blank" rel="noopener" title="the app as it was before any change' + (base.sha ? ', commit ' + esc(base.sha) : '') + '">Open the app</a>' : base.status === 'starting' ? '<span class="meta">Starting the original app…</span>' : '<span class="flag">' + icon('x') + 'Original app is not running' + (base.reason ? ': ' + esc(base.reason) : '') + '</span><button class="sm" data-app="base">Start it again</button>') : '') + (cand ? '<a class="btnlink" href="' + pvHref(cand.preview) + '" target="_blank" rel="noopener">' + 'Updated app, #' + cand.decisionId + '</a>' : '');
  wireApps(el);
}
function wireApps(root) { root.querySelectorAll('[data-app]').forEach((b) => b.onclick = () => { b.disabled = true; post('/api/work', { action: 'preview', id: b.dataset.app === 'base' ? 'base' : Number(b.dataset.app) }); }); }

// ---------- assignments: work a person gave an agent, with where it came from and what came back ----------
function goTo(id) { const el = document.getElementById(id); if (!el) return; showTab(el.closest('.surface') ? 'board' : 'chat'); el.scrollIntoView({ block: 'center', behavior: 'smooth' }); el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 1600); }
function wireGo(root) { root.querySelectorAll('[data-go]').forEach((a) => a.onclick = (e) => { e.preventDefault(); goTo(a.dataset.go); }); }
function renderAssignments() {
  renderCrew();
  const el = $('#assignments'); if (!el) return;
  $('#asgHd').hidden = el.hidden = !assignments.length;
  const LABEL = { queued: 'Queued', running: 'Reviewing…', done: 'Done', failed: 'Failed' };
  const list = (title, xs) => (xs && xs.length ? '<details' + (title === 'Findings' ? ' open' : '') + '><summary class="lbl">' + xs.length + ' ' + title.toLowerCase() + '</summary><ul>' + xs.map((x) => '<li>' + fmt(x) + '</li>').join('') + '</ul></details>' : '');
  el.innerHTML = [...assignments].reverse().map((a) => '<div class="asg a-' + esc(a.status) + fresh('a' + a.id + a.status) + '" id="asg-' + a.id + '">' + icon(a.status === 'done' ? 'checks' : a.status === 'failed' ? 'x' : a.status === 'running' ? 'gear' : 'clock', 'tile') + '<div class="main"><div class="top"><span class="state">' + LABEL[a.status] + '</span><b>@' + esc(a.assigneeName) + '</b>' + (a.decisionId ? '<a data-go="d-' + a.decisionId + '">about #' + a.decisionId + ' v' + a.decisionVersion + '</a>' : '<a data-go="m-' + a.sourceSeq + '">about a message</a>') + (a.stale ? '<span class="flag">' + icon('flag') + 'the decision changed since</span>' : '') + '<span class="meta">asked by ' + esc(a.createdByName) + '</span></div><div class="t">' + esc(a.task) + '</div>' + (a.status === 'failed' ? '<div class="res err">' + esc(a.result || '') + '</div>' + (closed ? '' : '<button class="sm" data-redo="' + a.id + '">Try again</button>') : a.status === 'done' ? '<div class="res">' + fmt(a.result || '') + '</div>' + list('Findings', a.findings) + (a.dropped ? '<div class="meta">' + a.dropped + (a.dropped === 1 ? ' finding' : ' findings') + ' dropped: not confirmed on a second read</div>' : '') + list('Tests to add', a.tests) : '') + '</div></div>').join('');
  wireGo(el);
  el.querySelectorAll('[data-redo]').forEach((b) => b.onclick = () => { const a = assignments.find((x) => x.id === Number(b.dataset.redo)); const ag = agents.find((x) => x.participantId === a.assignee); b.disabled = true; post('/api/assign', { assignee: ag && ag.name === 'reviewer' ? 'reviewer' : a.assignee, task: a.task, seq: a.sourceSeq || undefined, decisionId: a.decisionId || undefined }).then(() => { b.disabled = false; }); });
}
function openAssign(src) {
  const active = agents.filter((a) => !a.dismissedAt);
  const opts = active.map((a) => '<option value="' + esc(a.participantId) + '">@' + esc(a.name) + (a.remote ? ' (' + esc(a.owner || 'remote') + (a.connected ? '' : ', offline') + ')' : '') + '</option>').join('') + (active.some((a) => a.name === 'reviewer') ? '' : '<option value="reviewer">@reviewer (built in: reads this repo, never edits)</option>');
  const ov = document.createElement('div'); ov.className = 'snapdlg';
  ov.innerHTML = '<div class="box"><b>Ask an agent for a review</b><span class="meta">' + esc(src.label) + '. The agent reviews and reports back here; it does not change code or start a build.</span><span class="meta" data-again></span><select></select><textarea></textarea><div class="row"><span class="err" data-err></span><span class="sp" style="flex:1"></span><button class="sm" data-x>cancel</button><button class="sm primary" data-ok>ask</button></div></div>';
  const sel = ov.querySelector('select'); sel.innerHTML = opts;
  // The same review twice costs twice: say so before it starts.
  const again = () => {
    const ag = agents.find((x) => x.participantId === sel.value); const d = decisions.find((x) => x.id === src.decisionId);
    const before = d && assignments.filter((a) => a.decisionId === d.id && a.decisionVersion === d.version && a.status !== 'failed' && (a.assignee === sel.value || (ag && a.assigneeName === ag.name))).pop();
    ov.querySelector('[data-again]').textContent = !before ? '' : '@' + before.assigneeName + (before.status === 'done' ? ' already reviewed' : ' is reviewing') + ' #' + d.id + ' v' + d.version + '. Asking again runs the model again and counts towards the spend limit.';
    ov.querySelector('[data-ok]').textContent = before ? 'ask again' : 'ask';
  };
  sel.onchange = again; again();
  const ta = ov.querySelector('textarea'); ta.value = src.task; document.body.appendChild(ov); ta.focus();
  ov.querySelector('[data-x]').onclick = () => ov.remove();
  ov.querySelector('[data-ok]').onclick = async () => {
    const r = await fetch(BASE + '/api/assign', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token, assignee: ov.querySelector('select').value, task: ta.value, seq: src.seq, decisionId: src.decisionId }) });
    if (!r.ok) { ov.querySelector('[data-err]').textContent = (await r.json()).error; return; }
    ov.remove();
  };
}

// ---------- proof: what the tests say about a built change ----------
const verdict = (c) => (c ? c.verdict || (c.ok ? 'passed' : 'failed') : 'unchecked');
function proofOf(w) {
  const c = (w.artifacts || {}).check; if (!c) return '';
  const v = verdict(c), p = c.proof || {}, n = (k, one, many) => k + ' ' + (k === 1 ? one : many);
  const rows = [];
  if (v === 'failed') for (const t of c.failing || []) rows.push('<li class="bad">' + icon('x') + '<span>' + esc(t) + '</span></li>');
  if (p.state === 'proved') for (const t of p.tests) rows.push('<li><span>' + esc(t) + '</span><em class="was">' + icon('x') + 'fails without the change</em><em class="is">' + icon('check') + 'passes with it</em></li>');
  if (v !== 'failed' && c.existing && c.total && !c.existingFailed && !(c.missing || []).length) rows.push('<li>' + icon('check') + '<span>' + n(c.existing, 'existing test still passes', 'existing tests still pass') + '</span></li>');
  if (c.existingFailed) rows.push('<li class="warn">' + icon('flag') + '<span>' + n(c.existingFailed, 'test was', 'tests were') + ' already failing before this change</span></li>');
  for (const t of c.missing || []) rows.push('<li class="warn">' + icon('flag') + '<span>this test is gone or renamed: ' + esc(t) + '</span></li>');
  if (p.state === 'no_tests') rows.push('<li class="warn">' + icon('flag') + '<span>no test was added, so nothing proves the new behaviour</span></li>');
  if (p.state === 'not_proved') rows.push('<li class="warn">' + icon('flag') + '<span>the tests in this change also pass without it, so they do not prove it</span></li>');
  if (p.state === 'not_run') rows.push('<li class="warn">' + icon('flag') + '<span>the comparison with the original code did not finish: ' + esc(p.reason || '') + '</span></li>');
  const head = v === 'verified' ? 'Verified' : v === 'passed' ? 'Checks passed' : 'Checks failed';
  const count = c.total === 0 ? 'no test ran, so this says nothing about the change' : c.total != null ? (v === 'failed' ? c.failed + ' of ' + n(c.total, 'test', 'tests') + ' failed' : c.passed + ' of ' + n(c.total, 'test', 'tests') + ' pass') : c.ok ? 'the check passes' : esc(c.reason || 'the check failed');
  return '<div class="ver v-' + v + '"><div class="vh">' + icon(v === 'failed' ? 'x' : 'checks') + '<b>' + head + '</b><span>' + count + '</span><button class="sm" data-out="' + w.id + '">test output</button></div>' + (rows.length ? '<ul>' + rows.join('') + '</ul>' : '') + '</div>';
}
async function openOutput(id) {
  const w = work.items.find((x) => x.id === id);
  $('#viewerPath').textContent = 'Test output of #' + w.decisionId + ' v' + w.version; $('#viewerBody').textContent = 'loading…'; $('#viewer').hidden = false;
  $('#viewerAsk').onclick = () => { $('#viewer').hidden = true; insertText('@facilitator about the test output of #' + w.decisionId + ': '); };
  const r = await fetch(BASE + '/api/checks?token=' + encodeURIComponent(token) + '&id=' + id); const j = await r.json();
  if (!r.ok) { $('#viewerBody').textContent = j.error; return; }
  $('#viewerBody').innerHTML = j.runs.length ? j.runs.map((x) => '<b class="runhd">' + esc(x.title) + (x.run === 'old' && !x.ok ? ' (failing here is the point)' : '') + '</b>' + NL + '$ ' + esc(x.command) + NL + String(x.output || '(no output)').split(NL).map((l) => { const s = l.trim(); return s.charCodeAt(0) === 10006 || s.indexOf('not ok ') === 0 || s.indexOf('FAILED ') === 0 ? '<span class="runbad">' + esc(l) + '</span>' : esc(l); }).join(NL)).join(NL + NL) : 'The output of this run was not kept.';
  $('#viewerBody').scrollTop = 0;
}

// ---------- decisions ----------
function renderDecisions() {
  renderSummary();
  // Only one person can start a build. Everyone else sees who that is instead of a missing button.
  const waits = (d) => { const a = participants.find((x) => x.id === d.authorityId); return d.type !== 'BUILD' || closed || (me && d.authorityId === me.id) ? '' : '<span class="meta waits">Waiting for ' + esc(a ? a.name : 'the host') + ' to authorize the build</span>'; };
  const actionsFor = (d) => {
    const b = (a, label) => '<button class="sm" data-id="' + d.id + '" data-a="' + a + '">' + label + '</button>';
    if (d.status === 'proposed' || d.status === 'agreed' || d.status === 'reopened') return '<button class="sm' + (d.status === 'proposed' ? '' : ' primary') + '" data-id="' + d.id + '" data-a="confirm">Confirm</button>' + b('object', d.objectionBy === (me && me.id) ? 'withdraw objection' : 'object') + b('park', 'park') + b('reject', 'reject');
    if (d.status === 'confirmed') return (d.type === 'BUILD' && me && d.authorityId === me.id ? '<button class="sm primary" data-id="' + d.id + '" data-a="authorize">Authorize the build</button>' : (d.type === 'RECORD' ? b('build', 'make it BUILD') : '')) + b('reopen', 'reopen') + waits(d);
    if (d.status === 'authorized') return b('reopen', 'reopen');
    if (d.status === 'implemented' || d.status === 'simulated') return b('reopen', 'reopen');
    if (d.status === 'parked') return b('unpark', 'unpark');
    return '';
  };
  const STATE = { proposed: ['Proposed', 'bulb'], agreed: ['Agreed, needs a yes', 'clock'], reopened: ['Reopened', 'rotate'], confirmed: ['Confirmed', 'check'], authorized: ['Authorized', 'key'], implemented: ['Built', 'checks'], simulated: ['Built (stub)', 'checks'], parked: ['Parked', 'pause'], rejected: ['Dropped', 'x'] };
  const quotes = (d) => (d.quotes && d.quotes.length ? '<div class="quotes">' + d.quotes.map((q) => '<a data-go="m-' + q.seq + '" title="show this message"><b>' + esc(q.name) + '</b> “' + esc(q.text) + '”</a>').join('') + '</div>' : '');
  const reviews = (d) => { const as = assignments.filter((a) => a.decisionId === d.id && a.decisionVersion === d.version); return as.length ? '<div class="trace">' + as.map((a) => '<a data-go="asg-' + a.id + '">' + icon(a.status === 'done' ? 'checks' : 'clock') + '@' + esc(a.assigneeName) + ': ' + (a.status === 'done' ? ((a.findings || []).length ? (a.findings.length + (a.findings.length === 1 ? ' finding' : ' findings')) : 'reviewed') : a.status === 'failed' ? 'review failed' : 'reviewing…') + '</a>').join('') + '</div>' : ''; };
  const stepName = (w) => { const t = ((w.progress || []).slice(-1)[0] || {}).text || ''; return t.indexOf('check:') === 0 ? 'Running the tests' : t.indexOf('running the ') === 0 ? 'Testing the original code' : 'Building now'; };
  const card = (d) => { const aw = activeWork(d); const lw = lastWork(d); const la = (lw && lw.artifacts) || {};
    const held = !aw && d.status === 'authorized' && lw && (lw.status === 'completed' || lw.status === 'simulated');
    const st = aw ? (aw.status === 'running' ? [stepName(aw), 'gear'] : ['Queued to build', 'clock']) : held ? ['Built, held: objection', 'flag'] : d.status === 'authorized' && lw && lw.status === 'failed' ? [la.outcome === 'check_failed' ? 'Checks failed' : 'Build failed', 'x'] : d.status === 'implemented' && lw ? [{ verified: 'Verified', passed: 'Built, checks passed' }[verdict(la.check)] || 'Built, not checked', 'checks'] : (STATE[d.status] || [d.status, 'note']);
    const acc = (d.evidence && d.evidence.acceptance) || [];
    const trace = lw && !aw && (la.sha || la.compareUrl || lw.summary) ? '<div class="trace">' + (lw.startedAt && lw.finishedAt && !la.prepared && la.check ? '<span class="meta">built in ' + clock(Date.parse(lw.finishedAt) - Date.parse(lw.startedAt)) + (la.check.fixes ? ', after ' + la.check.fixes + (la.check.fixes === 1 ? ' fix' : ' fixes') : '') + '</span>' : '') + (la.sha ? '<code title="the commit this was built as">' + esc(la.sha) + '</code>' : '') + (la.compareUrl ? '<a href="' + esc(la.compareUrl) + '" target="_blank" rel="noopener">diff</a>' : '') + '<a data-go="work">build log</a></div>' : '';
    const pv = lw && lw.preview;
    const again = lw && la.worktree && !closed ? '<button class="sm" data-app="' + lw.id + '">Start it again</button>' : '';
    const tryIt = aw ? '' : !pv ? (again && lw.status === 'completed' && la.outcome === 'built' ? '<div class="try"><span class="meta">The updated app is not running.</span> ' + again + '</div>' : '') : pv.status === 'ready' ? '<div class="try"><a class="btnlink" href="' + pvHref(pv) + '" target="_blank" rel="noopener">' + icon('checks') + 'Try updated app</a>' + (pv.sha ? '<span class="meta">running commit <code>' + esc(pv.sha) + '</code></span>' : '') + '</div>' : pv.status === 'starting' ? '<div class="try"><span class="meta">Starting preview…</span></div>' : pv.status === 'failed' ? '<div class="try"><span class="flag">' + icon('x') + 'The updated app is not running: ' + esc(pv.reason || '') + '</span> ' + again + '</div>' : pv.status === 'stopped' ? '<div class="try"><span class="meta">The updated app was stopped (' + esc(pv.reason || '') + ').</span> ' + again + '</div>' : ''; const sup = d.supporters || []; const open = d.status === 'agreed' || d.status === 'proposed';
    const ck = la.check, count = !aw && ck && ck.total ? '<span class="meta">' + (verdict(ck) === 'failed' ? ck.failed + ' of ' + ck.total + ' tests failed' : ck.passed + ' of ' + ck.total + ' tests pass') + '</span>' : '';
    const big = cardOpen.has(d.id) ? cardOpen.get(d.id) : focus.has(d.id);
    const main = d.status === 'agreed' || d.status === 'reopened' ? ['confirm', 'Confirm'] : d.status === 'confirmed' && d.type === 'BUILD' && me && d.authorityId === me.id ? ['authorize', 'Authorize the build'] : null;
    const flags = (!aw && la.prepared ? '<span class="meta">prepared in advance, checked again now</span>' : '') + (d.type === 'RECORD' ? '<span class="kindp">RECORD ONLY</span>' : '') + (open && d.confidence !== 'high' ? '<span class="conf ' + d.confidence + '" title="how sure the facilitator is that people agreed"><i></i><i></i><i></i></span><span class="confl">' + esc(d.confidence) + ' certainty</span>' : '') + (d.objectionByName ? '<span class="flag">' + icon('flag') + esc(d.objectionByName) + ' objects</span>' : '') + (d.evidence && d.evidence.disputed ? '<span class="flag">' + icon('flag') + 'disputed later</span>' : '');
    const said = [d.proposerName ? esc(d.proposerName) + ' proposed' : '', sup.length ? sup.map((s) => esc(s.name)).join(', ') + ' agreed' : ''].filter(Boolean).join(', ');
    return '<div class="dcard' + (big ? '' : ' min') + ' s-' + d.status + (d.evidence && d.evidence.disputed ? ' disputed' : '') + (aw && aw.status === 'running' ? ' building' : '') + (st[1] === 'x' ? ' failed' : '') + (STEP[d.status] === 4 && verdict(ck) !== 'verified' ? ' unproved' : '') + fresh('d' + d.id + d.status + d.version + (aw ? aw.status : '')) + '" id="d-' + d.id + '"><div class="side">' + icon(st[1], 'medal') + '</div><div class="main"><div class="top"><span class="num">#' + d.id + (d.version > 1 ? ' <small>v' + d.version + '</small>' : '') + '</span><span class="state">' + st[0] + '</span>' + (big ? '' : count) + flags + (big ? '' : reviews(d)) + '<span class="sp"></span>' + (!big && main && !closed ? '<button class="sm primary" data-id="' + d.id + '" data-a="' + main[0] + '">' + main[1] + '</button>' : '') + '<button class="sm quiet" data-fold="' + d.id + '" data-to="' + (big ? '' : '1') + '" aria-expanded="' + big + '">' + (big ? 'less' : 'details') + '</button></div><div class="t">' + esc(d.text) + '</div>'
      + (!big ? '' : (aw && aw.status === 'running' ? '<div class="live" id="live-' + d.id + '"></div>' : '') + (aw || !lw ? '' : proofOf(lw) + (redo(lw) ? '<div class="again">' + redo(lw) + '</div>' : '')) + tryIt + (acc.length ? '<div class="acc"><span title="agreed before anything is built">done when</span><ul>' + acc.map((x) => '<li>' + esc(x) + '</li>').join('') + '</ul></div>' : '') + trace + reviews(d) + (said ? '<details class="from" data-from="' + d.id + '"' + (fromOpen.has(d.id) ? ' open' : '') + '><summary>' + said + '</summary>' + quotes(d) + '</details>' : '') + '<div class="controls">' + actionsFor(d) + (['rejected', 'parked'].includes(d.status) || closed ? '' : '<button class="sm" data-assign="' + d.id + '">ask for a review</button>') + '</div>')
      + '</div></div>'; };
  // Open by itself: what is being built, the last result, and the next thing a person has to do. The rest is one line each.
  const focus = new Set(decisions.filter((d) => activeWork(d)).map((d) => d.id));
  const ended = decisions.filter((d) => STEP[d.status] >= 3 && !activeWork(d) && lastWork(d)).sort((x, y) => lastWork(y).id - lastWork(x).id)[0];
  if (ended && !focus.size) focus.add(ended.id);
  const act = decisions.find((d) => d.status === 'confirmed' && d.type === 'BUILD') || decisions.find((d) => d.status === 'agreed' || d.status === 'reopened');
  if (act && !focus.size) focus.add(act.id);
  const groups = [['', ['agreed', 'reopened', 'confirmed', 'authorized', 'implemented', 'simulated']], ['Proposed, nobody has agreed yet', ['proposed']], ['Parked or dropped', ['parked', 'rejected']]];
  $('#decisions').innerHTML = decisions.length ? groups.map(([title, statuses]) => { const items = decisions.filter((d) => statuses.includes(d.status)).sort((x, y) => x.id - y.id); return items.length ? (title ? '<div class="sub">' + title + '</div>' : '') + items.map(card).join('') : ''; }).join('') : '<div class="card meta">No decisions yet. When people agree on something in the chat, it appears here for a person to confirm.</div>';
  renderLive();
  document.querySelectorAll('#decisions [data-fold]').forEach((b) => b.onclick = () => { cardOpen.set(Number(b.dataset.fold), !!b.dataset.to); renderDecisions(); });
  document.querySelectorAll('#decisions [data-from]').forEach((x) => x.ontoggle = () => { if (x.open) fromOpen.add(Number(x.dataset.from)); else fromOpen.delete(Number(x.dataset.from)); });
  $('#qHd').hidden = $('#questions').hidden = !questions.length;
  const qs = questions.slice(0, showAllQuestions ? questions.length : 1);
  $('#questions').innerHTML = questions.length ? '<div class="meta" style="font-size:11px;text-transform:uppercase;letter-spacing:.04em">active question</div>' + qs.map((q, i) => '<div class="qcard' + (i === 0 ? '' : ' rest') + '">' + icon('question', 'tile') + '<span class="' + (i === 0 ? 'q1' : '') + '" style="flex:1">' + esc(q.text) + '</span><button class="sm" data-q="' + q.id + '" title="mark resolved">resolve</button></div>').join('') + (questions.length > 1 ? '<button class="sm" id="moreQ">' + (showAllQuestions ? 'show only the active one' : '+' + (questions.length - 1) + ' more waiting') + '</button>' : '') : 'nothing';
  document.querySelectorAll('[data-q]').forEach((b) => b.onclick = async () => { const r = await fetch(BASE + '/api/question', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token, id: Number(b.dataset.q) }) }); if (!r.ok) oops((await r.json()).error); });
  const mq = document.getElementById('moreQ'); if (mq) mq.onclick = () => { showAllQuestions = !showAllQuestions; renderDecisions(); };
  document.querySelectorAll('#decisions button[data-a]').forEach((b) => b.onclick = () => actOn(b.dataset.id, b.dataset.a));
  wireWork($('#decisions'));
  document.querySelectorAll('#decisions [data-out]').forEach((b) => b.onclick = () => openOutput(Number(b.dataset.out)));
  document.querySelectorAll('#decisions [data-assign]').forEach((b) => b.onclick = () => { const d = decisions.find((x) => x.id === Number(b.dataset.assign)); if (d) openAssign({ decisionId: d.id, label: 'About decision #' + d.id + ' v' + d.version, task: 'Review this decision before it is built: risks, edge cases, and the tests that would prove it.' }); });
  wireGo($('#decisions')); wireApps($('#decisions'));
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
  if (!r.ok) oops((await r.json()).error);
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
  $('#lobby').innerHTML = n ? pending.map((p) => '<div class="wait"><div class="who">' + (p.agent ? 'Agent @' + esc(p.name) + ' is asking to enter' : esc(p.name) + ' is asking to enter') + '</div><div class="meta">' + (p.agent ? esc(p.agent.owner || 'someone') + '&#39;s Claude Code on <code>' + esc(p.agent.repo || 'a remote repo') + '</code> · ' + esc(p.agent.role) : (p.email ? 'invited as ' + esc(p.email) : 'came by the shared link')) + ' · ' + hm(p.since) + '</div><button class="primary" data-id="' + p.id + '" data-allow="1">Let in</button><button data-id="' + p.id + '" data-allow="0">Deny</button></div>').join('') : '';
  document.querySelectorAll('#lobby button').forEach((b) => b.onclick = async () => { const r = await fetch(BASE + '/api/decide', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token, id: Number(b.dataset.id), allow: b.dataset.allow === '1' }) }); if (!r.ok) oops((await r.json()).error); });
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
function sendText() { const t = $('#text').value.trim(); if (!t) return; if (!ws || ws.readyState !== 1) { oops('Not connected, so the message was not sent. It is still in the box.'); return; } ws.send(JSON.stringify({ type: 'message', text: t })); $('#text').value = ''; lastTypingSent = 0; }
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

// ---------- speak: browser speech recognition -> messages; voice, camera and screen: WebRTC mesh ----------
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
let rec = null, speaking = false, voiceOn = false, camOn = false, screenOn = false;
const mine = {}; // what this browser is sending: voice, camera, screen -> { track, stream }
const peers = new Map(); // participant id -> { pc, sid, remote, polite, senders, kinds, audioEl, state, … }
let iceServers = [{ urls: 'stun:stun.l.google.com:19302' }];
const secure = location.protocol === 'https:' || location.hostname === '127.0.0.1' || location.hostname === 'localhost';
if (!secure) $('#mediaNote').textContent = 'camera, microphone and screen need https (the guest link) or localhost';
if (!SR) $('#speakBtn').title = 'speech recognition is not available in this browser (Chrome or Edge have it)';

function sendMedia() { if (ws && ws.readyState === 1) ws.send(JSON.stringify({ type: 'media', mic: speaking, voice: voiceOn, camera: camOn, screen: screenOn })); labelCams(); }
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
// Every stream goes out on its own track, and the offer says which stream is which (voice, camera, screen),
// so a camera and a shared screen from the same person are never confused.
function putTrack(p, kind) {
  const m = mine[kind], old = p.senders[kind];
  const tr = old && old.setStreams ? p.pc.getTransceivers().find((t) => t.sender === old) : null;
  if (!tr) { p.senders[kind] = p.pc.addTrack(m.track, m.stream); return; }
  old.setStreams(m.stream); old.replaceTrack(m.track);
  tr.direction = tr.direction === 'recvonly' || tr.direction === 'sendrecv' ? 'sendrecv' : 'sendonly';
}
function startKind(kind, track) { oops('', 'media'); mine[kind] = { track, stream: new MediaStream([track]) }; for (const p of peers.values()) putTrack(p, kind); return mine[kind].stream; }
function stopKind(kind) {
  if (!mine[kind]) return;
  mine[kind].track.onended = null; mine[kind].track.stop(); delete mine[kind];
  for (const p of peers.values()) if (p.senders[kind]) { try { p.pc.removeTrack(p.senders[kind]); } catch {} }
}
function mediaError(e, what) {
  if (!navigator.mediaDevices) return 'The ' + what + ' needs https (the guest link) or localhost.';
  if (e.name === 'NotAllowedError') return 'The browser blocked the ' + what + '. Allow it from the icon next to the address, then try again.';
  if (e.name === 'NotFoundError') return 'No ' + what + ' was found on this computer.';
  if (e.name === 'NotReadableError') return 'The ' + what + ' is in use by another app (Zoom, Teams, Meet). Close it there, then try again.';
  return 'The ' + what + ' did not start: ' + e.message;
}
const capture = async (want) => navigator.mediaDevices.getUserMedia(want);
function voiceStart(track) { voiceOn = true; $('#voiceBtn').classList.add('on'); startKind('voice', track); track.onended = () => { voiceStop(); oops('The microphone stopped. Click Voice to turn it on again.', 'media'); }; }
function voiceStop() { voiceOn = false; stopKind('voice'); $('#voiceBtn').classList.remove('on'); sendMedia(); }
function camStop() { camOn = false; stopKind('camera'); $('#camBtn').classList.remove('on'); if (me) hideCam(me.id); sendMedia(); }
function mediaStop() { if (voiceOn) voiceStop(); if (camOn) camStop(); if (screenOn) stopScreen(); }
$('#voiceBtn').onclick = async () => {
  if (voiceOn) { voiceStop(); return; }
  const b = $('#voiceBtn'); b.disabled = true;
  try { voiceStart((await capture({ audio: true })).getAudioTracks()[0]); sendMedia(); } catch (e) { oops(mediaError(e, 'microphone'), 'media'); } finally { b.disabled = false; }
};
// Video starts the microphone too, because a face without sound is never what people want; Voice turns it off by itself.
$('#camBtn').onclick = async () => {
  if (camOn) { camStop(); return; }
  const b = $('#camBtn'), video = { width: { ideal: 640 }, height: { ideal: 360 }, frameRate: { max: 24 } };
  b.disabled = true;
  try {
    let s, noMic = null;
    try { s = await capture(voiceOn ? { video } : { video, audio: true }); } catch (e) { if (voiceOn) throw e; s = await capture({ video }); noMic = e; }
    if (s.getAudioTracks()[0]) voiceStart(s.getAudioTracks()[0]);
    const track = s.getVideoTracks()[0];
    camOn = true; b.classList.add('on');
    showCam(me.id, startKind('camera', track));
    if (noMic) oops('Your camera is on but nobody can hear you. ' + mediaError(noMic, 'microphone'), 'media');
    track.onended = () => { camStop(); oops('The camera stopped. Click Video to turn it on again.', 'media'); };
    sendMedia();
  } catch (e) { oops(mediaError(e, 'camera'), 'media'); } finally { b.disabled = false; }
};
$('#screenBtn').onclick = async () => {
  if (screenOn) { stopScreen(); return; }
  let s;
  try { s = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false }); } catch (e) { if (!navigator.mediaDevices || e.name !== 'NotAllowedError') oops(mediaError(e, 'screen'), 'media'); return; }
  screenOn = true; $('#screenBtn').classList.add('on'); sendMedia();
  const track = s.getVideoTracks()[0];
  showScreen(me.id, startKind('screen', track), me.name + ' (you)');
  track.onended = stopScreen;
};
function stopScreen() { screenOn = false; stopKind('screen'); $('#screenBtn').classList.remove('on'); hideScreen(me && me.id); sendMedia(); }
// A face per person above the conversation. Your own is mirrored, as in a mirror, and only for you.
function showCam(id, stream) {
  let el = document.getElementById('cam-' + id);
  if (!el) {
    el = document.createElement('div'); el.id = 'cam-' + id; el.className = 'cam' + (me && id === me.id ? ' mine' : ''); el.tabIndex = 0; el.setAttribute('role', 'button');
    el.innerHTML = '<video autoplay playsinline muted></video><span class="nm"></span>';
    const size = () => { el.classList.toggle('big'); labelCams(); };
    el.onclick = size; el.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); size(); } };
    if (me && id === me.id) $('#cams').appendChild(el); else $('#cams').prepend(el);
  }
  const vid = el.querySelector('video');
  if (vid.srcObject !== stream) { vid.srcObject = stream; vid.play().catch(() => {}); }
  labelCams();
}
function hideCam(id) { const el = document.getElementById('cam-' + id); if (el) el.remove(); }
function labelCams() {
  document.querySelectorAll('#cams .cam').forEach((el) => {
    const id = el.id.slice(4), own = !!(me && id === me.id), p = participants.find((x) => x.id === id);
    const quiet = own ? !voiceOn : !(mediaState[id] && mediaState[id].voice);
    const name = (own ? 'You' : p ? p.name : 'Guest') + (quiet ? ' · mic off' : '');
    el.querySelector('.nm').textContent = name; el.title = el.classList.contains('big') ? 'make smaller' : 'make larger'; el.setAttribute('aria-label', 'Video of ' + name + ', ' + el.title);
  });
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
  if (!wrap) { wrap = document.createElement('div'); wrap.id = 'scr-' + id; if (me && id === me.id) wrap.className = 'own'; wrap.innerHTML = '<div class="who"><span class="lbl"></span><span class="sp"></span><button class="sm" data-snap title="send one frame of this screen to the facilitator, with your question">snapshot to facilitator</button><button class="sm" data-fs>full screen</button><button class="sm" data-win>open in a new window</button></div><video autoplay playsinline muted></video>'; box.appendChild(wrap); }
  wrap.querySelector('.lbl').textContent = label + ' is sharing a screen';
  const vid = wrap.querySelector('video');
  if (vid.srcObject !== stream) { vid.srcObject = stream; vid.play().catch(() => {}); }
  wrap.querySelector('[data-snap]').onclick = () => snapshotOf(vid, label);
  wrap.querySelector('[data-fs]').onclick = () => { const el = wrap; if (document.fullscreenElement) document.exitFullscreen(); else if (el.requestFullscreen) el.requestFullscreen().catch((e) => alert('full screen: ' + e.message)); };
  vid.onclick = () => { if (document.fullscreenElement) document.exitFullscreen(); else if (wrap.requestFullscreen) wrap.requestFullscreen().catch(() => {}); };
  wrap.querySelector('[data-win]').onclick = () => { if (wrap.win && !wrap.win.closed) wrap.win.close(); else screenWindow(wrap, stream, label); };
}
// The same live picture in a window of its own, to move to another monitor. It has to come from a click: browsers block windows that open by themselves.
function screenWindow(wrap, stream, label) {
  const w = window.open('', '', 'popup,width=1280,height=760');
  if (!w) { oops('The browser blocked the new window. Allow pop-ups for this page, then try again.'); return; }
  w.document.title = label + ' is sharing a screen';
  w.document.body.style.cssText = 'margin:0;background:#000;height:100vh;overflow:hidden';
  const v = w.document.createElement('video'); v.autoplay = true; v.muted = true; v.playsInline = true; v.style.cssText = 'width:100%;height:100%;object-fit:contain';
  w.document.body.appendChild(v); v.srcObject = stream; v.play().catch(() => {});
  const b = wrap.querySelector('[data-win]');
  wrap.win = w; wrap.classList.add('out'); b.textContent = 'bring it back';
  const tick = setInterval(() => { if (!w.closed) return; clearInterval(tick); wrap.classList.remove('out'); b.textContent = 'open in a new window'; }, 300);
}
window.addEventListener('pagehide', () => document.querySelectorAll('#screens > div').forEach((x) => { if (x.win) x.win.close(); }));
function hideScreen(id) { const w = document.getElementById('scr-' + id); if (w) { if (w.win) w.win.close(); w.remove(); } if (!$('#screens').children.length) $('#screens').classList.remove('on'); }

// Mesh: one connection per other online person; the lower id is the polite side (perfect negotiation).
// Each connection has an id. When the other side reloads or reconnects it has a new one, and ours is rebuilt to
// match; messages meant for a connection that is gone are dropped.
function rtcSync() {
  if (!me || !window.RTCPeerConnection || closed) return;
  const others = participants.filter((p) => p.kind === 'human' && p.id !== me.id && online.has(p.id));
  for (const p of others) if (!peers.has(p.id)) makePeer(p.id);
  for (const id of [...peers.keys()]) if (!others.some((o) => o.id === id)) closePeer(id);
  labelCams();
}
function closePeer(id) { const p = peers.get(id); if (!p) return; peers.delete(id); p.pc.onconnectionstatechange = null; p.pc.close(); hideScreen(id); hideCam(id); if (p.audioEl) p.audioEl.remove(); }
function makePeer(id) {
  const pc = new RTCPeerConnection({ iceServers: iceServers });
  const peer = { pc, sid: Math.random().toString(36).slice(2), remote: null, polite: me.id < id, making: false, answering: false, ignore: false, senders: {}, kinds: {}, got: {}, audioEl: null };
  peers.set(id, peer);
  const say = (data) => { if (peers.get(id) === peer) sig(id, Object.assign({ sid: peer.sid, ack: peer.remote }, data)); };
  peer.describe = () => { const kinds = {}; for (const k in mine) kinds[mine[k].stream.id] = k; say({ description: pc.localDescription, kinds }); };
  pc.onicecandidate = (e) => { if (e.candidate) say({ candidate: e.candidate }); };
  // Only one side opens a new link; the polite side waits for that first offer. If both opened at once, one offer
  // would be withdrawn, and Chrome can lose its network addresses with it.
  pc.onnegotiationneeded = async () => { if (peer.polite && !peer.met) return; try { peer.making = true; await pc.setLocalDescription(); peer.describe(); } catch (e) { console.warn('rtc', e); } finally { peer.making = false; } };
  pc.ontrack = (e) => {
    const s = e.streams[0]; if (!s) return;
    const kind = peer.kinds[s.id] || (e.track.kind === 'audio' ? 'voice' : 'screen');
    peer.got[kind] = new MediaStream([e.track]); peer.show();
  };
  // What to show follows the sender's own list of what it sends. The browser's "track removed" event also fires
  // when nothing was removed, so it is not used.
  peer.show = () => {
    const sends = Object.values(peer.kinds), g = peer.got;
    if (sends.includes('voice') && g.voice) hear(peer, g.voice);
    if (sends.includes('camera')) { if (g.camera) showCam(id, g.camera); } else hideCam(id);
    if (sends.includes('screen')) { if (g.screen) showScreen(id, g.screen, (participants.find((x) => x.id === id) || {}).name || id); } else hideScreen(id);
  };
  pc.onconnectionstatechange = () => { peer.state = pc.connectionState; renderPeople(); renderAlerts(); if (pc.connectionState === 'failed') { try { pc.restartIce(); } catch {} } };
  say({ here: true });
  if (!peer.polite) pc.createDataChannel('link');   // opens the link now, so a network that blocks it shows before anyone turns a camera on
  for (const kind in mine) putTrack(peer, kind);
}
let soundHeld = false;
function hear(peer, stream) {
  if (!peer.audioEl) { peer.audioEl = document.createElement('audio'); peer.audioEl.autoplay = true; document.body.appendChild(peer.audioEl); }
  if (peer.audioEl.srcObject === stream) return;
  peer.audioEl.srcObject = stream;
  peer.audioEl.play().catch((e) => { if (e.name === 'NotAllowedError') { soundHeld = true; renderAlerts(); } });
}
function soundOn() { soundHeld = false; for (const p of peers.values()) if (p.audioEl) p.audioEl.play().catch(() => {}); renderAlerts(); }
// People whose direct link failed while one of the two is sending something.
function unreachable() { return [...peers].filter(([id, p]) => p.state === 'failed' && (Object.keys(mine).length || (mediaState[id] && (mediaState[id].voice || mediaState[id].camera || mediaState[id].screen)))).map(([id]) => ({ id, name: (participants.find((x) => x.id === id) || {}).name || 'a guest' })); }
function sig(to, data) { if (ws && ws.readyState === 1) ws.send(JSON.stringify({ type: 'rtc', to, data })); }
async function rtcHandle(from, data) {
  if (!me || closed || !data) return;
  if (!peers.has(from)) makePeer(from);
  let peer = peers.get(from);
  if (data.ack && data.ack !== peer.sid) return;
  if (peer.remote && peer.remote !== data.sid) { closePeer(from); makePeer(from); peer = peers.get(from); }
  peer.remote = data.sid;
  const pc = peer.pc;
  try {
    if (data.description) {
      const offer = data.description.type === 'offer';
      const collision = offer && (peer.making || !(pc.signalingState === 'stable' || peer.answering));
      peer.ignore = !peer.polite && collision;
      if (peer.ignore) return;
      peer.kinds = data.kinds || {};
      peer.answering = !offer;
      peer.met = true;
      try { await pc.setRemoteDescription(data.description); } finally { peer.answering = false; }
      peer.show();
      if (offer) { await pc.setLocalDescription(); peer.describe(); }
    } else if (data.candidate) {
      try { await pc.addIceCandidate(data.candidate); } catch (e) { if (!peer.ignore) throw e; }
    }
  } catch (e) { if (peers.get(from) === peer) console.warn('rtc', e); }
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
  ta.addEventListener('input', () => { if (userSet) return; ta.style.height = 'auto'; ta.style.height = Math.min(Math.max(60, ta.scrollHeight + 2), window.innerHeight * 0.6) + 'px'; });
  new ResizeObserver(() => { if (document.activeElement === ta || ta.matches(':hover')) { const h = ta.getBoundingClientRect().height; if (Math.abs(h - (saved.composer || 60)) > 4 && ta.style.height && !ta.dataset.auto) { userSet = true; save('composer', Math.round(h)); } } }).observe(ta);
  ta.addEventListener('dblclick', () => { userSet = false; delete saved.composer; ta.style.height = '60px'; save('composer', undefined); });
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
// Last, when everything above exists: someone who is already in the room goes straight back in after a reload.
if (token) { $('#gate').hidden = true; connect(); } else if (waitToken) startWaiting();
</script></body></html>`;
}
