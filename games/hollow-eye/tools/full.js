//---_a
const out=[];let q=99;Math.random=()=>(q=q*16807%2147483647)/2147483647;__g.ui.screen('');__g.sv.tries=1;
for(const [w,t] of [['sword',0],['blades',1],['hammer',2],['sword',2]]){__g.sv.weapon=w;__g.sv.tier=t;__g.sv.tierMax=2;__g.sv.arm=1;__g.sv.str=__g.sv.vit=4;__g.fight();__g.setBot('pro');let n=0;while(__g.mode!=='results'&&n<60*400){__g.tick(1/60);n++;if(n%500===0)__g.draw();if(!isFinite(__g.BA.head.x+__g.C.pos.x+__g.C.pos.y+__g.sim.p.x+__g.B.sev.position.x))return 'NaN '+w+n}out.push([w,t,__g.mode,Math.round(n/60),__g.sv.wins,__g.sim.s.execs,__g.sim.s.clashes,__g.sv.lvl])}return out
//---_b
__g.setBot(null);__g.sv.look='crimson';__g.sv.lvl=10;__g.fight();for(let i=0;i<120;i++)__g.tick(1/60);const o=[];__g.scene.traverseVisible(m=>{if(m.isMesh||m.isPoints||m.isSprite)o.push(m)});return ['objects',o.length,'tris',Math.round(o.reduce((a,m)=>a+(m.geometry.index?m.geometry.index.count:m.geometry.attributes.position.count)/3*(m.isInstancedMesh?m.count:1),0))]
