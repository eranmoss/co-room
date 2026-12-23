// The room. Top: the repo, the goal, Discussion or Preview, the people, the menu. Left: the conversation.
// Right: three tabs. Decisions, grouped by what the person looking has to do; Context, which the
// facilitator keeps current; Activity, what the agents and the builder did. Bottom: the call.
// Preview puts the app, before and after a change, beside the conversation.
// NOTE: this is a template literal; a backslash here is an escape. Regexes below avoid them.
export function pageHtml() {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='14' fill='%231d4ed8'/%3E%3Cpath d='M12 16h26a6 6 0 0 1 6 6v12a6 6 0 0 1-6 6H24l-8 7v-7h-4a6 6 0 0 1-6-6V22a6 6 0 0 1 6-6z' fill='%23fff'/%3E%3Cpath d='M30 28h22a6 6 0 0 1 6 6v10a6 6 0 0 1-6 6h-2v6l-7-6H30a6 6 0 0 1-6-6V34a6 6 0 0 1 6-6z' fill='%237ea6f5' stroke='%231d4ed8' stroke-width='3'/%3E%3C/svg%3E">
<title>Co-work room</title>
<script src="https://cdnjs.cloudflare.com/ajax/libs/mermaid/11.4.1/mermaid.min.js"></script>
<style>
:root{--bg:#f7f8fa;--work:#fff;--fg:#171a21;--muted:#646b78;--line:#e4e6eb;--card:#fff;--agent:#eef0ff;--agentline:#a5b4fc;--sys:#f0f1f4;--excl:#fdf1c7;--info:#4f46e5;--link:#4f46e5;--bad:#b91c1c;--badbg:#fdecec;--ok:#15803d;--okbg:#edf7f0;--warn:#b45309;--warnbg:#fdf3e3;--hl:#fff7d6;--hlline:#e0b100;--purple:#6d28d9;--grip:#c3c7d0;--shadow:0 10px 30px rgba(0,0,0,.13)}
@media(prefers-color-scheme:dark){:root{--bg:#14161a;--work:#191c21;--fg:#eceef2;--muted:#9aa1ad;--line:#2e323a;--card:#1e2127;--agent:#22264a;--agentline:#5c66cf;--sys:#272b33;--excl:#3d3520;--info:#5b54e8;--link:#a5b4fc;--bad:#e5484d;--badbg:#3a1d1f;--ok:#2f9e5b;--okbg:#17301f;--warn:#d9822b;--warnbg:#3a2a12;--hl:#3b3413;--hlline:#b08a00;--grip:#4a4f5a;--shadow:0 10px 30px rgba(0,0,0,.5)}}
*{box-sizing:border-box}[hidden]{display:none!important}html,body{height:100%}
body{margin:0;background:var(--bg);color:var(--fg);font:15px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif;display:flex;flex-direction:column}
.meta,.muted{color:var(--muted)}.meta{font-size:13px}code,.mono{font-family:ui-monospace,monospace;font-size:12.5px}
.err{color:var(--bad)}.ok{color:var(--ok)}.sp{flex:1}
a{color:var(--link)}
/* buttons: one plain shape, and a few named ones */
button{font:inherit;font-size:14px;color:var(--fg);cursor:pointer;border:1px solid var(--line);background:var(--card);border-radius:8px;padding:5px 12px;white-space:nowrap}
button:hover{border-color:var(--grip)}button:disabled{opacity:.55;cursor:default}
button.primary{background:var(--info);border-color:var(--info);color:#fff;font-weight:600}
button.okb{background:var(--ok);border-color:var(--ok);color:#fff;font-weight:600}
button.danger{background:var(--bad);border-color:var(--bad);color:#fff;font-weight:600}
button.sm{padding:4px 10px;font-size:13.5px}
button.quiet{border-color:transparent;background:none;color:var(--muted)}button.quiet:hover{color:var(--fg);border-color:var(--line)}
button.link,a.link{border:0;background:none;padding:0;color:var(--link);font-weight:600;font-size:inherit;cursor:pointer;text-decoration:none;border-radius:0}button.link:hover,a.link:hover{text-decoration:underline}
.ic{display:inline-flex;align-items:center;justify-content:center;flex:none;line-height:1}.ic svg{width:16px;height:16px;stroke:currentColor;fill:none;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
.dot{display:inline-block;width:8px;height:8px;border-radius:50%;background:var(--ok);flex:none}.dot.off{background:var(--grip)}.dot.warn{background:var(--warn)}.dot.bad{background:var(--bad)}.dot.run{background:var(--info);animation:pulse 1.2s ease-in-out infinite}
@keyframes pulse{50%{opacity:.35}}@keyframes blink{0%,80%,100%{opacity:.25}40%{opacity:1}}
.badge{display:inline-block;padding:0 7px;border-radius:9px;font-size:11px;border:1px solid var(--line);color:var(--muted);margin-left:6px;vertical-align:middle;white-space:nowrap;font-weight:500}
.badge.warn{background:var(--warnbg);color:var(--warn);border-color:transparent}
.badge.k-decision{color:var(--ok);border-color:var(--ok)}.badge.k-question,.badge.k-clarify,.badge.k-nudge{color:var(--warn);border-color:var(--warn)}.badge.k-answer,.badge.k-fact{color:var(--link);border-color:var(--agentline)}.badge.k-suggestion{color:var(--purple);border-color:var(--purple)}
.flag{display:inline-flex;align-items:center;gap:4px;font-size:12px;font-weight:700;border-radius:6px;padding:1px 7px;background:var(--badbg);color:var(--bad)}.flag .ic svg{width:12px;height:12px}
.kindp{display:inline-flex;align-items:center;font-size:10.5px;font-weight:700;letter-spacing:.06em;border-radius:6px;padding:2px 7px;background:var(--sys);color:var(--muted)}

/* top bar */
header.top{display:flex;align-items:center;gap:14px;padding:10px 18px;border-bottom:1px solid var(--line);background:var(--card);min-width:0;position:relative;flex:none}
.title{min-width:0;flex:1}
.repo{font-size:12.5px;color:var(--muted);display:flex;align-items:center;gap:10px;min-width:0}.repo b{color:var(--fg);font-weight:600}
.goal{font-size:17px;font-weight:650;line-height:1.25;display:flex;align-items:center;gap:6px;min-width:0}.goal #goal{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}.goal .unset{color:var(--muted);font-weight:500}.goal button{font-weight:400}
.live{display:inline-flex;align-items:center;gap:5px;font-size:12px;color:var(--muted);white-space:nowrap}.live.pub{color:var(--warn)}.live .ic svg{width:12px;height:12px}
.phase:empty{display:none}.phase{font-size:12px;color:var(--muted);white-space:nowrap}.phase span{padding:1px 8px;border-radius:9px;background:var(--sys)}
.modes{display:inline-flex;border:1px solid var(--line);border-radius:8px;overflow:hidden;background:var(--sys);flex:none}
.modes button{border:0;background:none;padding:5px 12px;color:var(--muted);border-radius:0;font-size:15px}
.modes button.on{background:var(--card);color:var(--fg);font-weight:600;box-shadow:0 0 0 1px var(--line)}
.avs{display:flex;border:1px solid var(--line);background:var(--card);border-radius:8px;padding:3px 10px 3px 6px;align-items:center;gap:8px;flex:none;height:34px;font-size:15px}
.avs #avatars{display:flex}.avs .waiting{color:var(--warn);font-weight:600;display:inline-flex;align-items:center;gap:5px}
.av{width:24px;height:24px;border-radius:50%;display:inline-grid;place-items:center;font-size:10.5px;font-weight:700;color:#fff;margin-left:-6px;border:2px solid var(--card);flex:none;background:var(--muted)}
.av:first-child{margin-left:0}.av.off{opacity:.45}.av.agent{background:var(--info)}.av.agent.busy{animation:pulse 1.2s ease-in-out infinite}
.c0{background:#0e7490}.c1{background:#b45309}.c2{background:#6d28d9}.c3{background:#15803d}.c4{background:#be185d}.c5{background:#4338ca}.c6{background:#a16207}.c7{background:#0f766e}
.icon{width:34px;height:34px;display:inline-grid;place-items:center;flex:none;padding:0}
.pop{position:absolute;right:18px;top:calc(100% - 4px);z-index:30;background:var(--card);border:1px solid var(--line);border-radius:10px;box-shadow:var(--shadow);min-width:270px;padding:5px}
.pop.people{right:62px;padding:10px 12px;width:310px;max-height:70vh;overflow:auto}
.pop .item{display:flex;justify-content:space-between;align-items:center;gap:16px;width:100%;text-align:left;border:0;background:none;padding:7px 10px;border-radius:6px;font-size:15px}
.pop button.item:hover{background:var(--sys)}.pop .item .muted{font-size:13.5px}
.pop hr{border:0;border-top:1px solid var(--line);margin:4px 0}.pop .danger{color:var(--bad);background:none;font-weight:400}
#people{list-style:none;margin:0;padding:0}.person{display:flex;align-items:center;gap:9px;padding:4px 0}.person .av{margin:0;border:0}.person .ic{color:var(--muted)}
.knock{background:var(--warnbg);border-radius:8px;padding:9px 10px;margin-bottom:8px}.knock .who{font-weight:600}.knock .meta{margin:1px 0 7px}.knock button{margin-right:7px}
#alerts:empty{display:none}#alerts{padding:6px 18px 0;flex:none}
.alert{display:flex;gap:10px;align-items:center;border:1px solid var(--bad);background:var(--badbg);border-radius:8px;padding:6px 10px;margin-bottom:6px;font-size:13.5px}.alert.info{border-color:transparent;background:var(--warnbg)}.alert span{flex:1;min-width:0;overflow-wrap:anywhere}
.bar{padding:6px 18px;font-size:13px;border-bottom:1px solid var(--line);flex:none}#exclBar{background:var(--excl)}

/* the two columns */
main{flex:1;display:grid;min-height:0;grid-template-columns:minmax(0,1fr) 9px 37%}
.pane{min-height:0;min-width:0;display:flex;flex-direction:column;position:relative}
#side{background:var(--work)}
#split{order:2;cursor:col-resize;position:relative;background:var(--line);width:1px;justify-self:center}
#split::before{content:"";position:absolute;top:0;bottom:0;left:-4px;right:-4px}
#split::after{content:"";position:absolute;top:50%;left:-2px;width:5px;height:34px;margin-top:-17px;border-radius:3px;background:var(--grip);opacity:0;transition:opacity .15s}
#split:hover::after,body.dragging #split::after{opacity:1}
body.dragging{cursor:col-resize;user-select:none}body.dragging iframe{pointer-events:none}
body[data-mode=discussion] #chat{order:1}body[data-mode=discussion] #side{order:3}body[data-mode=discussion] #preview{display:none}
body[data-mode=preview] #side{display:none}body[data-mode=preview] #preview{order:1}body[data-mode=preview] #chat{order:3}

/* conversation */
#cams:empty{display:none}#cams{display:flex;align-items:flex-start;gap:8px;padding:8px 20px;overflow-x:auto;flex:none;border-bottom:1px solid var(--line);background:var(--card)}
.cam{position:relative;flex:none;width:176px;aspect-ratio:16/9;border-radius:8px;overflow:hidden;background:#111;border:1px solid var(--line);cursor:zoom-in}.cam.big{width:min(100%,360px);cursor:zoom-out}.cam:focus-visible{outline:2px solid var(--info);outline-offset:1px}.cam video{display:block;width:100%;height:100%;object-fit:cover}.cam.mine video{transform:scaleX(-1)}.cam .nm{position:absolute;left:6px;bottom:6px;max-width:calc(100% - 12px);padding:1px 7px;border-radius:6px;background:rgba(0,0,0,.65);color:#fff;font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#log{overflow:auto;min-height:0;flex:1;padding:18px 28px 8px}
#log>*{max-width:960px}
.msg{display:grid;grid-template-columns:30px minmax(0,1fr);gap:10px;margin:0 -8px 6px;padding:5px 8px;border-radius:9px}
.msg.hl,details.quiet.hl{background:var(--hl);box-shadow:inset 3px 0 0 var(--hlline)}
.msg>.av{margin:2px 0 0;border:0;width:30px;height:30px;font-size:12px}
.msg .who{display:flex;align-items:baseline;gap:6px;flex-wrap:wrap}.msg .who b{font-weight:600}.msg .at{color:var(--muted);font-size:12px}.msg .who .badge{margin-left:0}
.msg .txt{white-space:pre-wrap;overflow-wrap:anywhere;margin-top:1px}
.msg.agent .body{background:var(--agent);border-left:3px solid var(--agentline);border-radius:0 8px 8px 0;padding:6px 10px}.msg.agent.hl .body{background:none}
.msg.excluded .body{background:var(--excl);border-radius:8px;padding:6px 10px}
.msg .go{margin-top:3px;display:flex;gap:6px;flex-wrap:wrap;align-items:center}.msg .go i{font-style:normal;color:var(--muted)}
.msg .concl{font-weight:600}.msg .why{margin-top:4px}.msg details{margin-top:6px}.msg summary{cursor:pointer;color:var(--muted);font-size:13px}.msg .detail{white-space:pre-wrap;margin-top:4px;font-size:14px}.msg .src{margin-top:6px}
.msg .orig{font-size:12px;color:var(--muted);margin-top:2px}.msg .fix{margin-left:6px;padding:1px 7px;font-size:12px}
.msg .asgbtn{margin-left:auto;font-size:12px;padding:0 7px;opacity:0;color:var(--muted)}.msg:hover .asgbtn,.msg .asgbtn:focus{opacity:1}
.src code,.links code{background:var(--bg);padding:1px 6px;border-radius:4px;margin:0 6px 4px 0;display:inline-block;cursor:pointer;border:1px solid var(--line)}.src code:hover,.links code:hover{border-color:var(--info);color:var(--link)}
.file{display:inline-flex;align-items:center;gap:8px;padding:6px 10px;border:1px solid var(--line);border-radius:8px;background:var(--card);margin-top:4px;color:var(--fg);text-decoration:none}.file img{max-width:360px;max-height:240px;display:block;border-radius:4px}
details.quiet{margin:0 -8px 6px 32px;padding:3px 8px;font-size:13px;color:var(--muted);border-radius:9px}
details.quiet summary{cursor:pointer;list-style:none;display:inline-flex;gap:6px;align-items:center}details.quiet summary::-webkit-details-marker{display:none}
details.quiet summary::after{content:"show";color:var(--link)}details.quiet[open] summary::after{content:"hide"}
details.quiet ol{margin:6px 0 0;padding-left:18px}details.quiet li{overflow-wrap:anywhere}
.typing{display:flex;align-items:center;gap:8px;margin:0 0 6px 32px;color:var(--muted);font-size:13px}.typing .av{display:none}
.typing i{display:inline-block;width:5px;height:5px;border-radius:50%;background:var(--agentline);animation:blink 1.2s infinite}.typing i:nth-child(2){animation-delay:.2s}.typing i:nth-child(3){animation-delay:.4s}
.conv.drop{outline:3px dashed var(--info);outline-offset:-6px}.conv.drop::after{content:"Drop to share with the room";position:absolute;left:0;right:0;top:40%;text-align:center;font-size:18px;color:var(--link)}
#proposal{display:none;align-items:center;gap:8px;padding:6px 16px;border-top:1px solid var(--line);background:var(--warnbg);font-size:13px}#proposal .t{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#proposal .badge{margin:0}
#interim{font-size:13px;color:var(--muted);font-style:italic;padding:0 28px 2px;min-height:0}#interim:empty{display:none}
.compose{padding:8px 20px 14px;position:relative;margin:0}
.compose .cbox{max-width:968px;border:1px solid var(--line);border-radius:12px;padding:8px 8px 6px 12px;background:var(--card);box-shadow:0 1px 2px rgba(0,0,0,.04)}
.compose .cbox:focus-within{border-color:var(--info)}
.compose textarea{display:block;width:100%;border:0;background:none;resize:none;font:inherit;color:inherit;outline:none;height:44px;min-height:44px;max-height:40vh;padding:2px 0}
.compose textarea::placeholder{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.crow{display:flex;align-items:center;gap:2px;margin-left:-6px}
.tool{border:0;background:none;color:var(--muted);width:30px;height:30px;border-radius:7px;display:grid;place-items:center;font-weight:600;font-size:16px;padding:0;cursor:pointer}
.tool:hover{background:var(--sys);color:var(--fg)}.tool.on{background:var(--warnbg);color:var(--warn)}
.askmenu{position:relative}.askmenu summary{list-style:none}.askmenu summary::-webkit-details-marker{display:none}.askmenu[open] summary{background:var(--sys);color:var(--fg)}
.actions{position:absolute;left:0;bottom:calc(100% + 6px);z-index:7;display:flex;flex-direction:column;gap:1px;min-width:230px;padding:5px;background:var(--card);border:1px solid var(--line);border-radius:10px;box-shadow:var(--shadow)}
.actions button{border:0;text-align:left;background:none;padding:6px 10px;border-radius:6px}.actions button:hover{background:var(--sys)}
.mention{position:absolute;bottom:100%;left:20px;margin-bottom:-4px;background:var(--card);border:1px solid var(--line);border-radius:8px;box-shadow:var(--shadow);min-width:220px;max-height:200px;overflow-y:auto;z-index:8}
.mention div{padding:6px 10px;cursor:pointer}.mention div.sel{background:var(--sys)}.mention .k{color:var(--muted);font-size:12px;margin-left:6px}
#uploads{font-size:12px;color:var(--muted);padding:0 28px 6px}
body[data-mode=preview] #log{padding:12px 16px 6px}body[data-mode=preview] .compose{padding:6px 12px 10px}

/* the panel beside the conversation */
#screens{display:none;flex-direction:column;gap:6px;padding:8px 16px;background:var(--bg);border-bottom:1px solid var(--line);flex:none}#screens.on{display:flex}
#screens .own video{width:auto;max-height:90px}#screens .out video{display:none}
#screens video{width:100%;max-height:40vh;object-fit:contain;background:#000;border-radius:8px;border:1px solid var(--line);cursor:zoom-in}
#screens .who{font-size:12px;color:var(--muted);display:flex;align-items:center;gap:8px}#screens .who button{padding:2px 8px;font-size:12px}
#screens div:fullscreen{background:#000;display:flex;flex-direction:column}#screens div:fullscreen video{flex:1;max-height:none;border:0;border-radius:0;cursor:zoom-out}#screens div:fullscreen .who{color:#ddd;padding:6px 10px}
.tabs{display:flex;gap:2px;padding:8px 16px 0;border-bottom:1px solid var(--line);background:var(--card);flex:none}
.tabs button{border:0;background:none;padding:7px 10px 9px;color:var(--muted);border-bottom:2px solid transparent;margin-bottom:-1px;border-radius:0;font-size:15px}
.tabs button.on{color:var(--fg);font-weight:600;border-bottom-color:var(--fg)}
.count{font-size:11px;background:var(--sys);border-radius:9px;padding:1px 6px;margin-left:5px;font-weight:600}.count.warn{background:var(--warnbg);color:var(--warn)}
.surface{overflow:auto;min-height:0;flex:1}
.panel{padding:16px}
.grp,.sub{font-size:11px;letter-spacing:.07em;text-transform:uppercase;color:var(--muted);font-weight:700;margin:20px 2px 8px;display:flex;align-items:center;gap:7px}
.grp:first-child,.panel>.sub:first-child{margin-top:0}
.dc{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:13px 15px;margin-bottom:10px;cursor:pointer;transition:box-shadow .15s}
.dc:hover{border-color:var(--grip)}
.dc.attn{border-left:3px solid var(--warn)}.dc.done{border-left:3px solid var(--ok)}.dc.run{border-left:3px solid var(--info)}.dc.fail{border-left:3px solid var(--bad)}.dc.aside{opacity:.7}
.dc.sel{box-shadow:0 0 0 2px var(--hlline);border-color:transparent}
.flash{animation:flash 1.4s ease-out}
@keyframes flash{0%{box-shadow:0 0 0 3px var(--agentline)}100%{box-shadow:0 0 0 3px transparent}}
.dc .label{font-size:12px;font-weight:700;display:flex;align-items:center;gap:6px;margin-bottom:5px}
.label.warn{color:var(--warn)}.label.ok{color:var(--ok)}.label.bad{color:var(--bad)}
.dc h3{margin:0;font-size:15.5px;line-height:1.3;font-weight:600;display:flex;gap:7px}
.dc h3 .n{color:var(--muted);font-weight:500;white-space:nowrap}.dc h3 .n small{font-size:11px}
.dc h3 .t{display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;min-width:0;overflow-wrap:anywhere}
.dc .what{margin:5px 0 0;color:var(--muted)}
.dc .state{margin:7px 0 0;font-size:14px;display:flex;align-items:center;gap:7px;color:var(--muted);flex-wrap:wrap}
.flags{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-top:6px}.flags:empty{display:none}
ul.proof{margin:7px 0 0;padding:0;list-style:none;font-size:14px}ul.proof li{display:flex;gap:7px;align-items:baseline;padding:1px 0}ul.proof .ic{color:var(--ok);position:relative;top:3px}ul.proof li.warn{color:var(--warn)}ul.proof li.warn .ic{color:var(--warn)}ul.proof li.bad,ul.proof li.bad .ic{color:var(--bad)}
.acts{display:flex;gap:7px;margin-top:11px;align-items:center;flex-wrap:wrap}.acts .end{margin-left:auto}.acts button.quiet{padding-left:4px;padding-right:4px}
.empty{color:var(--muted);font-size:14px;padding:2px;margin:0}
.conf{display:inline-flex;align-items:flex-end;gap:2px;height:13px}.conf i{width:4px;border-radius:1px;background:var(--line)}.conf i:nth-child(1){height:5px}.conf i:nth-child(2){height:9px}.conf i:nth-child(3){height:13px}
.conf.low i:nth-child(1){background:var(--muted)}.conf.medium i:nth-child(-n+2){background:var(--warn)}.conf.high i{background:var(--ok)}.confl{font-size:12px;color:var(--muted)}
.box,.card{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:12px 14px;margin-bottom:10px}
.box h4{margin:0 0 4px;font-size:15px;display:flex;align-items:center;gap:8px}.box h4>span:first-child{min-width:0}.box h4 button,.box h4 .meta{flex:none;white-space:nowrap}.box .over{font-size:10.5px;text-transform:uppercase;letter-spacing:.07em;color:var(--muted);font-weight:700;margin-bottom:2px}.box h4 .kind{font-size:10.5px;text-transform:uppercase;letter-spacing:.07em;color:var(--muted);font-weight:700}.box h4 .meta{font-weight:400}
.box ul{margin:4px 0 0;padding-left:18px}.box .body{font-size:14.5px;overflow-wrap:anywhere}
.box .seck{font-size:11px;letter-spacing:.07em;text-transform:uppercase;color:var(--muted);font-weight:700;margin:10px 0 2px}.box .seck.ok{color:var(--ok)}
.box .diagram{overflow-x:auto;background:var(--bg);border-radius:8px;padding:6px}.box .diagram svg{max-width:100%;height:auto}
.box .links{margin-top:6px;font-size:12px}
.qrow{display:flex;gap:10px;align-items:baseline;padding:3px 0}.qrow span{flex:1;min-width:0}
.asg{padding:8px 0;border-top:1px solid var(--line)}.asg:first-of-type{border-top:0;padding-top:2px}.asg .top{display:flex;gap:8px;align-items:center;flex-wrap:wrap;font-size:13.5px}.asg .t{font-size:13px;color:var(--muted);margin:2px 0}.asg .res{font-size:14px;margin:4px 0 2px}.asg ul{margin:2px 0 4px;padding-left:18px;font-size:14px}.asg summary{cursor:pointer}.asg .lbl{font-size:13px;color:var(--link);font-weight:600}.asg .state{font-weight:700}.asg.a-done .state{color:var(--ok)}.asg.a-failed .state{color:var(--bad)}.asg.a-running .state{color:var(--link)}.asg a{cursor:pointer;text-decoration:none}
.agents{display:flex;gap:6px 14px;flex-wrap:wrap;font-size:14px}.agents span.ag{display:inline-flex;align-items:center;gap:6px;white-space:nowrap}
.log{list-style:none;margin:0;padding:0;font-size:13px}.box ul.log{padding:0}
.log li{display:grid;grid-template-columns:62px minmax(0,1fr);gap:8px;padding:5px 0;border-top:1px solid var(--line)}.log li:first-child{border-top:0}.log time{color:var(--muted)}.log span{overflow-wrap:anywhere}
.meter{height:6px;border-radius:3px;background:var(--sys);overflow:hidden;margin-top:6px}.meter i{display:block;height:100%;background:var(--fg)}
.wk{position:relative;overflow:hidden}.wk .hd{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.wk .hd b{font-size:14.5px}.wk .wstate{font-size:12px;font-weight:700;color:var(--muted)}.wk.w-running .wstate{color:var(--link)}.wk.w-completed .wstate,.wk.w-simulated .wstate{color:var(--ok)}.wk.w-failed .wstate,.wk.w-cancelled .wstate{color:var(--bad)}
.wk .body{font-size:14px;color:var(--muted);margin-top:2px}.wk .steps,.live .steps{margin-top:8px;font-family:ui-monospace,monospace;font-size:12px;white-space:pre-wrap;overflow-wrap:anywhere;background:var(--bg);border-radius:8px;padding:7px 10px;color:var(--muted)}
.wk details .body{white-space:normal;color:var(--fg)}.wkwhy{font-size:13px;color:var(--bad);margin-top:6px;white-space:pre-wrap;overflow-wrap:anywhere}

/* details of one decision */
.scrim{position:fixed;inset:0;background:rgba(23,26,33,.3);z-index:40}
.dd{position:fixed;top:0;right:0;bottom:0;width:min(520px,100vw);background:var(--bg);z-index:41;box-shadow:-12px 0 40px rgba(0,0,0,.16);display:flex;flex-direction:column}
.dd header{padding:14px 16px 12px;background:var(--card);border-bottom:1px solid var(--line);display:flex;gap:10px;align-items:flex-start}
.dd header h2{margin:0;font-size:17px;line-height:1.3;flex:1;font-weight:650;overflow-wrap:anywhere}
.dd .panel{overflow:auto;flex:1}
.rail{display:grid;grid-template-columns:repeat(5,1fr);margin:2px 0 4px;text-align:center;font-size:12px;color:var(--muted)}
.rail div{position:relative;padding-top:16px}
.rail div::before{content:"";position:absolute;top:4px;left:50%;width:9px;height:9px;margin-left:-5px;border-radius:50%;background:var(--card);border:2px solid var(--grip);z-index:1}
.rail div::after{content:"";position:absolute;top:8px;left:-50%;width:100%;height:2px;background:var(--line)}
.rail div:first-child::after{display:none}
.rail div.past::before{background:var(--fg);border-color:var(--fg)}.rail div.past::after,.rail div.at::after{background:var(--fg)}
.rail div.at{color:var(--fg);font-weight:700}.rail div.at::before{background:var(--fg);border-color:var(--fg);box-shadow:0 0 0 3px var(--line)}
.sec{font-size:11px;letter-spacing:.07em;text-transform:uppercase;color:var(--muted);font-weight:700;margin:18px 0 6px}
.dd p{margin:0}.dd ul.plain{margin:0;padding-left:18px}
.quote{border-left:2px solid var(--line);padding:1px 0 1px 10px;margin:0 0 6px!important;cursor:pointer;display:block;color:inherit;text-decoration:none}.quote:hover{border-left-color:var(--info)}
.risk{border-color:var(--warn);background:var(--warnbg)}
.ver{font-size:14px}.ver .vh{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.ver .vh b{font-size:15px}.ver.v-verified .vh b,.ver.v-verified .vh .ic{color:var(--ok)}.ver.v-passed .vh b,.ver.v-passed .vh .ic{color:var(--warn)}.ver.v-failed .vh b,.ver.v-failed .vh .ic{color:var(--bad)}.ver .vh button{margin-left:auto}
.ver ul{list-style:none;margin:6px 0 0;padding:0}.ver li{display:flex;align-items:baseline;gap:6px;flex-wrap:wrap;padding:3px 0}.ver li>span{min-width:0;overflow-wrap:anywhere}.ver li>.ic{align-self:center}.ver li.warn{color:var(--warn)}.ver li.bad{color:var(--bad)}
.ver em{font-style:normal;font-size:12px;display:inline-flex;align-items:center;gap:3px;border-radius:5px;padding:1px 6px;white-space:nowrap}.ver em .ic svg{width:11px;height:11px}.ver em.was{color:var(--bad);background:var(--badbg)}.ver em.is{color:var(--ok);background:var(--okbg)}
.runhd{color:var(--link)}.runbad{color:var(--bad);font-weight:600}
.kv{display:grid;grid-template-columns:auto 1fr;gap:3px 12px;margin:0;font-size:14px}.kv dt{color:var(--muted)}.kv dd{margin:0;min-width:0;overflow-wrap:anywhere}
.live .lh{display:flex;align-items:center;gap:10px}.live .lh b{color:var(--link)}.live .lh button{margin-left:auto}

/* the app being discussed */
.pvbar{display:flex;align-items:center;gap:10px;padding:8px 16px;border-bottom:1px solid var(--line);background:var(--card);flex:none;min-width:0}.pvbar>b{white-space:nowrap}.pvbar .muted{min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:14px}
.pvwrap{flex:1;min-height:0;padding:16px;display:grid;gap:14px;grid-template-columns:minmax(0,1fr);grid-auto-rows:minmax(0,1fr)}
.pvwrap.two{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}
.app{background:#fff;border:1px solid var(--line);border-radius:10px;overflow:hidden;display:flex;flex-direction:column;min-height:0}
.app .cap{font-size:11px;letter-spacing:.07em;text-transform:uppercase;font-weight:700;color:var(--muted);padding:6px 12px;background:var(--sys);border-bottom:1px solid var(--line);display:flex;gap:10px;align-items:center}.app .cap a{margin-left:auto;text-transform:none;letter-spacing:0;font-weight:500;font-size:12px}
.app iframe{flex:1;width:100%;border:0;background:#fff;min-height:0}
.pvnote{align-self:start;justify-self:start;max-width:520px}

/* the call */
.meet{display:flex;justify-content:center;align-items:center;gap:8px;padding:8px 16px;border-top:1px solid var(--line);background:var(--card);position:relative;flex:none}
.mb{height:36px;padding:0 12px;display:inline-flex;align-items:center;gap:7px;border-radius:9px;font-size:15px}.mb .ic{margin:0}
.mb.on{background:var(--fg);border-color:var(--fg);color:var(--card)}
.mb.leave{color:var(--bad)}
.mb.caret{padding:0 7px;margin-left:-9px;border-radius:0 9px 9px 0}.mb.join{border-radius:9px 0 0 9px}
.rec{position:absolute;left:18px;font-size:12.5px;color:var(--warn);display:flex;align-items:center;gap:6px}
#mediaNote{position:absolute;right:18px;font-size:12px;color:var(--muted);max-width:30%;text-align:right}
.micmenu{position:absolute;bottom:50px;left:50%;transform:translateX(-170px);background:var(--card);border:1px solid var(--line);border-radius:10px;box-shadow:var(--shadow);padding:10px 12px;width:300px;z-index:30;font-size:13.5px}
.micmenu label{display:flex;gap:8px;align-items:flex-start;cursor:pointer}

/* the door, the side drawers and the dialogs */
#gate{position:fixed;inset:0;background:var(--bg);display:flex;align-items:center;justify-content:center;z-index:60}#gate .card{width:380px;max-width:calc(100% - 24px);padding:18px 20px}
#gate h1{font-size:20px;margin:0 0 4px}#gate p{margin:0 0 10px}#gate p.small{font-size:12px;margin:12px 0 0}
#gate input{width:100%;padding:8px;margin:8px 0 12px;border:1px solid var(--line);border-radius:8px;background:var(--bg);color:var(--fg);font:inherit}
.drawer{position:fixed;top:0;right:0;bottom:0;width:400px;max-width:100%;background:var(--card);border-left:1px solid var(--line);box-shadow:-12px 0 40px rgba(0,0,0,.16);padding:14px 16px;overflow-y:auto;z-index:42;font-size:14px}
.drawer h3{margin:0 0 10px;font-size:17px;display:flex;align-items:center;gap:8px}.drawer .close{margin-left:auto}
.drawer ul{list-style:none;margin:0;padding:0}.drawer ul>li{padding:4px 0;display:flex;align-items:center;gap:8px}
.drawer .sub{margin:16px 0 6px}
.drawer li.agent{display:block;padding:8px 0;border-top:1px solid var(--line)}.drawer li.agent .top{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.drawer li.agent .av{margin:0;border:0}.drawer li.agent .badge{margin-left:0}.drawer li.agent .desc{margin:4px 0 0 32px;font-size:13px;color:var(--muted);line-height:1.4}.drawer li.agent .desc code{display:block;margin:2px 0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.drawer li.agent .desc button{margin-top:4px}
#byoa ol li{display:list-item;padding:2px 0;line-height:1.45}#byoa code{background:var(--bg);padding:0 4px;border-radius:3px}
.row{display:flex;gap:6px;margin-bottom:6px;align-items:center}.row input,.row select{flex:1;padding:7px 8px;border:1px solid var(--line);border-radius:8px;background:var(--bg);color:var(--fg);font:inherit;font-size:13.5px;min-width:0}
.drawer.how{width:430px}.how p{margin:0 0 10px}.how ol{list-style:none;margin:0;padding:0}.how ol li{position:relative;padding:0 0 7px 22px;display:grid;grid-template-columns:94px 1fr;align-items:baseline;gap:0}.how ol li::before{content:"";position:absolute;left:2px;top:5px;width:10px;height:10px;border-radius:50%;background:var(--fg)}.how ol li:not(:last-child)::after{content:"";position:absolute;left:6px;top:15px;bottom:-5px;width:2px;background:var(--line)}.how ol li span{color:var(--muted);font-size:13px}
.how .rule{margin:8px 0 4px;padding:10px 12px;border-radius:8px;background:var(--agent);font-size:15px;font-weight:600;line-height:1.45}.how ul.plain li{display:list-item;list-style:disc;margin-left:18px;padding:2px 0}
#viewer{position:fixed;inset:5% 5%;background:var(--card);border:1px solid var(--line);border-radius:10px;z-index:55;display:flex;flex-direction:column;box-shadow:0 10px 40px rgba(0,0,0,.3)}#viewer .hd{display:flex;gap:10px;align-items:center;padding:10px 14px;border-bottom:1px solid var(--line)}#viewer pre{flex:1;overflow:auto;margin:0;padding:12px 14px;font-size:12.5px;line-height:1.45}#viewer .hl{background:var(--hl)}
.snapdlg{position:fixed;inset:0;z-index:58;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;padding:16px}.snapdlg .dbox{background:var(--card);color:var(--fg);border:1px solid var(--line);border-radius:12px;padding:14px;display:flex;flex-direction:column;gap:8px;width:min(720px,100%);max-height:100%;overflow:auto}.snapdlg img{max-width:100%;max-height:50vh;object-fit:contain;border:1px solid var(--line);border-radius:8px;background:#000}.snapdlg textarea{min-height:64px;font:inherit;padding:8px;border-radius:8px;border:1px solid var(--line);background:var(--bg);color:var(--fg)}.snapdlg .row{margin:0}.snapdlg select{font:inherit;padding:7px 8px;border-radius:8px;border:1px solid var(--line);background:var(--bg);color:var(--fg)}
.closedlg label{display:flex;gap:8px;align-items:flex-start;margin:6px 0;font-size:14px}.closedlg label small{display:block;color:var(--muted);font-size:12px}.closedlg label.off{opacity:.5}.closedlg .cgrp{font-size:11px;text-transform:uppercase;letter-spacing:.07em;color:var(--muted);font-weight:700;margin-top:10px}
.rv{border-top:1px solid var(--line);padding:8px 0}.rv label{margin-right:12px}

@media(prefers-reduced-motion:reduce){.flash,.dot.run,.av.agent.busy,.typing i{animation:none!important}}
@media(max-width:900px){
  main{grid-template-columns:minmax(0,1fr)!important;grid-auto-rows:minmax(340px,auto);overflow:auto}
  #split{display:none}#side,#chat{border-top:1px solid var(--line)}
  .goal{font-size:15px}.live span,.rec span,.repo .pre,.avs .names,#mediaNote{display:none}
  header.top{gap:8px;padding:8px 12px;flex-wrap:wrap}.title{flex:1 0 100%}.modes{margin-right:auto}
  .pop,.pop.people{right:12px}
  .pvwrap.two{grid-template-columns:minmax(0,1fr)}.pvwrap{grid-auto-rows:420px;flex:none}.pvbar{flex-wrap:wrap}
  .mb span.t{display:none}
  #log{padding:12px 16px 6px}.compose{padding:6px 12px 10px}
  #proposal{display:flex;flex-wrap:wrap}#proposal .t{flex:1 0 100%;order:-1;white-space:normal;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
}
</style></head><body data-mode="discussion">
<div id="gate"><div class="card"><h1>co-room</h1><p>People agree on a change to an app. An agent builds it, and tests show whether it works.</p><div id="gateMsg" class="meta"></div><div id="gateForm"><input id="name" placeholder="your display name" maxlength="40"><button class="primary" id="joinBtn">Ask to enter</button><p class="meta small">Your name and messages are stored on the host&#39;s computer and read by the AI agents in the room.</p></div><div id="waiting" hidden><div style="margin:10px 0">Waiting for the host to let you in…</div><button id="cancelWait" class="sm">cancel</button></div><div id="leftBox" hidden><div style="margin:10px 0">You left the room. It goes on without you.</div><button id="rejoin" class="primary">Come back</button></div> <span id="gateErr" class="err"></span></div></div>
<header class="top">
  <div class="title">
    <div class="repo"><span id="repoBadge" title=""></span><span class="live" id="live"><i class="dot off"></i><span>Connecting</span></span><span class="live pub" id="pub" hidden></span><span class="phase" id="phase"></span></div>
    <div class="goal"><span id="goal"></span><button id="goalBtn" class="sm quiet" hidden>edit</button></div>
  </div>
  <span class="modes" id="modes"><button data-mode="discussion" class="on">Discussion</button><button data-mode="preview">Preview</button></span>
  <button class="avs" id="peopleBtn" title="People in the room"><span id="avatars"></span><span class="names" id="me"></span><span id="waitCount" class="waiting" hidden></span></button>
  <button class="icon" id="menuBtn" title="Room menu" aria-label="Room menu" data-ic="dots"></button>
  <div class="pop people" id="peoplePop" hidden>
    <div id="lobby"></div>
    <ul id="people"></ul>
    <hr><button class="sm" id="inviteOpen">Invite people</button>
  </div>
  <div class="pop" id="menu" hidden>
    <button class="item" id="agentsBtn">Agents<span class="muted" id="agentsNote"></span></button>
    <button class="item" id="guestsBtn" hidden><span id="guestsLbl">Open to guests</span><span class="muted" id="access" title="">local only</span></button>
    <div class="item" id="spendRow" hidden>Spend<span class="muted" id="spend"></span></div>
    <hr>
    <button class="item" id="howBtn">How this works</button>
    <button class="item" id="sessionBtn">Session record</button>
    <hr id="closeSep" hidden>
    <button class="item danger" id="closeTop" hidden title="Close this room for everyone">Close room for everyone</button>
  </div>
</header>
<div id="alerts" role="status"></div>
<div id="exclBar" class="bar" hidden>Messages are excluded from AI context until someone writes <code>include</code>.</div>
<main id="main">
  <section class="pane" id="preview">
    <div class="pvbar"><b id="pvName"></b><span class="muted" id="pvNote"></span><span class="sp"></span><span class="modes" id="pvSeg"><button data-pv="original">Original</button><button data-pv="updated" class="on">Updated</button><button data-pv="compare">Compare</button></span></div>
    <div class="pvwrap" id="pvWrap"></div>
  </section>
  <section class="pane conv" id="chat">
    <div id="cams"></div>
    <div id="log"></div>
    <div id="proposal" hidden></div>
    <div id="interim"></div>
    <form id="composer" class="compose"><div id="mention" class="mention" hidden></div><div class="cbox">
      <textarea id="text" rows="2" placeholder="Write to the room. @facilitator asks the agent." title="Enter sends, Shift+Enter starts a new line. @ lists people. Drop files anywhere here."></textarea><input id="fileInput" type="file" multiple hidden>
      <div class="crow">
        <details class="askmenu" id="askMenu"><summary class="tool" title="Ask the facilitator" aria-label="Ask the facilitator">@</summary><div class="actions" id="actions">
          <button type="button" data-t="@facilitator ">Ask the facilitator</button>
          <button type="button" data-t="@facilitator explain this: ">Explain this</button>
          <button type="button" data-t="@facilitator show an example of ">Show an example</button>
          <button type="button" data-t="@facilitator compare the approaches on the table, with the trade-offs">Compare approaches</button>
          <button type="button" data-t="@facilitator summarize what we have agreed so far and what is still open">Summarize agreement</button>
          <button type="button" data-t="@facilitator what do you think we should do, and why?">What do you think</button>
        </div></details>
        <button class="tool" id="clip" type="button" title="Share a file" aria-label="Share a file" data-ic="clip"></button>
        <button class="tool" id="dictate" type="button" title="Dictate into this message" aria-label="Dictate into this message" data-ic="mic"></button>
        <span class="sp"></span>
        <button class="primary sm" type="submit" id="send">Send</button>
      </div>
    </div></form><div id="uploads" hidden></div>
  </section>
  <div id="split" title="Drag to resize"></div>
  <section class="pane" id="side">
    <div id="screens"></div>
    <div class="tabs" id="tabs"></div>
    <div class="surface" id="surface">
      <div class="panel" data-panel="decisions">
        <div id="review" class="box risk" hidden></div>
        <div id="decisions"></div>
      </div>
      <div class="panel" data-panel="context" hidden>
        <div id="now" class="box"></div>
        <div id="questions" class="box" hidden></div>
        <div id="assignments" class="box" hidden></div>
        <div id="board"></div>
      </div>
      <div class="panel" data-panel="activity" hidden>
        <div class="box" id="story"><div id="agentStatus" class="agents"></div></div>
        <div class="box"><h4>What the room did</h4><ul class="log" id="roomLog"></ul></div>
        <div id="work" hidden></div>
        <div class="box" id="spendBox" hidden></div>
      </div>
    </div>
  </section>
</main>
<div class="meet" id="media">
  <span class="rec" id="rec" hidden><i class="dot warn"></i><span>Your speech is being written into the conversation</span></span>
  <button class="mb join" id="voiceBtn" title="send your microphone to the others, peer to peer" data-ic="mic"><span class="t">Mic</span></button>
  <button class="mb caret" id="micCaret" title="Microphone options" aria-label="Microphone options" data-ic="down"></button>
  <button class="mb" id="camBtn" title="camera and microphone, straight to the others in the room; nothing is recorded" data-ic="video"><span class="t">Camera</span></button>
  <button class="mb" id="screenBtn" title="show your screen to the others" data-ic="screen"><span class="t">Share screen</span></button>
  <button class="mb leave" id="leaveBtn" title="leave the room; it stays open for the others" data-ic="leave"><span class="t">Leave</span></button>
  <span id="mediaNote"></span>
  <div class="micmenu" id="micMenu" hidden>
    <label><input type="checkbox" id="transcribe"><span><b>Transcribe to conversation</b><br><span class="muted">What you say is written into the room as messages, so the facilitator and the record include it.</span></span></label>
  </div>
</div>
<div id="drawerHost"></div>
<div id="viewer" hidden><div class="hd"><code id="viewerPath"></code><span class="sp" style="flex:1"></span><button class="sm" id="viewerAsk">Ask the facilitator about this</button><button class="sm" id="viewerClose">close</button></div><pre id="viewerBody"></pre></div>
<div id="peopleDrawer" class="drawer" hidden>
  <h3>People &amp; invites <button class="sm close" data-close="peopleDrawer">close</button></h3>
  <div id="hostInvite" hidden>
    <div class="row"><input id="inviteEmail" type="email" placeholder="invite by email: name@company.com"><button id="inviteBtn" class="primary">Invite</button></div>
    <div class="row"><input id="joinLink" readonly title="shared join link; anyone who opens it still needs your approval"><button id="copyLink">copy link</button></div>
    <div id="inviteNote" class="meta"></div>
  </div>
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
// What this person is looking at: the layout, the tab, the decision opened or traced, and which app is shown.
let mode = 'discussion', tab = 'decisions', detailId = null, focusId = null, pvView = 'updated', pvPick = null, pvSig = '', left = false, waitingN = 0, dictating = false, drec = null, dbase = '', layoutCols = () => {};
const roomLog = [];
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
function renderConn() {
  const s = closed ? ['off', 'Closed'] : lostAt ? ['warn', 'Reconnecting'] : ws && ws.readyState === 1 ? ['', 'Live'] : ['off', 'Connecting'];
  $('#live').innerHTML = '<i class="dot ' + s[0] + '"></i><span>' + s[1] + '</span>';
}
function renderAlerts() {
  renderConn();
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
  $('#spendRow').hidden = !spend; $('#spendBox').hidden = !spend; if (!spend) return;
  const t = '$' + spend.usd.toFixed(2) + ' of $' + spend.capUsd.toFixed(2);
  $('#spend').textContent = t;
  $('#spendRow').title = 'What the model calls in this room have cost so far, and the limit the server enforces';
  $('#spendBox').innerHTML = '<h4>Spend</h4><span>' + t + '</span><div class="meter"><i style="width:' + Math.min(100, spend.capUsd ? spend.usd / spend.capUsd * 100 : 0) + '%"></i></div>';
  renderAlerts();
}
async function openGuests(open) { const b = $('#guestsBtn'); b.disabled = true; try { await post0('/api/tunnel', { open }); } finally { b.disabled = false; } }
// The guest link belongs to the server, not to one room, so its address has no room path in front.
async function post0(path, body) {
  const r = await fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(Object.assign({ token }, body)) });
  if (!r.ok) { const j = await r.json(); if (j.error === 'owner only') oops('Only the person running the app, on that machine, can open it to guests.'); else if (!guests || guests.error !== j.error) oops(j.error); }
}
function renderGuests() {
  const st = guests ? guests.status : 'closed';
  $('#access').textContent = st === 'open' ? 'public · host approves entry' : st === 'down' ? 'guest link down' : st === 'opening' ? 'opening…' : 'local only';
  const tip = st === 'open' ? 'Reachable from the internet at ' + guests.url + '. Only people the host lets in can enter.' : 'Reachable on this machine only. Open to guests to get a public address.';
  const gb = $('#guestsBtn'); gb.hidden = !(me && me.isHost && guests) || closed; gb.disabled = st === 'opening'; gb.title = tip;
  $('#guestsLbl').textContent = st === 'open' || st === 'down' ? 'Close to guests' : 'Open to guests';
  gb.onclick = () => openGuests(!(st === 'open' || st === 'down'));
  // Anyone in the room can see that it is reachable from outside, without opening the menu.
  const pub = $('#pub'); pub.hidden = st !== 'open'; pub.innerHTML = icon('lock') + '<span>open to guests</span>'; pub.title = tip;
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
    $('#hostTools').hidden = !me.isHost; $('#closeTop').hidden = $('#closeSep').hidden = !me.isHost || closed; $('#hostInvite').hidden = !me.isHost; $('#agentInvite').hidden = !me.isHost;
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
  if (m.type === 'notice') oops(m.text);
  if (m.type === 'closed') { mediaStop(); for (const id of [...peers.keys()]) closePeer(id); closed = true; $('#media').hidden = true; $('#closeTop').hidden = $('#closeSep').hidden = true; $('#composer').hidden = true; renderGuests(); renderDecisions(); $('#actions').hidden = true; $('#review').hidden = true; renderSession(session); if (m.record) { const r = m.record; const a = document.createElement('div'); a.className = 'card'; a.innerHTML = '<div class="hd"><b>Session record written</b></div><div class="body"><code>' + esc(r.path) + '</code> on branch <code>' + esc(r.branch) + '</code>' + (r.compareUrl ? '<br><a href="' + esc(r.compareUrl) + '" target="_blank" rel="noopener"><button class="sm primary" style="margin-top:6px">open a pull request</button></a>' : (r.pushed ? ' (pushed)' : ' (local branch)')) + '</div>'; $('#decisions').before(a); } }
  if (m.type === 'review') { setMode('discussion'); setTab('decisions'); renderReview(m.decisions, m.by); }
  if (m.type === 'reviewed') { const n = document.getElementById('reviewNote'); if (n) n.textContent = m.by + ' reviewed.'; }
}

// ---------- header ----------
function renderSession(s) {
  if (!s) return;
  const repoName = String(s.repo || '').split('/').filter(Boolean).pop() || s.repo;
  $('#repoBadge').innerHTML = '<span class="pre">co-room / </span><b>' + esc(repoName) + '</b>'; $('#pvName').textContent = repoName;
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
  const one = (name, busy, text, title) => '<span class="ag" title="' + esc(title) + '"><i class="dot ' + (busy ? 'run' : text === 'offline' || text === 'stopped' ? 'off' : '') + '"></i><b>' + esc(name) + '</b> <span>' + text + '</span></span>';
  const run = work && work.items ? work.items.find((w) => w.status === 'running') : null;
  const about = (name) => { const a = assignments.find((x) => x.status === 'running' && x.assigneeName === name); return a && a.decisionId ? 'reviewing #' + a.decisionId : agentBusy.has(name) || a ? 'thinking…' : ''; };
  const guestsIn = agents.filter((a) => !a.dismissedAt && a.name !== 'reviewer').slice(0, 3);
  $('#agentStatus').innerHTML = one('Facilitator', fstats && fstats.running, fstats && fstats.running ? 'reading the chat…' : 'listening', 'Reads the chat and writes down what people agree on' + (fstats ? '. ' + fstats.passes + ' passes so far' : ''))
    + one('Reviewer', !!about('reviewer'), about('reviewer') || 'ready', 'Looks for problems in a decision when someone asks. It never changes code')
    + one('Builder', !!run, run ? 'building #' + run.decisionId + ' <span data-since="' + Date.parse(run.startedAt) + '" data-last="' + Date.now() + '">' + clock(Date.now() - Date.parse(run.startedAt)) + '</span>' : work && work.frozen ? 'stopped' : 'ready', 'Builds a decision after the host authorizes it, in its own copy of the code')
    + guestsIn.map((a) => one(a.name, !!about(a.name), about(a.name) || (a.remote && !a.connected ? 'offline' : 'ready'), a.role || '')).join('');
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
// The small panels that open from a button: one at a time, and a click anywhere else closes them.
const pops = (id) => { for (const p of ['peoplePop', 'menu', 'micMenu']) $('#' + p).hidden = p !== id || !$('#' + p).hidden; };
$('#peopleBtn').onclick = () => pops('peoplePop');
$('#menuBtn').onclick = () => pops('menu');
$('#micCaret').onclick = () => pops('micMenu');
$('#sessionBtn').onclick = () => { pops(''); drawer('sessionDrawer'); };
$('#howBtn').onclick = () => { pops(''); drawer('howDrawer'); };
$('#inviteOpen').onclick = () => { pops(''); drawer('peopleDrawer'); };
$('#agentsBtn').onclick = () => { pops(''); drawer('peopleDrawer'); $('#agents').scrollIntoView({ block: 'center' }); };
document.addEventListener('click', (e) => { if (e.target.closest('#menu button') || !e.target.closest('.pop,.micmenu,#peopleBtn,#menuBtn,#micCaret')) pops(''); });
document.querySelectorAll('[data-close]').forEach((b) => b.onclick = () => { $('#' + b.dataset.close).hidden = true; });

// ---------- people ----------
function hue(id) { let h = 0; for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0; return h % 8; }
function initials(name) { const p = String(name || '?').trim().split(' ').filter(Boolean); return ((p[0] || '?')[0] + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase(); }
function avatar(p) { return '<span class="av ' + (p.kind === 'agent' ? 'agent' : 'c' + hue(p.id)) + (online.has(p.id) || p.kind === 'agent' ? '' : ' off') + '" title="' + esc(p.name) + (p.isHost ? ' (host)' : '') + '">' + esc(p.kind === 'agent' ? (p.role === 'facilitator' ? 'F' : String(p.name || '?')[0].toUpperCase()) : initials(p.name)) + '</span>'; }
function renderPeople() {
  const humans = participants.filter((p) => p.kind === 'human');
  const isHere = (p) => online.has(p.id) || !!(me && p.id === me.id);
  const here = humans.filter(isHere).sort((a, b) => (me && b.id === me.id) - (me && a.id === me.id));
  $('#avatars').innerHTML = here.slice(0, 5).map((p) => avatar(p)).join('');
  $('#me').textContent = waitingN ? 'Participants ·' : here.length + (here.length === 1 ? ' participant' : ' participants');
  const ms = (p) => { const s = mediaState[p.id]; const pr = peers.get(p.id); const st = pr && pr.state && pr.state !== 'connected' && pr.state !== 'new' ? ' <span class="badge" title="peer-to-peer media link">' + esc(pr.state) + '</span>' : ''; return (s ? (s.mic ? icon('mic') : '') + (s.voice ? icon('phone') : '') + (s.camera ? icon('video') : '') + (s.screen ? icon('screen') : '') : '') + st; };
  const li = (p) => '<li class="person">' + avatar(p) + '<span>' + esc(p.name) + (me && p.id === me.id ? ' <span class="muted">(you)</span>' : '') + '</span>' + (p.isHost ? '<span class="badge">host</span>' : '') + (isHere(p) ? '' : '<span class="badge">away</span>') + ms(p) + '</li>';
  $('#people').innerHTML = humans.map(li).join('') || '<li class="meta">nobody yet</li>';
  $('#agentsNote').textContent = ['reviewer', 'builder'].concat(agents.filter((a) => !a.dismissedAt && a.name !== 'reviewer').map((a) => a.name)).slice(0, 4).join(', ');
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
// What the room did, newest first. Joins, confirmations and build steps go here, not into the conversation.
function logLine(t, text) { roomLog.unshift({ t, text }); if (roomLog.length > 200) roomLog.pop(); renderRoomLog(); }
function renderRoomLog() { $('#roomLog').innerHTML = roomLog.map((l) => '<li><time>' + hm(l.t) + '</time><span>' + esc(l.text) + '</span></li>').join('') || '<li><time></time><span class="muted">Nothing yet.</span></li>'; }
// A build in the conversation is one quiet line that opens: what the room did, step by step.
function workLine(id) {
  const w = work && work.items ? work.items.find((x) => x.id === id) : null; if (!w) return;
  const log = $('#log'); let el = document.getElementById('wq-' + id);
  if (!el) {
    el = document.createElement('details'); el.className = 'quiet'; el.id = 'wq-' + id; el.dataset.d = w.decisionId; el.innerHTML = '<summary></summary><ol></ol>';
    const t = document.getElementById('typing') || document.getElementById('htyping'); if (t) log.insertBefore(el, t); else log.appendChild(el);
  }
  const steps = w.progress || [], a = w.artifacts || {}, n = '#' + w.decisionId;
  const head = w.status === 'queued' ? 'The room will build ' + n : w.status === 'running' ? 'The room is building ' + n : w.status === 'completed' ? (a.prepared ? 'The room checked the prepared result of ' + n : 'The room built and checked ' + n) : w.status === 'simulated' ? 'The room simulated ' + n : w.status === 'failed' ? 'The room could not build ' + n : 'The build of ' + n + ' was stopped';
  const sum = head + (steps.length ? ' · ' + steps.length + (steps.length === 1 ? ' step' : ' steps') : '');
  if (el.dataset.sum === sum) return;
  el.dataset.sum = sum; el.querySelector('summary').textContent = sum; el.querySelector('ol').innerHTML = steps.map((p) => '<li>' + esc(p.text) + '</li>').join('');
}
function addMessage(msg) {
  if (msg.seq && msg.seq <= lastSeq) return;
  if (msg.seq) lastSeq = msg.seq;
  const log = $('#log'); const stick = log.scrollTop + log.clientHeight >= log.scrollHeight - 40;
  const r = msg.ref || {}, text = String(msg.text);
  const quiet = msg.kind === 'agent' && r.work && ['queued for implementation.', 'implementation started.', 'not a live build.'].some((x) => text.endsWith(x));
  // Who confirmed, parked or authorized what is on the card already. An objection stays in the conversation.
  const echo = msg.kind === 'agent' && r.decision && !r.work && !r.authorizeAsk && !r.assignment && text.indexOf(' by ') > 0 && text.indexOf('objection') < 0;
  if (msg.system || quiet || echo) {
    logLine(msg.createdAt, text);
    if (quiet) workLine(r.work);
  } else {
    const k = msgKind(msg);
    const p = participants.find((x) => x.id === msg.participantId) || { id: msg.participantId, name: msg.name, kind: msg.kind };
    const d = document.createElement('div');
    d.className = 'msg ' + msg.kind + (msg.excluded ? ' excluded' : '') + (k ? ' k-' + k.cls : '');
    d.id = 'm-' + msg.seq;
    const did = msg.kind !== 'agent' ? null : typeof r.decision === 'number' ? r.decision : typeof r.authorizeAsk === 'number' ? r.authorizeAsk : Array.isArray(r.ask) && r.ask.length ? Number(r.ask[0]) : null;
    if (did) d.dataset.d = did;
    const go = [did ? '<button class="link" type="button" data-review="' + did + '">Review #' + did + '</button>' : '', r.work && text.indexOf('updated app is running') > 0 ? '<button class="link" type="button" data-pvw="' + r.work + '">Preview</button>' : ''].filter(Boolean).join('<i>·</i>');
    d.innerHTML = avatar(p) + '<div class="body"><div class="who"><b>' + esc(msg.name) + '</b><span class="at">' + hm(msg.createdAt) + '</span>' + (k && k.label ? '<span class="badge k-' + k.cls + '">' + k.label + '</span>' : '') + (msg.excluded ? '<span class="badge">excluded from AI</span>' : '') + (msg.kind === 'human' && msg.seq && !msg.excluded && !closed ? '<button class="asgbtn sm quiet" type="button" title="ask an agent to review this message">ask for a review</button>' : '') + '</div><div class="txt">' + renderBody(msg) + '</div>' + (go ? '<div class="go">' + go + '</div>' : '') + '</div>';
    const ab = d.querySelector('.asgbtn'); if (ab) ab.onclick = () => openAssign({ seq: msg.seq, label: 'About the message from ' + msg.name, task: 'Review this suggestion: is it sound, what could go wrong, and how would we test it?' });
    const fr = r.file ? r : null;
    if (fr) {
      const href = BASE + '/files/' + encodeURIComponent(fr.file) + '?token=' + encodeURIComponent(token);
      const isImg = String(fr.mime || '').indexOf('image/') === 0;
      d.querySelector('.txt').innerHTML = '<a class="file" href="' + href + '" target="_blank" rel="noopener">' + (isImg ? '<img src="' + href + '" alt="' + esc(fr.name) + '">' : icon('note') + esc(fr.name)) + '</a>' + (isImg ? '<div class="meta">' + esc(fr.name) + '</div>' : '') + ' <a class="meta" href="' + href + '&dl=1">download</a>' + ((fr.derived || []).length ? '<div class="meta">readable by the agents as: ' + fr.derived.map((x) => '<a href="' + BASE + '/files/' + encodeURIComponent(x.file) + '?token=' + encodeURIComponent(token) + '" target="_blank">' + esc(x.name) + '</a>').join(', ') + '</div>' : '');
    }
    const t = document.getElementById('typing') || document.getElementById('htyping');
    if (t) log.insertBefore(d, t); else log.appendChild(d);
    if (focusId && did === focusId) d.classList.add('hl');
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
document.addEventListener('keydown', (e) => { if (e.key !== 'Escape') return; if (!$('#viewer').hidden) $('#viewer').hidden = true; else if (detailId !== null) closeDetail(); else { drawer(''); pops(''); } $('#askMenu').open = false; });

// ---------- icons (inline, drawn in the current colour) ----------
const ICONS = {
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>', checks: '<path d="M2 12.5l4 4L15 7.5M11 16l.5.5L22 7.5"/>', bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3z"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', pause: '<path d="M9 6v12M15 6v12"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', key: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M16 7l3 3"/>',
  hammer: '<path d="M4 20l8-8M13 5l6 6-3 3-6-6z"/>', layers: '<path d="M12 3l9 5-9 5-9-5 9-5zM3 13l9 5 9-5"/>', nodes: '<rect x="3" y="3" width="6" height="6" rx="1"/><rect x="15" y="15" width="6" height="6" rx="1"/><path d="M9 6h6a3 3 0 0 1 3 3v6"/>',
  split: '<path d="M4 12h5l4-6h7M9 12l4 6h7"/>', search: '<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/>', note: '<path d="M5 4h14v12l-5 4H5zM14 20v-4h5"/>', compass: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',
  chat: '<path d="M4 5h16v11H9l-5 4z"/>', gear: '<circle cx="12" cy="12" r="3.2"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>', phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A15 15 0 0 1 4 5a1 1 0 0 1 1-1z"/>', video: '<rect x="3" y="6" width="12" height="12" rx="2"/><path d="M15 11l6-4v10l-6-4"/>', screen: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M9 20h6M12 16v4"/>',
  clip: '<path d="M20 11l-8.5 8.5a5 5 0 0 1-7-7L13 4a3.4 3.4 0 0 1 5 5l-8.500 8.500a1.700 1.700 0 0 1-2.500-2.500L15 7"/>', folder: '<path d="M3 6h6l2 2h10v11H3z"/>', lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  dots: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>', down: '<path d="M7 10l5 5 5-5"/>', leave: '<path d="M10 4H5v16h5M14 8l4 4-4 4M18 12H9"/>', warn: '<path d="M12 4l9 16H3zM12 10v4M12 17v.5"/>', seal: '<circle cx="12" cy="12" r="9"/><path d="M8 12.500l3 3 5-6"/>',
  question: '<path d="M9 9a3 3 0 1 1 4.5 2.6c-1 .6-1.5 1.2-1.5 2.4M12 18h.01"/>', flag: '<path d="M5 21V4h11l-2 4 2 4H5"/>', bookmark: '<path d="M7 4h10v16l-5-4-5 4z"/>', rotate: '<path d="M4 12a8 8 0 1 0 3-6.2M4 4v5h5"/>',
};
const icon = (n, cls) => '<span class="ic' + (cls ? ' ' + cls : '') + '"><svg viewBox="0 0 24 24">' + (ICONS[n] || ICONS.note) + '</svg></span>';
document.querySelectorAll('[data-ic]').forEach((b) => b.insertAdjacentHTML('afterbegin', icon(b.dataset.ic)));
const hm = (t) => new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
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
// ---------- the two layouts and the three tabs ----------
const TABS = [['decisions', 'Decisions'], ['context', 'Context'], ['activity', 'Activity']];
function renderTabs() {
  const n = decisions.filter(needsMe).length;
  $('#tabs').innerHTML = TABS.map((t) => '<button data-tab="' + t[0] + '" class="' + (tab === t[0] ? 'on' : '') + '">' + t[1] + (t[0] === 'decisions' && n ? '<span class="count warn">' + n + '</span>' : '') + '</button>').join('');
  $('#tabs').querySelectorAll('button').forEach((b) => b.onclick = () => setTab(b.dataset.tab));
  document.querySelectorAll('#surface [data-panel]').forEach((p) => { p.hidden = p.dataset.panel !== tab; });
}
function setTab(name) { tab = name; renderTabs(); if (name === 'context') renderDiagrams(); }
function setMode(name) {
  if (mode === name) return;
  mode = name; document.body.dataset.mode = name;
  document.querySelectorAll('#modes button').forEach((b) => b.classList.toggle('on', b.dataset.mode === name));
  layoutCols(); renderPreview(); $('#main').scrollTop = 0;
  if (atEnd) { const l = $('#log'); l.scrollTop = l.scrollHeight; }
}
function openCard(id) { setMode('discussion'); setTab('decisions'); goTo('d-' + id); }
// What a person has to do next is counted on the Decisions tab; the cards under it say what.
function renderSummary() { renderTabs(); }
function renderBoard() {
  renderSummary();
  const now = board.find((c) => c.key === 'now');
  if (now) {
    const labels = { options: 'Options', evidence: 'Evidence needed', agreed: 'Agreed' };
    // The agreed part repeats the decision cards, and "none" is not worth a line.
    const empty = (v) => { const s = String(v || '').trim().toLowerCase(); return !s || s === '—' || (s.length < 90 && ['none', 'nothing', 'no alternatives', 'no options', 'no evidence', 'no open'].some((x) => s.indexOf(x) === 0)); };
    const val = (k) => (now.sections && now.sections[k] ? now.sections[k] : (k === 'agreed' ? 'nothing yet' : '—'));
    const worth = (k) => (k === 'agreed' ? !decisions.some((d) => STEP[d.status] > 0) : !empty(now.sections && now.sections[k]));
    const rows = ['options', 'evidence', 'agreed'].filter(worth).map((k) => { const none = k === 'agreed' && /^nothing/i.test(val(k).trim()); return '<div class="seck' + (k === 'agreed' && !none ? ' ok' : '') + '">' + labels[k] + '</div><div class="body">' + fmt(val(k)) + (none ? ' <span class="meta">(a decision exists only when a person confirms a card)</span>' : '') + '</div>'; }).join('');
    $('#now').innerHTML = '<h4><span>Where we are</span><span class="sp"></span><span class="meta">' + hm(now.updatedAt) + '</span><button class="sm quiet" data-ask="where we are">Ask about this</button></h4><div class="body">' + fmt(val('discussing')) + '</div>' + rows;
  } else {
    $('#now').innerHTML = '<h4>Where we are</h4><div class="meta">The facilitator keeps this current as the discussion moves: what is being discussed, the options on the table, the evidence needed, what is agreed.</div>';
  }
  const cards = board.filter((c) => c.key !== 'now');
  $('#board').innerHTML = cards.map((c) => '<div class="box" id="card-' + esc(c.key) + '"><div class="over">' + esc(c.kind) + ' · ' + hm(c.updatedAt) + '</div><h4><span>' + esc(c.title) + '</span><span class="sp"></span><button class="sm quiet" data-ask="' + esc(c.title) + '">Ask about this</button></h4>' + (c.kind === 'diagram' ? '<div class="diagram" data-src="' + esc(c.body) + '"><pre>' + esc(c.body) + '</pre></div>' : '<div class="body">' + fmt(c.body) + '</div>') + ((c.links || []).length ? '<div class="links">' + c.links.map((l) => '<code title="' + esc(l.label || '') + '">' + esc(l.path) + '</code>').join('') + '</div>' : '') + '</div>').join('');
  document.querySelectorAll('[data-ask]').forEach((b) => b.onclick = () => insertText('@facilitator about "' + b.dataset.ask + '": '));
  document.querySelectorAll('.box .links code').forEach((c) => { c.dataset.path = c.textContent; });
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
  if (tab !== 'context') return;
  for (const el of document.querySelectorAll('.diagram[data-src]')) {
    if (el.dataset.drawn === el.dataset.src) continue;
    try { const { svg } = await mermaid.render('mmd' + (++diagramN), el.dataset.src); el.innerHTML = svg; el.dataset.drawn = el.dataset.src; } catch (e) { el.innerHTML = '<pre>' + esc(el.dataset.src) + '</pre><div class="meta">diagram source could not be rendered</div>'; }
  }
}
function insertText(t) { $('#askMenu').open = false; const ta = $('#text'); ta.value = (ta.value ? ta.value + ' ' : '') + t; ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); }
document.querySelectorAll('#actions button').forEach((b) => b.onclick = () => insertText(b.dataset.t));
document.addEventListener('click', (e) => { if (!$('#askMenu').contains(e.target)) $('#askMenu').open = false; });

// ---------- close review (7.1): was each decision really decided? ----------
function renderReview(list, by) {
  const el = $('#review'); el.hidden = false;
  el.innerHTML = '<h4><span>' + esc(by) + ' is closing the session</span><span class="sp"></span><span id="reviewNote" class="meta"></span></h4><div class="meta" style="margin-bottom:6px">For each decision: was this really decided? Your answers go into the record and tune the facilitator.</div>' + list.map((d) => '<div class="rv"><div><b>#' + d.id + '</b> <span class="badge">' + esc(d.status) + '</span> ' + esc(d.text) + '</div><div>' + ['yes', 'no', 'unsure'].map((v) => '<label><input type="radio" name="rv-' + d.id + '" value="' + v + '"> ' + v + '</label>').join('') + '</div></div>').join('') + '<div class="acts"><button class="sm primary" id="sendReview">Send my review</button> ' + (me && me.isHost ? '<button class="sm" id="finishClose">Finish: write the record and close</button>' : '<span class="meta">the host finishes when everyone has voted</span>') + '</div>';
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
  renderPreview(); renderCrew(); renderLive(); renderAlerts();
  if (work && work.items) for (const w of work.items) if (document.getElementById('wq-' + w.id)) workLine(w.id);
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
    const state = w.status === 'running' ? stepName(w) : a.outcome === 'empty' ? 'ran, no change' : a.outcome === 'check_failed' ? 'check failed' : a.outcome === 'commit_failed' ? 'commit failed' : a.prepared && w.status === 'completed' ? 'prepared in advance' : w.status;
    return '<div class="box wk w-' + esc(w.status) + '"><div class="hd"><b>#' + w.decisionId + (w.version > 1 ? ' v' + w.version : '') + '</b><span class="wstate">' + esc(state) + '</span><span class="sp"></span>' + (w.costUsd != null && me && me.isHost ? '<span class="meta">$' + Number(w.costUsd).toFixed(2) + '</span>' : '') + (w.status === 'running' ? '<span class="meta" data-since="' + Date.parse(w.startedAt) + '" data-last="' + Date.parse((lines[lines.length - 1] || {}).t || w.startedAt) + '"></span><button class="sm" data-work="stop">Stop</button>' : '') + redo(w) + '</div><div class="body">' + dtext(w.decisionId) + '</div>' + (w.status === 'failed' || w.status === 'cancelled' ? '<div class="wkwhy">' + esc(String(w.summary || '').split(NL)[0]) + '</div>' : '') + (shown.length ? '<div class="steps">' + shown.map((p) => esc(p.text)).join(NL) + '</div>' : '') + (lines.length > 3 && w.status !== 'running' ? '<button class="sm quiet" data-toggle="' + w.id + '">' + (open ? 'less' : 'all ' + lines.length + ' steps') + '</button>' : '') + (w.summary && w.status !== 'running' ? '<details><summary class="meta">full report</summary><div class="body">' + fmt(w.summary) + '</div></details>' : '') + (a.check ? '<div class="meta" style="margin-top:6px">check <code>' + esc(a.check.command) + '</code> ' + (a.check.ok ? 'passed' : 'failed (' + esc(a.check.reason || '') + ')') + (a.sha ? ' · commit <code>' + esc(a.sha) + '</code>' : '') + '</div>' : '') + (links ? '<div style="margin-top:6px">' + links + '</div>' : '') + '</div>';
  };
  const items = [...work.items].reverse();
  el.innerHTML = '<div class="sub">Build log' + (work.frozen ? ' <span class="badge warn">stopped</span> <button class="sm" data-work="resume">resume</button>' : '') + (work.executor === 'stub' ? ' <span class="badge">stub executor</span>' : '') + '</div>' + items.map(item).join('');
  wireWork(el);
  el.querySelectorAll('[data-toggle]').forEach((b) => b.onclick = () => { const id = Number(b.dataset.toggle); if (openWork.has(id)) openWork.delete(id); else openWork.add(id); renderWork(); });
}

// What the builder is doing now: one line on the card of the decision, and the steps in its details.
function stepName(w) { const t = ((w.progress || []).slice(-1)[0] || {}).text || ''; return t.indexOf('check:') === 0 ? 'Running the tests' : t.indexOf('running the ') === 0 ? 'Testing the original code' : t.indexOf('setup:') === 0 ? 'Setting up' : 'Building in its own copy of the code'; }
function renderLive() {
  const w = work && work.items ? work.items.find((x) => x.status === 'running') : null; if (!w) return;
  const steps = w.progress || [], last = Date.parse((steps[steps.length - 1] || {}).t || w.startedAt), from = Date.parse(w.startedAt);
  const timer = '<span class="mono" data-since="' + from + '" data-last="' + last + '">' + clock(Date.now() - from) + '</span>';
  const st = document.getElementById('st-' + w.decisionId);
  if (st) st.innerHTML = '<i class="dot run"></i>' + stepName(w) + ' ' + timer;
  const el = document.getElementById('live-' + w.decisionId); if (!el) return;
  el.innerHTML = '<div class="lh"><b>' + stepName(w) + '</b>' + timer + '<button class="sm" data-work="stop">Stop</button></div><div class="steps">' + (steps.slice(-6).map((p) => esc(p.text)).join(NL) || 'starting…') + '</div>';
  wireWork(el);
}

// ---------- the app under discussion: the original, and the latest checked change ----------
const pvHref = (pv) => BASE + '/preview/' + encodeURIComponent(pv.slug) + '/';
// The change that is shown: the one a person asked to see, or the latest one that is running.
function pvCand() {
  const items = work && work.items ? work.items : [], ready = (w) => w.preview && w.preview.status === 'ready';
  return (pvPick ? items.find((w) => w.id === pvPick && ready(w)) : null) || [...items].reverse().find(ready) || null;
}
function renderPreview() {
  const base = work && work.base, cand = pvCand(), wrap = $('#pvWrap');
  document.querySelectorAll('#pvSeg button').forEach((b) => b.classList.toggle('on', b.dataset.pv === pvView));
  const what = cand ? 'with #' + cand.decisionId + (cand.preview.sha ? ', commit ' + cand.preview.sha : '') + (verdict((cand.artifacts || {}).check) === 'verified' ? ', verified' : '') : 'no change is running yet';
  $('#pvNote').textContent = pvView === 'original' ? 'the app as it was' : pvView === 'updated' ? what : cand ? 'before and after #' + cand.decisionId : 'no change is running yet';
  if (mode !== 'preview') return;   // nothing loads until someone looks
  // The frames are built again only when what they show changes; a repaint must not reload the app someone is using.
  const sig = [pvView, base ? base.status + base.slug + (base.reason || '') : '', cand ? cand.id + cand.preview.slug : '', closed].join('|');
  if (sig === pvSig) return;
  pvSig = sig;
  const frame = (pv, cap) => '<div class="app"><div class="cap"><span>' + cap + '</span><a href="' + pvHref(pv) + '" target="_blank" rel="noopener">open in a new tab</a></div><iframe src="' + pvHref(pv) + '" title="' + esc(cap) + '"></iframe></div>';
  const note = (html) => '<div class="box pvnote">' + html + '</div>';
  const declared = !!(session && session.repoConfig && session.repoConfig.preview);
  const orig = !base ? note(declared ? 'The original app is not running.' : 'This repository does not say how to run its app, so there is nothing to show here. A <code>preview</code> command in <code>.coroom.json</code> turns this on.') : base.status === 'ready' ? frame(base, 'Original') : base.status === 'starting' ? note('Starting the original app…') : note('<span class="flag">' + icon('x') + 'The original app is not running' + (base.reason ? ': ' + esc(base.reason) : '') + '</span>' + (closed ? '' : ' <button class="sm" data-app="base">Start it again</button>'));
  const upd = cand ? frame(cand.preview, 'Updated, #' + cand.decisionId) : note('No built change is running yet. When a decision is built and checked, the updated app appears here.');
  wrap.className = 'pvwrap' + (pvView === 'compare' ? ' two' : '');
  wrap.innerHTML = pvView === 'original' ? orig : pvView === 'updated' ? upd : orig + upd;
  wireApps(wrap);
}
function wireApps(root) { root.querySelectorAll('[data-app]').forEach((b) => b.onclick = () => { b.disabled = true; post('/api/work', { action: 'preview', id: b.dataset.app === 'base' ? 'base' : Number(b.dataset.app) }); }); }

// ---------- assignments: work a person gave an agent, with where it came from and what came back ----------
function goTo(id) {
  const el = document.getElementById(id); if (!el) return;
  const p = el.closest('[data-panel]');
  if (p) { setMode('discussion'); setTab(p.dataset.panel); }
  el.scrollIntoView({ block: 'center', behavior: 'smooth' }); el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 1600);
}
function wireGo(root) { root.querySelectorAll('[data-go]').forEach((a) => a.onclick = (e) => { e.preventDefault(); goTo(a.dataset.go); }); }
function renderAssignments() {
  renderCrew();
  const el = $('#assignments'); if (!el) return;
  el.hidden = !assignments.length;
  const LABEL = { queued: 'Queued', running: 'Reviewing…', done: 'Done', failed: 'Failed' };
  const list = (many, one, xs) => (xs && xs.length ? '<details' + (one === 'finding' ? ' open' : '') + '><summary class="lbl">' + xs.length + ' ' + (xs.length === 1 ? one : many) + '</summary><ul>' + xs.map((x) => '<li>' + fmt(x) + '</li>').join('') + '</ul></details>' : '');
  el.innerHTML = '<h4>Reviews</h4>' + [...assignments].reverse().map((a) => '<div class="asg a-' + esc(a.status) + '" id="asg-' + a.id + '"><div class="top"><span class="state">' + LABEL[a.status] + '</span><b>@' + esc(a.assigneeName) + '</b>' + (a.decisionId ? '<a data-go="d-' + a.decisionId + '">about #' + a.decisionId + (a.decisionVersion > 1 ? ' v' + a.decisionVersion : '') + '</a>' : '<a data-go="m-' + a.sourceSeq + '">about a message</a>') + (a.stale ? '<span class="flag">' + icon('flag') + 'the decision changed since</span>' : '') + '<span class="meta">asked by ' + esc(a.createdByName) + '</span></div><div class="t">' + esc(a.task) + '</div>' + (a.status === 'failed' ? '<div class="res err">' + esc(a.result || '') + '</div>' + (closed ? '' : '<button class="sm" data-redo="' + a.id + '">Try again</button>') : a.status === 'done' ? '<div class="res">' + fmt(a.result || '') + '</div>' + list('findings', 'finding', a.findings) + (a.dropped ? '<div class="meta">' + a.dropped + (a.dropped === 1 ? ' finding' : ' findings') + ' dropped: not confirmed on a second read</div>' : '') + list('tests to add', 'test to add', a.tests) : '') + '</div>').join('');
  wireGo(el);
  el.querySelectorAll('[data-redo]').forEach((b) => b.onclick = () => { const a = assignments.find((x) => x.id === Number(b.dataset.redo)); const ag = agents.find((x) => x.participantId === a.assignee); b.disabled = true; post('/api/assign', { assignee: ag && ag.name === 'reviewer' ? 'reviewer' : a.assignee, task: a.task, seq: a.sourceSeq || undefined, decisionId: a.decisionId || undefined }).then(() => { b.disabled = false; }); });
}
function openAssign(src) {
  const active = agents.filter((a) => !a.dismissedAt);
  const opts = active.map((a) => '<option value="' + esc(a.participantId) + '">@' + esc(a.name) + (a.remote ? ' (' + esc(a.owner || 'remote') + (a.connected ? '' : ', offline') + ')' : '') + '</option>').join('') + (active.some((a) => a.name === 'reviewer') ? '' : '<option value="reviewer">@reviewer (built in: reads this repo, never edits)</option>');
  const ov = document.createElement('div'); ov.className = 'snapdlg';
  ov.innerHTML = '<div class="dbox"><b>Ask an agent for a review</b><span class="meta">' + esc(src.label) + '. The agent reviews and reports back here; it does not change code or start a build.</span><span class="meta" data-again></span><select></select><textarea></textarea><div class="row"><span class="err" data-err></span><span class="sp" style="flex:1"></span><button class="sm" data-x>cancel</button><button class="sm primary" data-ok>ask</button></div></div>';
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
// Where a decision stands for the person looking at it: theirs to act on, moving without them, built, or set aside.
const solo = () => participants.filter((p) => p.kind === 'human').length <= 1;
const isAuth = (d) => !!(me && d.authorityId === me.id);
const reviewsOf = (d) => assignments.filter((a) => a.decisionId === d.id && a.decisionVersion === d.version);
const findingsOf = (d) => reviewsOf(d).filter((a) => a.status === 'done').reduce((n, a) => n + (a.findings || []).length, 0);
const undecided = (d) => ['proposed', 'agreed', 'reopened'].includes(d.status);
// A review that found something has to be read before the decision is confirmed.
const risky = (d) => undecided(d) && findingsOf(d) > 0;
const canConfirm = (d) => !closed && undecided(d) && !(me && d.proposerId === me.id && !solo());
function place(d) {
  const lw = lastWork(d);
  if (d.status === 'parked' || d.status === 'rejected') return 'aside';
  if (activeWork(d)) return 'run';
  if (d.status === 'implemented' || d.status === 'simulated') return 'built';
  if (d.status === 'proposed') return 'proposed';
  if (d.status === 'agreed' || d.status === 'reopened') return canConfirm(d) ? 'attn' : 'wait';
  if (d.status === 'confirmed') return d.type !== 'BUILD' ? 'decided' : isAuth(d) && !closed ? 'attn' : 'wait';
  if (d.status === 'authorized') return lw && (lw.status === 'failed' || lw.status === 'cancelled') && isAuth(d) && !closed ? 'attn' : 'wait';
  return 'wait';
}
const needsMe = (d) => place(d) === 'attn';
function stateOf(d) {
  const aw = activeWork(d), lw = lastWork(d), la = (lw && lw.artifacts) || {}, a = participants.find((x) => x.id === d.authorityId), host = a ? a.name : 'the host';
  const next = closed ? '' : isAuth(d) ? ' You can try again.' : ' Waiting for ' + host + ' to try again.';
  if (d.status === 'parked') return 'Parked.';
  if (d.status === 'rejected') return 'Dropped.';
  if (aw) return aw.status === 'running' ? 'Being built now.' : 'Waiting for its turn to be built.';
  if (d.status === 'implemented') return { verified: 'Built and verified.', passed: 'Built. The checks pass, but no new test proves the change.' }[verdict(la.check)] || 'Built, not checked.';
  if (d.status === 'simulated') return 'Simulated by the stub executor. Nothing was built.';
  if (d.status === 'proposed') return 'Proposed. Nobody has agreed yet.';
  if (d.status === 'agreed' || d.status === 'reopened') return (d.status === 'reopened' ? 'Reopened.' : 'People agreed.') + (closed ? '' : canConfirm(d) ? ' A person has to confirm it.' : ' It is yours, so someone else confirms it.');
  if (d.status === 'confirmed') return d.type !== 'BUILD' ? 'Confirmed. Recorded; nothing to build.' : closed ? 'Confirmed.' : isAuth(d) ? 'Confirmed. Building it is your call.' : 'Confirmed. Waiting for ' + host + ' to authorize the build.';
  if (lw && lw.status === 'failed') return (la.outcome === 'check_failed' ? 'The checks failed.' : 'The build failed.') + next;
  if (lw && lw.status === 'cancelled') return 'The build was stopped.' + next;
  if (lw && (lw.status === 'completed' || lw.status === 'simulated')) return 'Built, but held: an objection stands. Withdraw it, or reopen the decision.';
  return 'Authorized.';
}
function flagsOf(d) {
  return (d.type === 'RECORD' ? '<span class="kindp">RECORD ONLY</span>' : '') + (['agreed', 'proposed'].includes(d.status) && d.confidence !== 'high' ? '<span class="conf ' + esc(d.confidence) + '" title="how sure the facilitator is that people agreed"><i></i><i></i><i></i></span><span class="confl">' + esc(d.confidence) + ' certainty</span>' : '') + (d.objectionByName ? '<span class="flag">' + icon('flag') + esc(d.objectionByName) + ' objects</span>' : '') + (d.evidence && d.evidence.disputed ? '<span class="flag">' + icon('flag') + 'disputed later</span>' : '');
}
function renderDecisions() {
  renderSummary();
  const btn = (cls, attrs, label) => '<button class="sm' + (cls ? ' ' + cls : '') + '" type="button" ' + attrs + '>' + label + '</button>';
  const act = (d, a, label, cls) => btn(cls, 'data-id="' + d.id + '" data-a="' + a + '"', label);
  const objectBtn = (d) => (closed ? '' : act(d, 'object', d.objectionBy === (me && me.id) ? 'Withdraw objection' : 'Object'));
  const reviewing = (d) => { const a = reviewsOf(d).find((x) => x.status === 'running' || x.status === 'queued'); return a ? '<p class="state"><i class="dot run"></i>@' + esc(a.assigneeName) + ' is reviewing this</p>' : ''; };
  const state = (d) => '<p class="state">' + esc(stateOf(d)) + '</p>';
  const card = (d) => {
    const aw = activeWork(d), lw = lastWork(d), la = (lw && lw.artifacts) || {}, ck = la.check, v = verdict(ck), pl = place(d);
    const open = (kind) => '<div class="dc' + (kind ? ' ' + kind : '') + (focusId === d.id ? ' sel' : '') + '" id="d-' + d.id + '" data-card="' + d.id + '" title="Click to show where this came from in the conversation">';
    const head = '<h3><span class="n">#' + d.id + (d.version > 1 ? ' <small>v' + d.version + '</small>' : '') + '</span><span class="t">' + esc(d.text) + '</span></h3><div class="flags">' + flagsOf(d) + '</div>';
    const end = '<span class="sp"></span>' + btn('quiet', 'data-detail="' + d.id + '"', 'Details') + '</div></div>';
    if (pl === 'aside') return open('aside') + head + state(d) + '<div class="acts">' + (d.status === 'parked' && !closed ? act(d, 'unpark', 'Unpark') : '') + end;
    if (aw) return open('run') + head + '<p class="state" id="st-' + d.id + '">' + (aw.status === 'running' ? '<i class="dot run"></i>' + stepName(aw) : '<i class="dot off"></i>Waiting for its turn to be built') + '</p><div class="acts">' + btn('', 'data-tabgo="activity"', 'View activity') + (aw.status === 'running' ? btn('', 'data-work="stop"', 'Stop') : '') + end;
    if (pl === 'built') {
      const p = (ck && ck.proof) || {}, k = (p.tests || []).length;
      const why = p.state === 'no_tests' ? 'no test was added, so nothing proves the new behaviour' : p.state === 'not_proved' ? 'the new tests also pass without the change, so they do not prove it' : p.state === 'not_run' ? 'the comparison with the original code did not finish' : !ck ? 'no check ran on this change' : 'no test fails without this change';
      const rows = (ck && ck.total ? '<li>' + icon('check') + '<span>' + ck.passed + ' of ' + ck.total + (ck.total === 1 ? ' test passed' : ' tests passed') + '</span></li>' : '') + (p.state === 'proved' ? '<li>' + icon('check') + '<span>' + k + (k === 1 ? ' new test fails on the original code and passes' : ' new tests fail on the original code and pass') + ' with the change</span></li>' : '') + (v !== 'verified' && d.status !== 'simulated' ? '<li class="warn">' + icon('flag') + '<span>' + why + '</span></li>' : '');
      const label = d.status === 'simulated' ? ['', 'checks', 'Simulated (stub executor)'] : v === 'verified' ? ['ok', 'seal', 'Verified change'] : v === 'passed' ? ['warn', 'checks', 'Built, checks passed'] : ['warn', 'checks', 'Built, not checked'];
      const pv = lw && lw.preview, canStart = lw && la.worktree && !closed && (pv ? pv.status !== 'starting' : lw.status === 'completed' && la.outcome === 'built');
      const show = pv && pv.status === 'ready' ? btn('okb', 'data-pvw="' + lw.id + '"', 'Preview change') : pv && pv.status === 'starting' ? '<span class="meta">Starting the updated app…</span>' : canStart ? btn('', 'data-app="' + lw.id + '"', 'Start the updated app') : '';
      return open(v === 'verified' ? 'done' : '') + '<div class="label ' + label[0] + '">' + icon(label[1]) + label[2] + '</div>' + head + (rows ? '<ul class="proof">' + rows + '</ul>' : '') + '<div class="acts">' + show + '<button class="link" type="button" data-detail="' + d.id + '" style="margin-left:6px">View evidence</button></div></div>';
    }
    if (risky(d)) {
      const n = findingsOf(d), by = reviewsOf(d).filter((a) => a.status === 'done' && (a.findings || []).length).pop();
      return open(pl === 'attn' ? 'attn' : '') + '<div class="label warn">' + icon('warn') + 'Review required</div>' + head + '<p class="what">@' + esc(by.assigneeName) + ' found ' + n + (n === 1 ? ' risk' : ' risks') + '. Read ' + (n === 1 ? 'it' : 'them') + ' before this is confirmed.</p><div class="acts">' + btn('primary', 'data-detail="' + d.id + '"', 'Review findings') + (closed ? '' : btn('', 'data-revise="' + d.id + '"', 'Revise proposal')) + (canConfirm(d) ? act(d, 'confirm', 'Confirm anyway', 'quiet end') : '') + '</div></div>';
    }
    if (d.status === 'proposed') return open('') + head + state(d) + reviewing(d) + '<div class="acts">' + (canConfirm(d) ? act(d, 'confirm', 'Confirm') : '') + objectBtn(d) + end;
    if (d.status === 'agreed' || d.status === 'reopened') return open(pl === 'attn' ? 'attn' : '') + head + (canConfirm(d) && d.status === 'agreed' ? '' : state(d)) + reviewing(d) + '<div class="acts">' + (canConfirm(d) ? act(d, 'confirm', 'Confirm', 'primary') : '') + objectBtn(d) + end;
    if (d.status === 'confirmed') return open(pl === 'attn' ? 'attn' : '') + head + state(d) + '<div class="acts">' + (pl === 'attn' ? act(d, 'authorize', 'Authorize the build', 'primary') : '') + end;
    if (lw && (lw.status === 'failed' || lw.status === 'cancelled')) return open(pl === 'attn' ? 'fail' : '') + '<div class="label bad">' + icon('x') + (lw.status === 'cancelled' ? 'Build stopped' : la.outcome === 'check_failed' ? 'Checks failed' : 'Build failed') + '</div>' + head + '<p class="what">' + esc(String(lw.summary || '').split(NL)[0]) + '</p><div class="acts">' + (redo(lw) || (closed ? '' : '<span class="meta">' + esc(stateOf(d)) + '</span>')) + end;
    return open('') + head + state(d) + '<div class="acts">' + end;
  };
  const by = {};
  for (const d of decisions) { const k = place(d); (by[k] = by[k] || []).push(d); }
  const of = (k) => (by[k] || []).sort((x, y) => x.id - y.id);
  // An ordinary decision can be settled in one click, so it comes before one that needs reading first.
  const attn = of('attn').sort((a, b) => (risky(a) ? 1 : 0) - (risky(b) ? 1 : 0));
  const grp = (title, list) => (list.length ? '<div class="grp">' + title + '</div>' + list.map(card).join('') : '');
  const built = of('built'), sure = built.length && built.every((d) => verdict(((lastWork(d) || {}).artifacts || {}).check) === 'verified');
  $('#decisions').innerHTML = !decisions.length ? '<p class="empty">No decisions yet. When people agree on something in the conversation, it appears here for a person to confirm.</p>'
    : (closed ? '' : '<div class="grp"><i class="dot warn"></i>Needs your attention</div>' + (attn.map(card).join('') || '<p class="empty">Nothing is waiting for you.</p>'))
      + grp(closed ? 'Left open' : 'In progress', of('run').concat(of('wait'))) + grp('Proposed, nobody has agreed yet', of('proposed')) + grp(sure ? 'Verified' : 'Built', built) + grp('Decided, nothing to build', of('decided')) + grp('Set aside', of('aside'));
  wireCards($('#decisions'));
  renderLive(); markTrace();
  if (detailId !== null) renderDetail();
  const qel = $('#questions'); qel.hidden = !questions.length;
  const qs = questions.slice(0, showAllQuestions ? questions.length : 3);
  qel.innerHTML = '<h4>Open questions</h4>' + qs.map((q) => '<div class="qrow"><span>' + esc(q.text) + '</span><button class="sm quiet" data-q="' + q.id + '" title="mark resolved">Resolve</button></div>').join('') + (questions.length > 3 ? '<button class="sm quiet" id="moreQ">' + (showAllQuestions ? 'Show fewer' : '+' + (questions.length - 3) + ' more') + '</button>' : '');
  qel.querySelectorAll('[data-q]').forEach((b) => b.onclick = async () => { const r = await fetch(BASE + '/api/question', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token, id: Number(b.dataset.q) }) }); if (!r.ok) oops((await r.json()).error); });
  const mq = document.getElementById('moreQ'); if (mq) mq.onclick = () => { showAllQuestions = !showAllQuestions; renderDecisions(); };
  // On a narrow window the decisions are below the conversation, so the one that most needs a person stays above the composer.
  const pending = decisions.filter((d) => ['agreed', 'reopened'].includes(d.status)).concat(decisions.filter((d) => d.status === 'proposed' && d.confidence === 'medium'));
  const pb = $('#proposal');
  if (!pending.length || closed) { pb.hidden = true; }
  else {
    const d = pending[0];
    pb.hidden = false;
    pb.innerHTML = '<span class="badge warn">' + (d.status === 'agreed' ? 'needs confirmation' : esc(d.status)) + '</span><span class="t"><b>#' + d.id + '</b> ' + esc(d.text) + '</span>' + (canConfirm(d) ? '<button class="sm primary" data-id="' + d.id + '" data-a="confirm">Confirm</button><button class="sm" data-id="' + d.id + '" data-a="object">Object</button>' : '<span class="meta">yours; someone else confirms</span>') + (pending.length > 1 ? '<span class="meta">+' + (pending.length - 1) + ' more</span>' : '');
    pb.querySelectorAll('button').forEach((b) => b.onclick = () => actOn(b.dataset.id, b.dataset.a));
  }
}
// The buttons on a card and in its details do the same things, so they are wired the same way.
function wireCards(root) {
  const inDetail = root.id === 'drawerHost';
  root.querySelectorAll('button[data-a]').forEach((b) => b.onclick = () => { actOn(b.dataset.id, b.dataset.a); if (inDetail) closeDetail(); });
  wireWork(root); wireGo(root); wireApps(root);
  root.querySelectorAll('[data-out]').forEach((b) => b.onclick = () => openOutput(Number(b.dataset.out)));
  root.querySelectorAll('[data-assign]').forEach((b) => b.onclick = () => { const d = decisions.find((x) => x.id === Number(b.dataset.assign)); if (d) openAssign({ decisionId: d.id, label: 'About decision #' + d.id + (d.version > 1 ? ' v' + d.version : ''), task: 'Review this decision before it is built: risks, edge cases, and the tests that would prove it.' }); });
}

// ---------- one decision, in full: how far it got, what was said, the review, the proof, the build ----------
function openDetail(id) { detailId = id; renderDetail(); }
function closeDetail() { if (detailId === null) return; detailId = null; renderDetail(); }
function renderDetail() {
  const host = $('#drawerHost'), d = decisions.find((x) => x.id === detailId);
  if (!d) { host.innerHTML = ''; detailId = null; return; }
  const was = host.querySelector('.panel'), top = was ? was.scrollTop : 0;
  const aw = activeWork(d), lw = lastWork(d), la = (lw && lw.artifacts) || {}, at = STEP[d.status];
  let h = '<div class="scrim" data-shut="1"></div><aside class="dd" role="dialog" aria-label="Decision ' + d.id + '"><header><h2><span class="muted">#' + d.id + (d.version > 1 ? ' v' + d.version : '') + '</span> ' + esc(d.text) + '</h2><button class="icon" type="button" data-shut="1" title="Close" aria-label="Close">' + icon('x') + '</button></header><div class="panel">';
  h += '<div class="rail">' + FLOW.map((f, i) => '<div class="' + (at === undefined ? '' : i < at ? 'past' : i === at ? 'at' : '') + '" title="' + esc(f[2]) + '">' + f[0] + '</div>').join('') + '</div>';
  h += '<p style="margin-top:10px">' + esc(stateOf(d)) + '</p><div class="flags">' + flagsOf(d) + '</div>';
  const revs = [...reviewsOf(d)].reverse();
  if (revs.length) {
    const list = (many, one, xs) => (xs && xs.length ? '<div class="seck">' + xs.length + ' ' + (xs.length === 1 ? one : many) + '</div><ul>' + xs.map((x) => '<li>' + fmt(x) + '</li>').join('') + '</ul>' : '');
    h += '<div class="sec">Review</div>' + revs.map((a) => {
      const found = a.status === 'done' && (a.findings || []).length;
      return '<div class="box' + (found && undecided(d) ? ' risk' : '') + '"><b>@' + esc(a.assigneeName) + '</b> <span class="muted">' + (a.status === 'done' ? 'asked by ' + esc(a.createdByName) : a.status === 'failed' ? 'could not finish the review' : 'is reviewing this…') + '</span>'
        + (a.status === 'failed' ? '<div class="err">' + esc(a.result || '') + '</div>' : a.status === 'done' ? '<div class="body" style="margin-top:4px">' + fmt(a.result || '') + '</div>' + list('findings', 'finding', a.findings) + (a.dropped ? '<div class="meta">' + a.dropped + (a.dropped === 1 ? ' finding' : ' findings') + ' dropped: not confirmed on a second read</div>' : '') + list('tests to add', 'test to add', a.tests) : '')
        + (found && risky(d) && !closed ? '<div class="acts"><button class="sm primary" type="button" data-revise="' + d.id + '">Revise proposal</button><button class="sm" type="button" data-id="' + d.id + '" data-a="object">' + (d.objectionBy === (me && me.id) ? 'Withdraw objection' : 'Object') + '</button>' + (canConfirm(d) ? '<button class="sm quiet end" type="button" data-id="' + d.id + '" data-a="confirm">Confirm anyway</button>' : '') + '</div>' : '') + '</div>';
    }).join('');
  }
  if (aw && aw.status === 'running') h += '<div class="sec">Building now</div><div class="box live" id="live-' + d.id + '"></div>';
  const acc = (d.evidence && d.evidence.acceptance) || [];
  if (acc.length) h += '<div class="sec" title="agreed before anything is built">Done when</div><ul class="plain">' + acc.map((x) => '<li>' + esc(x) + '</li>').join('') + '</ul>';
  const sup = d.supporters || [], said = [d.proposerName ? esc(d.proposerName) + ' proposed' : '', sup.length ? sup.map((x) => esc(x.name)).join(', ') + ' agreed' : ''].filter(Boolean).join(', ');
  if (said || (d.quotes || []).length) h += '<div class="sec">From the conversation</div>' + (d.quotes || []).map((q) => '<a class="quote" data-quote="' + q.seq + '" title="show this message"><b>' + esc(q.name) + '</b> ' + esc(q.text) + '</a>').join('') + '<p class="muted" style="font-size:14px">' + said + (said ? ' · ' : '') + '<button class="link" type="button" data-trace="' + d.id + '">show in conversation</button></p>';
  if (lw && !aw && la.check) h += '<div class="sec">Test evidence</div><div class="box">' + proofOf(lw) + '</div>';
  if (lw && !aw) {
    const pv = lw.preview, again = la.worktree && !closed ? ' <button class="sm" type="button" data-app="' + lw.id + '">Start it again</button>' : '';
    const app = !pv ? (again && lw.status === 'completed' && la.outcome === 'built' ? 'not running' + again : '') : pv.status === 'ready' ? '<button class="link" type="button" data-pvw="' + lw.id + '">running, open the preview</button>' : pv.status === 'starting' ? 'starting…' : pv.status === 'failed' ? 'not running: ' + esc(pv.reason || '') + again : pv.status === 'stopped' ? 'stopped (' + esc(pv.reason || '') + ')' + again : '';
    const took = lw.startedAt && lw.finishedAt && !la.prepared ? clock(Date.parse(lw.finishedAt) - Date.parse(lw.startedAt)) + (la.check && la.check.fixes ? ', after ' + la.check.fixes + (la.check.fixes === 1 ? ' fix' : ' fixes') : '') : '';
    const result = lw.status === 'completed' ? (la.outcome === 'empty' ? 'ran, and changed nothing' : la.prepared ? 'prepared in advance, checked again now' : 'built') : lw.status === 'simulated' ? 'simulated' : lw.status === 'failed' ? (la.outcome === 'check_failed' ? 'checks failed' : 'failed') : 'stopped';
    const rows = [['Result', result], la.sha ? ['Commit', '<code>' + esc(la.sha) + '</code>'] : null, took ? ['Took', took] : null, lw.costUsd != null && me && me.isHost ? ['Cost', '$' + Number(lw.costUsd).toFixed(2)] : null, la.branch ? ['Branch', '<code>' + esc(la.branch) + '</code>' + (la.pushed ? ' pushed' : la.committed ? ' local only' : '')] : null, ['Code', (la.compareUrl ? '<a class="link" href="' + esc(la.compareUrl) + '" target="_blank" rel="noopener">diff</a> · ' : '') + '<button class="link" type="button" data-tabgo="activity">build log</button>'], app ? ['Updated app', app] : null].filter(Boolean);
    h += '<div class="sec">Build</div><div class="box">' + (lw.status === 'failed' || lw.status === 'cancelled' ? '<div class="wkwhy" style="margin:0 0 8px">' + esc(String(lw.summary || '').split(NL)[0]) + '</div>' : '') + '<dl class="kv">' + rows.map((r) => '<dt>' + r[0] + '</dt><dd>' + r[1] + '</dd>').join('') + '</dl>' + (redo(lw) ? '<div class="acts">' + redo(lw) + '</div>' : '') + '</div>';
  }
  const b = (a, label, cls) => '<button class="sm' + (cls ? ' ' + cls : '') + '" type="button" data-id="' + d.id + '" data-a="' + a + '">' + label + '</button>';
  const more = closed ? '' : (undecided(d) ? (canConfirm(d) && !risky(d) ? b('confirm', 'Confirm', 'primary') : '') + b('object', d.objectionBy === (me && me.id) ? 'Withdraw objection' : 'Object') + b('park', 'Park') + b('reject', 'Reject')
    : d.status === 'confirmed' ? (d.type === 'BUILD' ? (isAuth(d) ? b('authorize', 'Authorize the build', 'primary') : '') : b('build', 'Make it a build')) + b('reopen', 'Reopen')
    : ['authorized', 'implemented', 'simulated'].includes(d.status) ? b('reopen', 'Reopen') : d.status === 'parked' ? b('unpark', 'Unpark') : '')
    + (['rejected', 'parked'].includes(d.status) ? '' : '<button class="sm" type="button" data-assign="' + d.id + '">Ask for a review</button>');
  if (more) h += '<div class="sec">More</div><div class="acts" style="margin:0">' + more + '</div>';
  host.innerHTML = h + '</div></aside>';
  host.querySelector('.panel').scrollTop = top;
  wireCards(host); renderLive();
}
// Clicking a decision shows what it came from: the messages it was made of are marked in the conversation.
function markTrace() {
  document.querySelectorAll('#log .hl').forEach((e) => e.classList.remove('hl'));
  const d = decisions.find((x) => x.id === focusId);
  if (!d) { focusId = null; return; }
  for (const q of d.quotes || []) { const el = document.getElementById('m-' + q.seq); if (el) el.classList.add('hl'); }
  document.querySelectorAll('#log [data-d="' + d.id + '"]').forEach((e) => e.classList.add('hl'));
}
function trace(id, keep) {
  focusId = focusId === id && !keep ? null : id;
  closeDetail(); setMode('discussion'); renderDecisions();
  const first = document.querySelector('#log .hl'); if (first) first.scrollIntoView({ block: 'center' });
}
document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-detail],[data-revise],[data-tabgo],[data-pvw],[data-review],[data-shut],[data-trace],[data-quote]');
  if (t) {
    const n = (k) => Number(t.dataset[k]);
    if (t.dataset.detail) openDetail(n('detail'));
    else if (t.dataset.revise) { closeDetail(); insertText('@facilitator revise #' + n('revise') + ': '); }
    else if (t.dataset.tabgo) { closeDetail(); setMode('discussion'); setTab(t.dataset.tabgo); }
    else if (t.dataset.pvw) { pvPick = n('pvw'); pvView = 'compare'; closeDetail(); setMode('preview'); renderPreview(); }
    else if (t.dataset.review) { focusId = n('review'); renderDecisions(); openCard(focusId); }
    else if (t.dataset.shut) closeDetail();
    else if (t.dataset.trace) trace(n('trace'), true);
    else if (t.dataset.quote) { closeDetail(); goTo('m-' + t.dataset.quote); }
    return;
  }
  if (e.target.closest('button,a,input,label,summary,select,textarea')) return;
  const c = e.target.closest('[data-card]'); if (c) trace(Number(c.dataset.card));
});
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
  const n = (pending || []).length, more = n > waitingN;
  waitingN = n;
  $('#waitCount').hidden = !n; $('#waitCount').innerHTML = '<i class="dot warn"></i>' + n + ' waiting';
  document.title = (n ? '(' + n + ' waiting) ' : '') + ((session && session.repo) ? String(session.repo).split('/').filter(Boolean).pop() + ' · ' : '') + 'Co-work room';
  // Someone new at the door opens the list, so the host does not have to notice a number.
  if (more) { drawer(''); $('#menu').hidden = true; $('#peoplePop').hidden = false; }
  $('#lobby').innerHTML = n ? pending.map((p) => '<div class="knock"><div class="who">' + (p.agent ? 'Agent @' + esc(p.name) + ' is asking to enter' : esc(p.name) + ' is asking to enter') + '</div><div class="meta">' + (p.agent ? esc(p.agent.owner || 'someone') + '&#39;s Claude Code on <code>' + esc(p.agent.repo || 'a remote repo') + '</code> · ' + esc(p.agent.role) : (p.email ? 'invited as ' + esc(p.email) : 'A guest, from the invite link')) + ' · ' + hm(p.since) + '</div><button class="primary sm" data-id="' + p.id + '" data-allow="1">Let in</button><button class="sm" data-id="' + p.id + '" data-allow="0">Deny</button></div>').join('') : '';
  document.querySelectorAll('#lobby button').forEach((b) => b.onclick = async () => { const r = await fetch(BASE + '/api/decide', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token, id: Number(b.dataset.id), allow: b.dataset.allow === '1' }) }); if (!r.ok) oops((await r.json()).error); });
  renderPeople();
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
function sendText() { const t = $('#text').value.trim(); if (!t) return; if (!ws || ws.readyState !== 1) { oops('Not connected, so the message was not sent. It is still in the box.'); return; } ws.send(JSON.stringify({ type: 'message', text: t })); $('#text').value = ''; $('#text').style.height = ''; lastTypingSent = 0; if (dictating) dictateStop(); }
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
if (!SR) { $('#transcribe').disabled = true; $('#transcribe').parentElement.title = 'speech recognition is not available in this browser (Chrome or Edge have it)'; $('#dictate').hidden = true; }

function sendMedia() { if (ws && ws.readyState === 1) ws.send(JSON.stringify({ type: 'media', mic: speaking, voice: voiceOn, camera: camOn, screen: screenOn })); labelCams(); }
// Transcribing: what this person says is sent into the room as messages. It is a setting of the microphone.
function speakStop() { speaking = false; try { rec.stop(); } catch {} $('#transcribe').checked = false; $('#rec').hidden = true; $('#interim').textContent = ''; sendMedia(); }
function speakStart() {
  if (dictating) dictateStop();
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
  rec.onerror = (e) => { if (e.error === 'not-allowed') { speakStop(); oops('The browser blocked the microphone, so nothing is transcribed. Allow it from the icon next to the address, then try again.', 'media'); } };
  rec.onend = () => { if (speaking) { try { rec.start(); } catch {} } };
  try { rec.start(); speaking = true; $('#transcribe').checked = true; $('#rec').hidden = false; sendMedia(); } catch (e) { $('#transcribe').checked = false; oops('Could not start listening: ' + e.message, 'media'); }
}
$('#transcribe').onchange = () => { if (!$('#transcribe').checked) { speakStop(); return; } speakStart(); if (speaking && !voiceOn) $('#voiceBtn').click(); };
// Dictating: what this person says is written into the message they are writing. Nothing is sent until they send it.
function dictateStop() { dictating = false; try { drec.stop(); } catch {} $('#dictate').classList.remove('on'); $('#text').placeholder = 'Write to the room. @facilitator asks the agent.'; }
$('#text').addEventListener('input', (e) => { if (dictating && e.isTrusted) dbase = $('#text').value ? $('#text').value + ' ' : ''; });
$('#dictate').onclick = () => {
  if (dictating) { dictateStop(); return; }
  if (speaking) { oops('Your speech is already being written into the conversation. Turn that off under the microphone to dictate one message.', 'media'); return; }
  const ta = $('#text'); dbase = ta.value ? ta.value + ' ' : '';
  drec = new SR(); drec.continuous = true; drec.interimResults = true; drec.lang = navigator.language || 'en-US';
  drec.onresult = (e) => {
    let interim = '';
    for (let i = e.resultIndex; i < e.results.length; i++) { const t = e.results[i][0].transcript.trim(); if (e.results[i].isFinal) dbase += t + ' '; else interim += t + ' '; }
    ta.value = dbase + interim; ta.dispatchEvent(new Event('input'));
  };
  drec.onerror = (e) => { if (e.error === 'no-speech') return; dictateStop(); if (e.error === 'not-allowed') oops('The browser blocked the microphone, so nothing is dictated. Allow it from the icon next to the address, then try again.', 'media'); };
  drec.onend = () => { if (dictating) { try { drec.start(); } catch {} } };
  try { drec.start(); dictating = true; $('#dictate').classList.add('on'); ta.placeholder = 'Listening. What you say appears here before you send it.'; ta.focus(); } catch (e) { oops('Could not start listening: ' + e.message, 'media'); }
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
function voiceStart(track) { voiceOn = true; $('#voiceBtn').classList.add('on'); startKind('voice', track); track.onended = () => { voiceStop(); oops('The microphone stopped. Click Mic to turn it on again.', 'media'); }; }
function voiceStop() { voiceOn = false; stopKind('voice'); $('#voiceBtn').classList.remove('on'); if (speaking) speakStop(); else sendMedia(); }
function camStop() { camOn = false; stopKind('camera'); $('#camBtn').classList.remove('on'); if (me) hideCam(me.id); sendMedia(); }
function mediaStop() { if (speaking) speakStop(); if (dictating) dictateStop(); if (voiceOn) voiceStop(); if (camOn) camStop(); if (screenOn) stopScreen(); }
// Leaving ends this person's part of the call and their connection. The room goes on, and they can come back.
$('#leaveBtn').onclick = () => {
  left = true; mediaStop(); pops(''); drawer(''); closeDetail();
  for (const id of [...peers.keys()]) closePeer(id);
  const s = ws; ws = null; if (s) { s.onclose = null; s.onmessage = null; try { s.close(); } catch {} }
  $('#gateMsg').textContent = ''; $('#gateErr').textContent = ''; $('#gateForm').hidden = true; $('#waiting').hidden = true; $('#leftBox').hidden = false; $('#gate').hidden = false;
};
$('#rejoin').onclick = () => { left = false; $('#leftBox').hidden = true; $('#gateForm').hidden = false; $('#gate').hidden = true; connect(); };
$('#voiceBtn').onclick = async () => {
  if (voiceOn) { voiceStop(); return; }
  const b = $('#voiceBtn'); b.disabled = true;
  try { voiceStart((await capture({ audio: true })).getAudioTracks()[0]); sendMedia(); } catch (e) { oops(mediaError(e, 'microphone'), 'media'); } finally { b.disabled = false; }
};
// The camera starts the microphone too, because a face without sound is never what people want; Mic turns it off by itself.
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
    track.onended = () => { camStop(); oops('The camera stopped. Click Camera to turn it on again.', 'media'); };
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
  ov.innerHTML = '<div class="dbox"><b>Send this snapshot to the facilitator</b><span class="meta">Everyone in the room will see the picture and your question.</span><img alt="snapshot of the shared screen"><textarea placeholder="Your question about it. For example: what would make this easier to scan?"></textarea><div class="row"><button class="sm" data-x>cancel</button><span class="sp"></span><button class="sm primary" data-ok>send to the room</button></div></div>';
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

// ---------- sizes: the writing area grows with the text, and the line between the two columns can be dragged ----------
(function sizes() {
  const ta = $('#text'), main = $('#main');
  const SK = 'coroom:layout';
  let saved = {}; try { saved = JSON.parse(localStorage.getItem(SK) || '{}'); } catch {}
  const split = { discussion: saved.discussion || 37, preview: saved.preview || 30 };
  // Until the line is dragged, the conversation stops growing at a readable width and the rest goes to the other column.
  layoutCols = () => { const pct = split[mode] + '%'; main.style.gridTemplateColumns = 'minmax(0,1fr) 9px ' + (saved.discussion || mode === 'preview' ? pct : 'max(' + pct + ', calc(100% - 1050px))'); };
  layoutCols();
  ta.addEventListener('input', () => { ta.style.height = 'auto'; ta.style.height = Math.min(window.innerHeight * 0.4, Math.max(44, ta.scrollHeight)) + 'px'; });
  $('#split').addEventListener('pointerdown', (e) => {
    e.preventDefault(); document.body.classList.add('dragging');
    const move = (ev) => { const w = main.getBoundingClientRect(); split[mode] = Math.max(26, Math.min(60, (w.right - ev.clientX) / w.width * 100)); saved[mode] = Math.round(split[mode]); layoutCols(); };
    const up = () => { document.body.classList.remove('dragging'); window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); try { localStorage.setItem(SK, JSON.stringify(saved)); } catch {} };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up);
  });
  document.querySelectorAll('#modes button').forEach((b) => b.onclick = () => setMode(b.dataset.mode));
  document.querySelectorAll('#pvSeg button').forEach((b) => b.onclick = () => { pvView = b.dataset.pv; renderPreview(); });
})();

// ---------- host tools ----------
// ---------- closing: one dialog, two questions. Validate the decisions? Keep the code here, or push it? ----------
async function openClose() {
  let info = { hasRemote: false, reviewable: 0, unpushed: [], running: false, queued: 0 };
  try { const r = await fetch(BASE + '/api/close-info?token=' + encodeURIComponent(token)); if (r.ok) info = await r.json(); } catch (e) { /* the dialog still opens with the safe defaults */ }
  const n = info.unpushed.length;
  const ov = document.createElement('div'); ov.className = 'snapdlg closedlg';
  ov.innerHTML = '<div class="dbox"><b>Close this room for everyone?</b>'
    + (info.running || info.queued ? '<span class="err">A change is still being built' + (info.queued ? ' or waiting' : '') + '. Closing now leaves it unfinished.</span>' : '')
    + '<div class="cgrp">Decisions</div>'
    + '<label' + (info.reviewable ? '' : ' class="off"') + '><input type="checkbox" data-validate' + (info.reviewable ? ' checked' : ' disabled') + '><span>Validate before closing<small>' + (info.reviewable ? 'Everyone is asked' + (info.reviewable === 1 ? ' about the one decision' : ', for each of the ' + info.reviewable + ' decisions') + ': was this really decided? You finish when they have answered.' : 'Nothing was decided, so there is nothing to validate.') + '</small></span></label>'
    + '<div class="cgrp">Code</div>'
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
renderTabs(); renderRoomLog(); renderConn();
// Last, when everything above exists: someone who is already in the room goes straight back in after a reload.
if (token) { $('#gate').hidden = true; connect(); } else if (waitToken) startWaiting();
</script></body></html>`;
}
